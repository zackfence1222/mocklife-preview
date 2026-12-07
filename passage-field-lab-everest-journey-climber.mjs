// Same PR7 person, material and walk clips. Climb is an explicit simulated
// contact pose on its named bones, reusing the existing calibrated arm solver.
import {createMotorClimberLoader} from './snow-field-geometry.mjs?build=khumbu-stride-31';
import {createEquipmentAppearance,resolveAppearance} from './equipment-appearance.mjs?build=khumbu-field-30';

// Accept the production equipment snapshot, a normalized loadout, or bare slots.
// Only identity is copied here; qualification/resources stay with the model.
export function normalizeJourneyLoadout(loadout){
 return loadout==null?null:resolveAppearance(loadout.slots?loadout:{slots:loadout});
}
export function createJourneyClimberLoader(T,dependencies){
 return async function load(scene,height,options){
  const frozenAppearance=normalizeJourneyLoadout(options?.loadout);
  const state={climbing:false},V=()=>new T.Vector3(),Q=()=>new T.Quaternion();let bones,root,arms,legLengths,footShadows=[],appearance,destroyed=false;
  const soleAttachmentLiftM={};
  const appearanceGeometry=new Set(),appearanceMaterials=new Set();
  const ownership={ownsGeometry:g=>appearanceGeometry.has(g),ownsMaterial:m=>appearanceMaterials.has(m),destroy(){if(destroyed)return;destroyed=true;appearance?.destroy();appearanceGeometry.clear();appearanceMaterials.clear();}};
  const cancelled=()=>destroyed||options?.isCancelled?.()===true;
  function worldRotation(b,q){b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);}
  function aim(name,child,target){const b=bones[name],from=bones[child].getWorldPosition(V()).sub(b.getWorldPosition(V())).normalize(),to=target.clone().sub(b.getWorldPosition(V())).normalize();worldRotation(b,Q().setFromUnitVectors(from,to).multiply(b.getWorldQuaternion(Q())));}
  const createEquipment=(scene,person,named,skins,ground)=>{
   root=person;bones=named;
   if(cancelled())throw new DOMException('已离开人物场景','AbortError');
   arms=dependencies.createTrekkingArmRig(person,named);
   legLengths=Object.fromEntries(['Left','Right'].map(side=>[side,[named[side+'UpLeg'].getWorldPosition(V()).distanceTo(named[side+'Leg'].getWorldPosition(V())),named[side+'Leg'].getWorldPosition(V()).distanceTo(named[side+'Foot'].getWorldPosition(V()))]]));
   if(frozenAppearance){
    // Keep the original fused pack/hands. The upstream PR7 creator deletes their
    // triangles and adds pole-grip hands; calling it here would double equipment.
    const sourceGeometry=new Set(skins.map(s=>s.geometry)),sourceMaterials=new Set(skins.flatMap(s=>Array.isArray(s.material)?s.material:[s.material]));
    appearance=createEquipmentAppearance(T,{root:person,model:person,bones:named,skins});
    appearance.setLoadout(frozenAppearance);
    // The existing gait samples the skinned boot, not rigid teeth. Keep its
    // support plane authoritative by fitting each sole attachment to that boot.
    person.updateMatrixWorld(true);skins.forEach(s=>s.skeleton.update());
    for(const side of ['Left','Right']){
     let bootLow=Infinity;
     for(const mesh of skins){const ids=mesh.geometry.attributes.skinIndex,w=mesh.geometry.attributes.skinWeight,names=mesh.skeleton.bones.map(b=>b.name);for(let i=0;i<ids.count;i++){let share=0;for(let k=0;k<4;k++)if(names[ids.getComponent(i,k)]?.startsWith(side+'Foot')||names[ids.getComponent(i,k)]?.startsWith(side+'Toe'))share+=w.getComponent(i,k);if(share>.5)bootLow=Math.min(bootLow,mesh.getVertexPosition(i,V()).applyMatrix4(mesh.matrixWorld).y);}}
     for(const group of named[side+'Foot'].children.filter(c=>c.userData.appearanceSlot==='footwear')){const low=new T.Box3().setFromObject(group,true).min.y,lift=Math.max(0,bootLow-low),position=group.getWorldPosition(V());position.y+=lift;group.position.copy(group.parent.worldToLocal(position));soleAttachmentLiftM[side]=lift;}
    }
    person.updateMatrixWorld(true);
    person.traverse(o=>{if(o.geometry&&!sourceGeometry.has(o.geometry))appearanceGeometry.add(o.geometry);for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[])if(!sourceMaterials.has(m))appearanceMaterials.add(m);});
    options?.onResourceOwner?.(ownership);
    return {update(){},setVisible(){},setCollapsed(){},stats:()=>({version:'frozen-slots-appearance',pack:'original fused pack retained',poles:'not mounted; original walk clip arms',appearance:appearance.stats()})};
   }
   const before=new Set(scene.children),oldSkins=new Set();person.traverse(o=>{if(o.isSkinnedMesh)oldSkins.add(o);});
   const equipment=dependencies.createClimberEquipment(scene,person,named,skins,ground),poles=scene.children.filter(o=>!before.has(o)),hands=[];person.traverse(o=>{if(o.isSkinnedMesh&&!oldSkins.has(o))hands.push(o);});
   function setClimbVisible(v){poles.forEach(o=>{o.visible=v&&!state.climbing;});hands.forEach(o=>{o.visible=v&&state.climbing;});}
   return {update(player,dt,phase){if(!state.climbing)equipment.update(player,dt,phase);setClimbVisible(true);},setVisible(v){equipment.setVisible(v);setClimbVisible(v);},setCollapsed:v=>equipment.setCollapsed(v),stats:()=>({...equipment.stats(),climbEquipment:state.climbing?'poles stowed; original skinned hands shown':false})};
  };
  const loadBase=createMotorClimberLoader(T,{...dependencies,createClimberEquipment:createEquipment});let base;
  try{base=await loadBase(scene,height,options);if(cancelled())throw new DOMException('已离开人物场景','AbortError');}catch(error){ownership.destroy();throw error;}root=base.root;
  footShadows=scene.children.filter(o=>o.userData?.base&&o.geometry?.type==='PlaneGeometry');let report={},lowWeight=0;
  function target(contacts,key,fallback){const value=contacts?.[key];if(value===undefined)return fallback;if(!Array.isArray(value)||value.length!==3||!value.every(Number.isFinite))throw Error('攀爬支点须为同世界有效XYZ');return new T.Vector3(...value);}
  function leg(side,wanted,forward,right,bendForward=false){
   const hip=bones[side+'UpLeg'].getWorldPosition(V()),ankle=bones[side+'Foot'].getWorldPosition(V()),footQ=bones[side+'Foot'].getWorldQuaternion(Q()),[a,b]=legLengths[side],d=wanted.clone().sub(hip),distance=T.MathUtils.clamp(d.length(),Math.abs(a-b)+.003,a+b-.003);d.normalize();
   const sign=side==='Left'?1:-1,pole=forward.clone().multiplyScalar(bendForward?1:-1).addScaledVector(right,sign*.3);pole.addScaledVector(d,-pole.dot(d)).normalize();const cosine=T.MathUtils.clamp((a*a+distance*distance-b*b)/(2*a*distance),-.999,.999),knee=hip.clone().addScaledVector(d,a*cosine).addScaledVector(pole,a*Math.sqrt(1-cosine*cosine));
   aim(side+'UpLeg',side+'Leg',knee);aim(side+'Leg',side+'Foot',hip.clone().addScaledVector(d,distance));worldRotation(bones[side+'Foot'],footQ);root.updateMatrixWorld(true);return bones[side+'Foot'].getWorldPosition(V()).distanceTo(wanted);
  }
  return {root,...ownership,getAttachmentAnchors(){
   if(destroyed)return null;
   const head=bones.Head;if(!head)return null;
   return {head:{position:head.getWorldPosition(V()).toArray(),forward:new T.Vector3(0,0,1).applyQuaternion(root.getWorldQuaternion(Q())).normalize().toArray(),up:[0,1,0],reference:'PR7-Head-position/root-facing'},harness:{position:bones.Hips.getWorldPosition(V()).toArray()}};
  },setVisible(v){if(!destroyed)base.setVisible(v);},update(player,dt){
   if(destroyed)return;
   state.climbing=player.movementMode==='climb'&&!player.bridgeBalance;base.update(state.climbing?{...player,speed:0,settled:true}:player,dt);
   for(const sh of footShadows){if(!player.grounded||state.climbing){sh.visible=false;continue;}
    sh.material.opacity=Math.min(.72,sh.material.opacity*(.35+(player.contactLight??1)*1.07));}

   if(!state.climbing){
    const bridge=player.bridgeBalance;
    lowWeight=T.MathUtils.damp(lowWeight,player.posture==='low'?1:0,12,dt);report={};if(lowWeight<.001&&!bridge)return;
    const forward=new T.Vector3(0,0,1).applyQuaternion(root.quaternion),right=new T.Vector3(1,0,0).applyQuaternion(root.quaternion),feet={},hands={};
    for(const side of ['Left','Right']){feet[side]=bones[side+'Foot'].getWorldPosition(V());hands[side]=bones[side+'Hand'].getWorldPosition(V());}
    const hip=bones.Hips.getWorldPosition(V());hip.y-=.16*lowWeight;bones.Hips.position.copy(bones.Hips.parent.worldToLocal(hip));root.updateMatrixWorld(true);
    for(const [name,share]of [['Spine',.4],['Spine1',.35],['Spine2',.25]])worldRotation(bones[name],Q().setFromAxisAngle(right,.18*lowWeight*share).multiply(bones[name].getWorldQuaternion(Q())));
    const sideLean=bridge?T.MathUtils.clamp(bridge.windMps/24*(bridge.bracing?-.11:.14)+bridge.offsetM*.5,-.24,.24):0;
    if(bridge)for(const [name,share]of [['Spine',.4],['Spine1',.35],['Spine2',.25]])worldRotation(bones[name],Q().setFromAxisAngle(new T.Vector3(...bridge.forward),sideLean*share).multiply(bones[name].getWorldQuaternion(Q())));
    const gripTarget=bridge?.bracing?new T.Vector3(...bridge.handTarget):null,gripSide=gripTarget?(hands.Left.distanceTo(gripTarget)<=hands.Right.distanceTo(gripTarget)?'Left':'Right'):null;
    const footErrors={},handErrors={};for(const side of ['Left','Right']){footErrors[side]=leg(side,feet[side],forward,right,true);const hand=side===gripSide?gripTarget:hands[side];handErrors[side]=arms.solve(side,hand,forward,right).errorM;}
    root.updateMatrixWorld(true);root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});report={lowPosture:lowWeight>.001?'simulated PR7 loaded brace':null,hipLoweringM:.16*lowWeight,bridgeResponse:bridge?{bracing:bridge.bracing,reserveRatio:bridge.reserveRatio,loadRatio:bridge.loadRatio,sideLeanRadians:sideLean,gripSide,handTarget:bridge.bracing?bridge.handTarget:null,poseOnly:true}:null,footTargetErrorsM:footErrors,handTargetErrorsM:handErrors};return;
   }
   // The motor position is untouched. All changes are skeletal rotations.
   const forward=new T.Vector3(0,0,1).applyQuaternion(root.quaternion),right=new T.Vector3(1,0,0).applyQuaternion(root.quaternion),body=player.position,pose=player.climbPose||{},phase=Number.isFinite(pose.phaseRadians)?pose.phaseRadians:Number.isFinite(pose.progress)?pose.progress*Math.PI*12:(Number(player.climbDistanceM)||0)/.6*Math.PI*2,contacts=pose.contacts;
   const handErrors={},footErrors={},supportTargets={};
   for(const [side,sign]of [['Left',1],['Right',-1]]){
    const alternate=Math.sin(phase+(side==='Left'?0:Math.PI)),hand=target(contacts,side+'Hand',body.clone().addScaledVector(right,sign*.22).addScaledVector(forward,.28).add(new T.Vector3(0,1.49+.15*alternate,0))),foot=target(contacts,side+'Foot',body.clone().addScaledVector(right,sign*.15).addScaledVector(forward,.22).add(new T.Vector3(0,.22-.10*alternate,0)));
    const arm=arms.solve(side,hand,forward,right);handErrors[side]=arm.errorM;footErrors[side]=leg(side,foot,forward,right);supportTargets[side+'Hand']=hand.toArray();supportTargets[side+'Foot']=foot.toArray();
   }
   root.updateMatrixWorld(true);root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});footShadows.forEach(o=>{o.visible=false;});
   report={climbPose:'simulated PR7 named-bone contact pose',proceduralClimb:true,originalClimbClip:false,handTargetErrorsM:handErrors,footTargetErrorsM:footErrors,supportTargets};
  },stats:()=>({...base.stats(),...report,soleShadows:footShadows.map(mesh=>({visible:mesh.visible,opacity:mesh.visible?mesh.material.opacity:0})),appearance:appearance?.stats()||null,appearanceSource:frozenAppearance?'frozen-equipment-slots':'legacy-pr7',soleAttachmentLiftM:{...soleAttachmentLiftM},destroyed})};
 };
}
