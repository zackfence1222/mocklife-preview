// Same PR7 person, material and walk clips. Climb is an explicit simulated
// contact pose on its named bones, reusing the existing calibrated arm solver.
import {createMotorClimberLoader} from './snow-field-geometry.mjs?build=khumbu-stride-31';
import {createSummitRopePose} from './summit-rope-pose.mjs';
import {createEquipmentAppearance,resolveAppearance} from './equipment-appearance.mjs?build=khumbu-field-30';

import {mountExpeditionPortrait} from './portrait/expedition-portrait.mjs?build=khumbu-field-30';

// Accept the production equipment snapshot, a normalized loadout, or bare slots.
// Only identity is copied here; qualification/resources stay with the model.
export function normalizeJourneyLoadout(loadout){
 if(loadout==null)return null;
 if(typeof loadout==='string')return resolveAppearance(loadout);
 return resolveAppearance(loadout.slots?loadout:{slots:loadout});
}
export function createJourneyClimberLoader(T,dependencies){
 return async function load(scene,height,options){
  const frozenAppearance=normalizeJourneyLoadout(options?.loadout);
  const state={climbing:false},V=()=>new T.Vector3(),Q=()=>new T.Quaternion();let bones,root,arms,legLengths,footShadows=[],appearance,portrait,destroyed=false;
  const soleAttachmentLiftM={};
  const appearanceGeometry=new Set(),appearanceMaterials=new Set();
  let sourceGeometry=new Set(),sourceMaterials=new Set();
  const ownership={ownsGeometry:g=>appearanceGeometry.has(g),ownsMaterial:m=>appearanceMaterials.has(m),destroy(){if(destroyed)return;destroyed=true;portrait?.dispose();portrait=null;appearance?.destroy();appearanceGeometry.clear();appearanceMaterials.clear();}};
  const cancelled=()=>destroyed||options?.isCancelled?.()===true;
  function worldRotation(b,q){b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);}
  function aim(name,child,target){const b=bones[name],from=bones[child].getWorldPosition(V()).sub(b.getWorldPosition(V())).normalize(),to=target.clone().sub(b.getWorldPosition(V())).normalize();worldRotation(b,Q().setFromUnitVectors(from,to).multiply(b.getWorldQuaternion(Q())));}
  function syncAppearanceOwnership(){
   if(!root)return;
   appearanceGeometry.clear();appearanceMaterials.clear();
   if(portrait){appearanceGeometry.add(portrait.face.geometry);appearanceMaterials.add(portrait.face.material);}
   root.traverse(o=>{
    if(o.geometry&&!sourceGeometry.has(o.geometry))appearanceGeometry.add(o.geometry);
    for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[])
     if(!sourceMaterials.has(m))appearanceMaterials.add(m);
   });
  }
  const createEquipment=(scene,person,named,skins,ground)=>{
   root=person;bones=named;
   if(cancelled())throw new DOMException('已离开人物场景','AbortError');
   arms=dependencies.createTrekkingArmRig(person,named);
   legLengths=Object.fromEntries(['Left','Right'].map(side=>[side,[named[side+'UpLeg'].getWorldPosition(V()).distanceTo(named[side+'Leg'].getWorldPosition(V())),named[side+'Leg'].getWorldPosition(V()).distanceTo(named[side+'Foot'].getWorldPosition(V()))]]));
   if(frozenAppearance){
    // Keep the original fused pack/hands. The upstream PR7 creator deletes their
    // triangles and adds pole-grip hands; calling it here would double equipment.
    sourceGeometry=new Set(skins.map(s=>s.geometry));sourceMaterials=new Set(skins.flatMap(s=>Array.isArray(s.material)?s.material:[s.material]));
    appearance=createEquipmentAppearance(T,{root:person,model:person,bones:named,skins,preserveSoleReferences:true});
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
    syncAppearanceOwnership();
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
  portrait=await mountExpeditionPortrait(T,root,{signal:options?.signal,isCancelled:cancelled});
  if(cancelled()){ownership.destroy();throw new DOMException('已离开人物场景','AbortError');}
  // The face shares the body skeleton; it exclusively owns its geometry and material.
  if(portrait){appearanceGeometry.add(portrait.face.geometry);appearanceMaterials.add(portrait.face.material);}
  footShadows=scene.children.filter(o=>o.userData?.base&&o.geometry?.type==='PlaneGeometry');let report={},lowWeight=0,workingHands=null,skiVisualYaw=null;
  const summitPose=createSummitRopePose(T,{bones,root,height,arms,leg,worldRotation});
  function target(contacts,key,fallback){const value=contacts?.[key];if(value===undefined)return fallback;if(!Array.isArray(value)||value.length!==3||!value.every(Number.isFinite))throw Error('攀爬支点须为同世界有效XYZ');return new T.Vector3(...value);}
  function leg(side,wanted,forward,right,bendForward=false){
   const hip=bones[side+'UpLeg'].getWorldPosition(V()),ankle=bones[side+'Foot'].getWorldPosition(V()),footQ=bones[side+'Foot'].getWorldQuaternion(Q()),[a,b]=legLengths[side],d=wanted.clone().sub(hip),distance=T.MathUtils.clamp(d.length(),Math.abs(a-b)+.003,a+b-.003);d.normalize();
   const sign=side==='Left'?1:-1,pole=forward.clone().multiplyScalar(bendForward?1:-1).addScaledVector(right,sign*.3);pole.addScaledVector(d,-pole.dot(d)).normalize();const cosine=T.MathUtils.clamp((a*a+distance*distance-b*b)/(2*a*distance),-.999,.999),knee=hip.clone().addScaledVector(d,a*cosine).addScaledVector(pole,a*Math.sqrt(1-cosine*cosine));
   aim(side+'UpLeg',side+'Leg',knee);aim(side+'Leg',side+'Foot',hip.clone().addScaledVector(d,distance));worldRotation(bones[side+'Foot'],footQ);root.updateMatrixWorld(true);return bones[side+'Foot'].getWorldPosition(V()).distanceTo(wanted);
  }
  return {root,...ownership,getBones:()=>bones,setHeadlamp(strength){appearance?.setLampStrength(strength);},setLoadout(loadout){
   if(destroyed||!appearance)return null;
   const next=normalizeJourneyLoadout(loadout);
   const res=appearance.setLoadout(next);
   if(res?.changed){
    root.updateMatrixWorld(true);
    root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
    syncAppearanceOwnership();
   }
   return res;
  },getAttachmentAnchors(){
   if(destroyed)return null;
   const worn=appearance?.getKitAnchors();if(worn)return worn;
   const head=bones.Head;if(!head)return null;
   return {head:{position:head.getWorldPosition(V()).toArray(),forward:new T.Vector3(0,0,1).applyQuaternion(root.getWorldQuaternion(Q())).normalize().toArray(),up:[0,1,0],reference:'PR7-Head-position/root-facing'},harness:{position:bones.Hips.getWorldPosition(V()).toArray()}};
  },getWorkingHands:()=>workingHands,setVisible(v){if(!destroyed)base.setVisible(v);},update(player,dt){
   if(destroyed)return;
   workingHands=null;
   const descentMode=player.movementMode==='ski'||player.movementMode==='glide'?player.movementMode:null;
   if(descentMode!=='ski')skiVisualYaw=null;
   state.climbing=(player.movementMode==='climb'&&!player.bridgeBalance)||descentMode!==null;
   if(descentMode==='ski'&&Number.isFinite(player.facing)){
    if(skiVisualYaw===null)skiVisualYaw=player.facing;
    else{
     const dy=Math.atan2(Math.sin(player.facing-skiVisualYaw),Math.cos(player.facing-skiVisualYaw));
     skiVisualYaw+=dy*(1-Math.exp(-Math.max(0,dt)*24));
    }
    // Always restore clean unspun yaw before base.update so airSpin/tumble NEVER compounds across frames!
    root.rotation.set(0,skiVisualYaw,0);
   }
   base.update((state.climbing&&!player.workingLine)||descentMode?{...player,facing:descentMode==='ski'&&skiVisualYaw!==null?skiVisualYaw:player.facing,speed:0,settled:true,grounded:false}:player,dt);
   for(const sh of footShadows){if(!player.grounded||state.climbing||descentMode==='glide'){sh.visible=false;continue;}
    sh.material.opacity=Math.min(.72,sh.material.opacity*(.35+(player.contactLight??1)*1.07));}

   if(descentMode==='ski'){
    const ski=player.skiPose||{};
    const edge=T.MathUtils.clamp(ski.edge||0,-1,1),tuck=T.MathUtils.clamp(ski.tuck||0,0,1),air=!ski.grounded;
    const airGrab=air&&(ski.airGrab!==undefined?Boolean(ski.airGrab):tuck>.22);
    const airSpinRad=(ski.airSpinDeg||0)*(Math.PI/180);
    const stompRecoil=T.MathUtils.clamp(ski.stompRecoil||0,0,1);
    const tumbleFrac=T.MathUtils.clamp(ski.tumbleFrac||0,0,1);
    const tumbleRollSign=(ski.tumbleRoll||1)>=0?1:-1;
    const squash=air?0:stompRecoil;
    const baseYaw=skiVisualYaw!==null?skiVisualYaw:(Number.isFinite(player.facing)?player.facing:0);
    // Idempotent absolute yaw assignment: zero cumulative quaternion drift at 60Hz or 120Hz!
    root.rotation.set(0,baseYaw+airSpinRad,0);
    if(tumbleFrac>0.01){
     const crashW=T.MathUtils.smoothstep(tumbleFrac,0.08,0.34);
     const rollAng=tumbleRollSign*(1.26+Math.sin(tumbleFrac*10.5)*0.22)*crashW;
     const pitchAng=(-0.48+Math.cos(tumbleFrac*8.0)*0.18)*crashW;
     root.quaternion.multiply(Q().setFromAxisAngle(new T.Vector3(0,0,1),rollAng)).multiply(Q().setFromAxisAngle(new T.Vector3(1,0,0),pitchAng));
     root.position.y+=0.20*crashW;
     root.updateMatrixWorld(true);
     // Protective tucked ragdoll limbs while tumbling across the snow
     for(const [name,share]of [['Spine',.35],['Spine1',.35],['Spine2',.30]]){
      const qSp=Q().setFromAxisAngle(new T.Vector3(1,0,0),0.55*crashW*share);
      bones[name].quaternion.multiply(qSp).normalize();
     }
     root.updateMatrixWorld(true);root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
     report={descentPose:'ski-tumble',tumbleFrac,edge,tuck,air:false,airSpinDeg:0,stompRecoil};return;
    }
    root.updateMatrixWorld(true);
    const up=new T.Vector3(0,1,0);
    const forward=new T.Vector3(0,0,1).applyQuaternion(root.quaternion),right=new T.Vector3(1,0,0).applyQuaternion(root.quaternion);
    // Dynamic ~28 deg (0.49 rad) lower-body shifty cross-tweak during mid-air ski grabs!
    const airTweakRad=air?(airGrab?.49:edge*.20):0;
    const legFwd=air?forward.clone().applyAxisAngle(up,airTweakRad):forward;
    const legRight=air?right.clone().applyAxisAngle(up,airTweakRad):right;
    let supportY=player.position.y;
    const footBases={},footGroundYs={};
    if(!air&&typeof ski.groundAt==='function'){
     const cy=ski.groundAt(player.position.x,player.position.z);
     if(Number.isFinite(cy)){
      const groundedY=T.MathUtils.clamp(cy,player.position.y-.65,player.position.y+.45);
      root.position.y+=groundedY+.018-player.position.y;
      supportY=groundedY;
      root.updateMatrixWorld(true);
     }
    }
    let minFootY=supportY;
    for(const [side,sign]of [['Left',1],['Right',-1]]){
     let fb;
     if(airGrab){
      // Cross-tweaked deep freestyle tuck: right front ski pulled forward/high toward grabbing hand, left ski staggered back-out
      fb=player.position.clone()
       .addScaledVector(legRight,side==='Right'?-.10:.16)
       .addScaledVector(legFwd,side==='Right'?.20:-.05);
     }else if(air){
      fb=player.position.clone()
       .addScaledVector(legRight,sign*.145)
       .addScaledVector(legFwd,side==='Right'?.06:-.08);
     }else{
      // Smooth continuous inside-ski lead (zero snap when edge crosses 0!)
      fb=player.position.clone()
       .addScaledVector(right,sign*.155)
       .addScaledVector(forward,-sign*edge*.055);
     }
     const fy=typeof ski.groundAt==='function'&&!air?ski.groundAt(fb.x,fb.z):NaN;
     footBases[side]=fb;footGroundYs[side]=fy;
     if(Number.isFinite(fy))minFootY=Math.min(minFootY,T.MathUtils.clamp(fy,supportY-.48,supportY+.42));
    }
    const sidehillDrop=Math.max(0,supportY-minFootY-.14)*.55;
    // Deep World Cup downhill egg-tuck + springy landing squash, or buoyant hips in mid-air so knees tuck strongly UP!
    const hipDrop=air
     ?(airGrab?.18:.14)
     :Math.min(.48,.16+.24*tuck+squash*.22+Math.abs(edge)*.085+sidehillDrop);
    const hip=bones.Hips.getWorldPosition(V());
    hip.y-=hipDrop;
    hip.addScaledVector(right,air?(-edge*.06+(airGrab?.04:0)):(-edge*.16));
    hip.addScaledVector(forward,air?(airGrab?-.09:-.05):(-.08*tuck-.06*squash));
    bones.Hips.position.copy(bones.Hips.parent.worldToLocal(hip));root.updateMatrixWorld(true);
    // Athletic World Cup angulation: hips lean into turn while shoulders subtly counter-rotate downhill
    const torsoPitch=air?(airGrab?(.68+.14*tuck):(.58+.20*tuck)):(.26+.72*tuck+squash*.24);
    const torsoRoll=air?(airGrab?(edge*.20-.18):(edge*.22+Math.sin(airSpinRad)*.12)):edge*(.34-.08*tuck);
    const torsoTwist=air?(airGrab?-.24:-edge*.10):(-edge*.15);
    for(const [name,share]of [['Spine',.35],['Spine1',.35],['Spine2',.30]]){
     const qSp=Q().setFromAxisAngle(right,torsoPitch*share)
      .multiply(Q().setFromAxisAngle(forward,torsoRoll*share))
      .multiply(Q().setFromAxisAngle(up,torsoTwist*share));
     worldRotation(bones[name],qSp.multiply(bones[name].getWorldQuaternion(Q())));
    }
    worldRotation(bones.Head,Q().setFromAxisAngle(right,-torsoPitch*.72).multiply(Q().setFromAxisAngle(up,-torsoTwist*.75)).multiply(bones.Head.getWorldQuaternion(Q())));
    root.updateMatrixWorld(true);
    for(const [side,sign]of [['Left',1],['Right',-1]]){
     const footBase=footBases[side],fy=footGroundYs[side];
     let slopePitch=0;
     if(Number.isFinite(fy)){
      footBase.y=T.MathUtils.clamp(fy,supportY-.48,supportY+.42)+.092;
      const hF=ski.groundAt(footBase.x+forward.x*.62,footBase.z+forward.z*.62);
      const hB=ski.groundAt(footBase.x-forward.x*.62,footBase.z-forward.z*.62);
      if(Number.isFinite(hF)&&Number.isFinite(hB))slopePitch=T.MathUtils.clamp(Math.atan2(hB-hF,1.24),-.92,.92);
     }else if(airGrab){
      footBase.y=supportY+(side==='Right'?.50:.43);
     }else if(air){
      footBase.y=supportY+(side==='Right'?.39:.35);
     }else{
      footBase.y=supportY+.085;
     }
     leg(side,footBase,legFwd,legRight,true);
     const footQ=bones[side+'Foot'].getWorldQuaternion(Q());
     if(!air){
      worldRotation(bones[side+'Foot'],Q().setFromAxisAngle(forward,edge*.40).multiply(Q().setFromAxisAngle(right,slopePitch)).multiply(footQ));
     }else{
      const airFootPitch=airGrab?(side==='Right'?-.44:-.34):T.MathUtils.clamp(-(ski.vy||0)*.032-.22,-.44,.18);
      const grabRoll=airGrab?(sign*.22+(side==='Right'?-.08:.08)):0;
      worldRotation(bones[side+'Foot'],Q().setFromAxisAngle(up,airTweakRad).multiply(Q().setFromAxisAngle(forward,edge*.22+grabRoll)).multiply(Q().setFromAxisAngle(right,airFootPitch)).multiply(footQ));
     }
     // Athletic alpine arm positioning: tight egg-tuck grounded, or freestyle front ski-edge grab + elevated counter-balance + backward pole tuck in air!
     const sh=bones[side+'Arm'].getWorldPosition(V());
     let handTarget;
     if(airGrab&&side==='Right'){
      // Reach grabbing right hand cleanly down & forward onto the tucked front ski edge
      const grabBoot=bones.RightFoot.getWorldPosition(V());
      handTarget=grabBoot.clone().addScaledVector(legFwd,.16).addScaledVector(legRight,-.04).add(new T.Vector3(0,.04,0));
     }else if(airGrab){
      // Opposite balance arm flares dynamically out, up & slightly back so ski pole streams cleanly backward
      handTarget=sh.clone().addScaledVector(right,.42).addScaledVector(forward,-.16).add(new T.Vector3(0,.06,0));
     }else if(air){
      // Compact athletic airborne flight arms tucked high & back (never dangling straight down like stilts)
      handTarget=sh.clone().addScaledVector(right,sign*.32).addScaledVector(forward,side==='Right'?.04:-.08).add(new T.Vector3(0,-.08,0));
     }else{
      const latOff=T.MathUtils.lerp(.14,.045,tuck)+squash*.07;
      const fwdOff=T.MathUtils.lerp(.20,.24,tuck)+squash*.04;
      const yOff=T.MathUtils.lerp(-.38,-.16,tuck)-squash*.06;
      handTarget=sh.clone()
       .addScaledVector(right,sign*latOff)
       .addScaledVector(forward,fwdOff)
       .add(new T.Vector3(0,yOff,0));
     }
     arms.solve(side,handTarget,forward,right);
     if(air&&bones[side+'Hand']){
      // Streamline wrist cleanly backward along the body while airborne so held ski poles never point straight down
      const wristPitch=airGrab&&side==='Right'?.28:-.46;
      worldRotation(bones[side+'Hand'],Q().setFromAxisAngle(right,wristPitch).multiply(bones[side+'Hand'].getWorldQuaternion(Q())));
     }
    }
    root.updateMatrixWorld(true);root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
    report={descentPose:'ski-carve',edge,tuck,air,airSpinDeg:ski.airSpinDeg||0,airGrab,airTweakDeg:Math.round(airTweakRad*(180/Math.PI)),stompRecoil};return;
   }

   if(descentMode==='glide'){
    const gl=player.glidePose||{};
    const roll=T.MathUtils.clamp(gl.roll||0,-.8,.8),pitch=T.MathUtils.clamp(gl.pitch||0,-.4,.4);
    const forward=new T.Vector3(0,0,1).applyQuaternion(root.quaternion),right=new T.Vector3(1,0,0).applyQuaternion(root.quaternion);
    // Seated alpine harness attitude with dynamic pendulum roll
    const hip=bones.Hips.getWorldPosition(V());
    hip.y-=.14;hip.addScaledVector(forward,-.06);
    bones.Hips.position.copy(bones.Hips.parent.worldToLocal(hip));root.updateMatrixWorld(true);
    for(const [name,share]of [['Spine',.35],['Spine1',.35],['Spine2',.30]]){
     worldRotation(bones[name],Q().setFromAxisAngle(right,(-.18+pitch*.3)*share).multiply(Q().setFromAxisAngle(forward,roll*.65*share)).multiply(bones[name].getWorldQuaternion(Q())));
    }
    worldRotation(bones.Head,Q().setFromAxisAngle(right,.16).multiply(bones.Head.getWorldQuaternion(Q())));
    for(const [side,sign]of [['Left',1],['Right',-1]]){
     // Legs comfortably bent forward in alpine flight harness
     const footTarget=player.position.clone().addScaledVector(right,sign*.14).addScaledVector(forward,.36).add(new T.Vector3(0,.28,0));
     leg(side,footTarget,forward,right,true);
     const toggle=side==='Left'?gl.leftToggle:gl.rightToggle;
     const handTarget=toggle?new T.Vector3(...toggle):player.position.clone().addScaledVector(right,sign*.32).addScaledVector(forward,.10).add(new T.Vector3(0,1.62-(side==='Left'?(gl.leftBrake||0):(gl.rightBrake||0))*.38,0));
     arms.solve(side,handTarget,forward,right);
    }
    root.updateMatrixWorld(true);root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
    report={descentPose:'paraglider-harness',roll,pitch};return;
   }

   if(!state.climbing){
    const snowPose=summitPose.update(player,dt);if(snowPose){report=snowPose;return;}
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
   if(player.workingLine){
    // The walking rig has already placed the soles against this slope. Keep those contacts;
    // lift the working strand to the two palms rather than pretending that the ice is a vertical wall.
    const f=new T.Vector3(0,0,1).applyQuaternion(root.quaternion),r=new T.Vector3(1,0,0).applyQuaternion(root.quaternion);
    const q=player.workingLine,phase=Math.sin(q.stationM*4.1),palms={},stance=q.footing;
    let planted=null;
    if(stance){
     // Freeze the opposite ankle while the hips load an actual socket or settle
     // into the lanyard. The soles still use the original person's skinned boots.
     const ankles=Object.fromEntries(['Left','Right'].map(s=>[s,bones[s+'Foot'].getWorldPosition(V())]));
     const hip=bones.Hips.getWorldPosition(V()),caught=stance.phase==='caught';
     hip.y-=(caught?.18:stance.phase==='deep'?.095:.045)*stance.weight;
     bones.Hips.position.copy(bones.Hips.parent.worldToLocal(hip));root.updateMatrixWorld(true);
     for(const side of ['Left','Right'])leg(side,ankles[side],f,r,true);
     if(stance.world){
      const side=stance.foot,sole=base.workingSole(side),target=new T.Vector3(...stance.world);
      const delta=target.clone().sub(new T.Vector3(...sole.contact)).multiplyScalar(stance.weight);
      const wanted=bones[side+'Foot'].getWorldPosition(V()).add(delta);
      leg(side,wanted,f,r,true);
      const correction=base.workingSole(side);
      wanted.copy(bones[side+'Foot'].getWorldPosition(V()));
      wanted.y-=T.MathUtils.clamp(correction.gap+.002,-.10,.10)*stance.weight;
      leg(side,wanted,f,r,true);
      const measured=base.workingSole(side);
      planted={foot:side,target:stance.world,weight:stance.weight,...measured};
     }
    }
    for(const side of ['Left','Right']){const high=side==='Left',shoulder=bones[side+'Arm'].getWorldPosition(V()),wrist=shoulder.clone().addScaledVector(f,high?.34:.29).addScaledVector(r,high?-.06:.09);
     const relax=stance?.phase==='deep'?.13*stance.weight:stance?.phase==='caught'?-.13*stance.weight:0;
     wrist.y+=(high?.015+.065*phase:-.27+.04*phase)-relax;
     arms.solve(side,wrist,f,r);
     const palm=bones[side+'Hand'].getWorldPosition(V()),knuckle=bones[side+'HandMiddle1']||bones[side+'HandIndex1'];if(knuckle)palm.lerp(knuckle.getWorldPosition(V()),.88);else if(bones[side+'Hand_end'])palm.lerp(bones[side+'Hand_end'].getWorldPosition(V()),.43);else palm.addScaledVector(f,.05);
     palms[high?'upper':'lower']=palm.toArray();}
    root.updateMatrixWorld(true);root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
    workingHands=palms;report={climbPose:'loaded fixed strand at both palms',workingHands:palms,stance:stance?.phase??'terrain-sampled PR7 boot contact',planted,facingSlope:true};return;
   }
   // The motor position is untouched. All changes are skeletal rotations.
   const forward=new T.Vector3(0,0,1).applyQuaternion(root.quaternion),right=new T.Vector3(1,0,0).applyQuaternion(root.quaternion),body=player.position,pose=player.climbPose||{},phase=Number.isFinite(pose.phaseRadians)?pose.phaseRadians:Number.isFinite(pose.progress)?pose.progress*Math.PI*12:(Number(player.climbDistanceM)||0)/.6*Math.PI*2,contacts=pose.contacts;
   let pelvisLoweringM=0;
   if(contacts){
    for(const side of ['Left','Right']){
     const foot=contacts[side+'Foot'];if(!foot)continue;
     const hip=bones[side+'UpLeg'].getWorldPosition(V()),[a,b]=legLengths[side],reach=a+b-.006,horizontal=Math.hypot(hip.x-foot[0],hip.z-foot[2]);
     const allowedHeight=foot[1]+Math.sqrt(Math.max(0,reach*reach-horizontal*horizontal));
     pelvisLoweringM=Math.max(pelvisLoweringM,hip.y-allowedHeight);
    }
    pelvisLoweringM=T.MathUtils.clamp(pelvisLoweringM,0,.22);
    if(pelvisLoweringM>0){const hip=bones.Hips.getWorldPosition(V());hip.y-=pelvisLoweringM;bones.Hips.position.copy(bones.Hips.parent.worldToLocal(hip));root.updateMatrixWorld(true);}
   }
   if(pose.upperLanding){
    const hip=bones.Hips.getWorldPosition(V());hip.y-=.10;bones.Hips.position.copy(bones.Hips.parent.worldToLocal(hip));root.updateMatrixWorld(true);
    for(const [name,share] of [['Spine',.4],['Spine1',.35],['Spine2',.25]])worldRotation(bones[name],Q().setFromAxisAngle(right,.2*share).multiply(bones[name].getWorldQuaternion(Q())));
   }
   const handErrors={},footErrors={},supportTargets={};
   for(const [side,sign]of [['Left',1],['Right',-1]]){
    const alternate=Math.sin(phase+(side==='Left'?0:Math.PI)),hand=target(contacts,side+'Hand',body.clone().addScaledVector(right,sign*.22).addScaledVector(forward,.28).add(new T.Vector3(0,pose.upperLanding?1.04:1.49+.15*alternate,0))),foot=target(contacts,side+'Foot',body.clone().addScaledVector(right,sign*.15).addScaledVector(forward,.22).add(new T.Vector3(0,.22-.10*alternate,0)));
    const arm=arms.solve(side,hand,forward,right);handErrors[side]=arm.errorM;footErrors[side]=leg(side,foot,forward,right);supportTargets[side+'Hand']=hand.toArray();supportTargets[side+'Foot']=foot.toArray();
   }
   root.updateMatrixWorld(true);root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});footShadows.forEach(o=>{o.visible=false;});
   report={pelvisLoweringM,upperLandingPose:pose.upperLanding?'crouched-supported-transfer/free-hands-no-false-rope-contact':null,climbPose:'simulated PR7 named-bone contact pose',proceduralClimb:true,originalClimbClip:false,handTargetErrorsM:handErrors,footTargetErrorsM:footErrors,supportTargets};
  },stats:()=>({...base.stats(),...report,portrait:portrait?.stats||null,soleShadows:footShadows.map(mesh=>({visible:mesh.visible,opacity:mesh.visible?mesh.material.opacity:0})),appearance:appearance?.stats()||null,appearanceSource:frozenAppearance?'frozen-equipment-slots':'legacy-pr7',soleAttachmentLiftM:{...soleAttachmentLiftM},destroyed})};
 };
}
