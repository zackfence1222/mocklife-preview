import * as T from 'three';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {createRopeDynamics} from './rope-dynamics.js';
import {applyClimberFinish} from './climber-finish.js';
let ACTIVE_ROPE_QUERY=null;
let ANCHOR_HEIGHTS={};export function setBridgeAnchors(values){ANCHOR_HEIGHTS=values;}
export let BRIDGE_SLOPE=0,BRIDGE_CROSS=0;export function setBridgeSlope(value,cross=0){BRIDGE_SLOPE=value;BRIDGE_CROSS=cross;}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),clamp=T.MathUtils.clamp;
const smooth=x=>{x=clamp(x,0,1);return x*x*x*(x*(x*6-15)+10);};
export const STEP_SECONDS=1.5,END_TIME=90,START_Z=4.20;
// Tensioned, bank-anchored handlines. The shallow parabola is the small-sag
// approximation of a catenary. The same analytic curve drives the tube and palms.
export const ROPES={x:.37,height:1.25,sag:.045,near:1.54,far:-1.54,radius:.008,anchorX:.62,anchorHeight:.06,anchorFarHeight:.06,anchorNear:2.5,anchorFar:-2.5};
export function ropePoint(side,z){const u=clamp((z-ROPES.near)/(ROPES.far-ROPES.near),0,1);return V(side==='Left'?-ROPES.x:ROPES.x,ROPES.height+BRIDGE_CROSS*(side==='Left'?-ROPES.x:ROPES.x)+BRIDGE_SLOPE*T.MathUtils.lerp(ROPES.near,ROPES.far,u)-ROPES.sag*4*u*(1-u),T.MathUtils.lerp(ROPES.near,ROPES.far,u));}
export function ropeAnchor(side,bank){return V(side==='Left'?-ROPES.anchorX:ROPES.anchorX,ANCHOR_HEIGHTS[side+'-'+bank]??((bank==='near'?ROPES.anchorHeight:ROPES.anchorFarHeight)+BRIDGE_CROSS*(side==='Left'?-ROPES.anchorX:ROPES.anchorX)+BRIDGE_SLOPE*(bank==='near'?ROPES.anchorNear:ROPES.anchorFar)),bank==='near'?ROPES.anchorNear:ROPES.anchorFar);}
export function guideRopeCurve(side){return new class extends T.Curve{getPoint(t,target=V()){return target.copy(ropePoint(side,T.MathUtils.lerp(ROPES.near,ROPES.far,t)));}}();}
export function nearestRopePoint(side,p){if(ACTIVE_ROPE_QUERY)return ACTIVE_ROPE_QUERY(side,p);
 let z=clamp(p.z,ROPES.far,ROPES.near);const span=ROPES.far-ROPES.near,ddy=8*ROPES.sag/(span*span);
 for(let i=0;i<4;i++){const u=(z-ROPES.near)/span,q=ropePoint(side,z),dy=BRIDGE_SLOPE-4*ROPES.sag*(1-2*u)/span;z=clamp(z-((z-p.z)+(q.y-p.y)*dy)/(1+dy*dy+(q.y-p.y)*ddy),ROPES.far,ROPES.near);}
 return ropePoint(side,z);
}
export function addGuideRopes(scene){
 const ropePhoto=new T.TextureLoader().load('photo-patch/photo-rope.webp');ropePhoto.colorSpace=T.SRGBColorSpace;ropePhoto.wrapS=T.RepeatWrapping;ropePhoto.repeat.set(3,1);ropePhoto.anisotropy=8;
 const material=new T.MeshStandardMaterial({map:ropePhoto,color:new T.Color(1.3,1.3,1.3),roughness:.93}),endpoints=[],anchors={},initialHands={};
 material.onBeforeCompile=s=>{s.vertexShader='varying vec2 ropeUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nropeUV=uv;');s.fragmentShader='varying vec2 ropeUV;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=.94+.06*sin(ropeUV.x*400.+ropeUV.y*18.8496);');};material.customProgramCacheKey=()=> 'r11-weathered-braided-rope';
 for(const side of ['Left','Right']){
  const near=ropePoint(side,ROPES.near),far=ropePoint(side,ROPES.far),a=ropeAnchor(side,'near'),b=ropeAnchor(side,'far');
  anchors[side]={near:a.toArray(),far:b.toArray()};initialHands[side]=ropePoint(side,1.23).toArray();
  for(const [bank,position] of [['near',a],['far',b]]){const anchor=new T.Group();anchor.name='Grounded ice screw '+side+' '+bank;anchor.position.copy(position);const steel=new T.MeshStandardMaterial({color:0x929fa8,metalness:.7,roughness:.5,envMapIntensity:1.4}),shaft=new T.Mesh(new T.CylinderGeometry(.006,.006,.09,10),steel);shaft.position.y=-.045;anchor.add(shaft);const eye=new T.Mesh(new T.TorusGeometry(.018,.004,8,16),steel);eye.rotation.x=Math.PI/2;eye.position.y=.003;anchor.add(eye);anchor.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});scene.add(anchor);}
  endpoints.push({side,nearAnchor:a.toArray(),nearGuide:near.toArray(),farGuide:far.toArray(),farAnchor:b.toArray(),midspan:ropePoint(side,(ROPES.near+ROPES.far)/2).toArray(),sag:ROPES.sag});
 }
 // Local bearing lashings, with the same photographed rope texture.
 for(const sign of [-1,1])for(const end of [-1,1]){const points=[];for(let i=0;i<=96;i++){const t=i/96,angle=t*Math.PI*6,z=end*1.40+(t-.5)*.07;points.push(V(sign*.32+.043*Math.cos(angle),.105+BRIDGE_SLOPE*z+BRIDGE_CROSS*(sign*.32+.043*Math.cos(angle))+.058*Math.sin(angle),z));}const knot=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),96,.008,8,false),material);knot.name='Photo-reference white end lashing';knot.castShadow=knot.receiveShadow=true;scene.add(knot);}
 const dynamics=createRopeDynamics(scene,material,anchors,initialHands);ACTIVE_ROPE_QUERY=dynamics.nearest;return dynamics;
}
export function approvedGait(time,settings={}){
 const seconds=settings.stepSeconds??STEP_SECONDS,start=settings.startRungZ??START_Z,stride=settings.stepLength??.28,advance=settings.bodyAdvance??.14;
 const t=clamp(time,0,settings.endTime??END_TIME),n=Math.min(Math.floor(t/seconds+1e-9),settings.endTime?Math.ceil(settings.endTime/seconds)-1:Infinity),p=t/seconds-n,active=n%2?'Right':'Left',u=clamp((p-.16)/.69,0,1),feet={};
 for (const side of ['Left','Right']) {
  const completed=side==='Left'?Math.ceil(n/2):Math.floor(n/2);
  const positions=settings.footholds?.[side];
  const fromZ=positions?.[completed]??start-stride*completed;
  const toZ=side===active?(positions?.[completed+1]??fromZ-stride):fromZ;
  const progress=side===active?smooth(u):0;
  feet[side]={fromZ,toZ,progress,z:T.MathUtils.lerp(fromZ,toZ,progress),lift:side===active?(settings.footLift??.065)*Math.sin(Math.PI*u)**2:0,phase:side===active&&u>0&&u<1?'swing':'stance'};
 }
 const z0=start-advance*n,weightEnvelope=Math.sin(Math.PI*p),duration=settings.endTime??END_TIME,edge=.20,travel=t<edge?t*t/(2*edge):t>duration-edge?duration-edge-(duration-t)**2/(2*edge):t-edge/2,normalizedTravel=travel*duration/(duration-edge);
 const midpoint=field=>(feet.Left[field]+feet.Right[field])*.5;
 let bodyZ=start-advance*normalizedTravel/seconds;
 if(settings.footholds) {
   const at=n=>{const i=clamp(n,0,settings.endTime);return (settings.footholds.Left[Math.ceil(i/2)]+settings.footholds.Right[Math.floor(i/2)])*.5;};
   const z1=at(n),z2=at(n+1),delta=z2-z1;
   const tangent=(a,b)=>a*b>0?2*a*b/(a+b):0;
   const m1=tangent(z1-at(n-1),delta),m2=tangent(delta,at(n+2)-z2);
   bodyZ=T.MathUtils.lerp(z1,z2,p*p*(3-2*p))+(p*p*p-2*p*p+p)*m1+(p*p*p-p*p)*m2;
 }
 return {time:t,step:n,phase:p,active,feet,bodyZ,weightShift:(active==='Left'?1:-1)*(settings.bodyShift??.052)*weightEnvelope,weightSettled:p>=.16&&p<=.85,bodyDrop:(settings.bodyDrop??.010)*Math.sin(Math.PI*p)**2};
}
export async function loadApprovedCharacter(scene,support,options={}){const gltf=await new GLTFLoader().loadAsync('../shared/climber-web.glb');await applyClimberFinish(gltf.scene);return createApprovedCharacter(gltf,scene,support,options);}
export function createApprovedCharacter(gltf,scene,support=()=>.151,options={}){
 const root=new T.Group();root.name='ApprovedClimberCrossing';const model=gltf.scene;root.add(model);scene.add(root);root.rotation.y=Math.PI;
 const bones={},meshes=[];model.traverse(o=>{if(o.isBone)bones[o.name]=o;if(o.isMesh){meshes.push(o);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;}});
 const clip=gltf.animations.find(a=>a.name==='Ground_Walk_Shoulder_Repair');if(!clip)throw Error('Approved repaired clip missing');
 root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(model,true);model.scale.multiplyScalar(1.8/box.getSize(V()).y);root.updateMatrixWorld(true);
 const rest={};for(const [name,b] of Object.entries(bones))rest[name]={p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone(),wp:b.getWorldPosition(V()),wq:b.getWorldQuaternion(Q()),matrixWorld:b.matrixWorld.toArray()};
 const restNodes={};model.traverse(o=>restNodes[o.name]={position:o.position.toArray(),quaternion:o.quaternion.toArray(),scale:o.scale.toArray(),matrixWorld:o.matrixWorld.toArray()});
 const bindings=clip.tracks.map(t=>({binding:T.PropertyBinding.create(model,t.name),interpolant:t.createInterpolant()}));
 const reset=()=>{for(const [name,b] of Object.entries(bones)){b.position.copy(rest[name].p);b.quaternion.copy(rest[name].q);b.scale.copy(rest[name].s);}};
 const applyClip=time=>{reset();for(const {binding,interpolant} of bindings)binding.setValue(interpolant.evaluate(time),0);};
 const point=v=>v.m.getVertexPosition(v.i,V()).applyMatrix4(v.m.matrixWorld);
 const data={};
 for(const side of ['Left','Right']){
  const boot=[],glove=[],foot=side+'Foot',hand=side+'Hand';
  for(const m of meshes){if(!m.isSkinnedMesh)continue;const ids=m.geometry.attributes.skinIndex,w=m.geometry.attributes.skinWeight,pos=m.geometry.attributes.position;const joints=m.skeleton.bones.map(b=>b.name);
   for(let i=0;i<pos.count;i++){let fw=0,hw=0;for(let k=0;k<4;k++){const name=joints[ids.getComponent(i,k)];if([foot,side+'ToeBase',side+'ToeBase_end'].includes(name))fw+=w.getComponent(i,k);if([hand,hand+'_end'].includes(name))hw+=w.getComponent(i,k);}if(fw>.48||hw>.55){const p=point({m,i});if(fw>.48)boot.push({m,i,p});if(hw>.55)glove.push({m,i,p});}}
  }
  boot.sort((a,b)=>a.p.y-b.p.y);const bottom=boot.filter(v=>v.p.y<boot[0].p.y+.012),anchor=[...bottom].sort((a,b)=>(Math.abs(a.p.z-rest[foot].wp.z)+Math.abs(a.p.x-rest[foot].wp.x)*.3)-(Math.abs(b.p.z-rest[foot].wp.z)+Math.abs(b.p.x-rest[foot].wp.x)*.3))[0];
  const palm=V();for(const v of glove)palm.add(v.p);palm.divideScalar(glove.length);
  const handDirection=rest[hand+'_end'].wp.clone().sub(rest[hand].wp).normalize(),handQ=Q().setFromUnitVectors(handDirection,V(side==='Left'?-.10:.10,-.50,-1).normalize()).multiply(rest[hand].wq);
  const cells=new Map();
  for(const vertex of boot) {
    if(vertex.p.y>boot[0].p.y+.10)break;
    const key=Math.floor(vertex.p.x/.01)+','+Math.floor(vertex.p.z/.01);
    if(!cells.has(key))cells.set(key,vertex);
  }
  data[side]={boot,bottom,soleProbes:[...cells.values()],landingHeights:new Map(),anchor,offset:anchor.p.clone().sub(rest[foot].wp),footQ:Q().setFromUnitVectors(V(0,1,0),V(-BRIDGE_CROSS,1,-BRIDGE_SLOPE).normalize()).multiply(rest[foot].wq.clone()),glove,palmOffset:palm.clone().sub(rest[hand].wp),handQ,restHandDirection:handDirection,handRotation:handQ.clone().multiply(rest[hand].wq.clone().invert()),legLengths:[rest[side+'UpLeg'].wp.distanceTo(rest[side+'Leg'].wp),rest[side+'Leg'].wp.distanceTo(rest[foot].wp)],armLengths:[rest[side+'Arm'].wp.distanceTo(rest[side+'ForeArm'].wp),rest[side+'ForeArm'].wp.distanceTo(rest[hand].wp)]};
 }
 const worldQ=(b,q)=>{b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q));b.updateWorldMatrix(false,true);};
 const aim=(name,child,target)=>{const b=bones[name],p=b.getWorldPosition(V()),from=bones[child].getWorldPosition(V()).sub(p).normalize(),to=target.clone().sub(p).normalize();worldQ(b,Q().setFromUnitVectors(from,to).multiply(b.getWorldQuaternion(Q())));};
 function ik(aName,bName,cName,target,pole,lengths){const a=bones[aName].getWorldPosition(V()),delta=target.clone().sub(a),raw=delta.length(),[l1,l2]=lengths,d=clamp(raw,Math.abs(l1-l2)+.001,l1+l2-.001),u=delta.normalize(),c=clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-.99999,.99999),bend=pole.clone().addScaledVector(u,-pole.dot(u)).normalize(),b=a.clone().addScaledVector(u,l1*c).addScaledVector(bend,l1*Math.sqrt(1-c*c));aim(aName,bName,b);aim(bName,cName,a.clone().addScaledVector(u,d));return {reachLimit:raw>d+.0001,elbowDegrees:Math.acos(clamp((l1*l1+l2*l2-d*d)/(2*l1*l2),-1,1))*180/Math.PI};}
 let report={};
 function pose(time=0,balance=0,mode='crossing'){
  const plan=approvedGait(time,options.gait);root.position.set(0,0,mode==='baseline'?(options.gait?.startRungZ??START_Z):plan.bodyZ-(options.gait?.startRungZ-options.gait?.bodyStartZ||.025));root.rotation.set(0,Math.PI,0);
  if(mode==='baseline')applyClip((time%clip.duration+clip.duration)%clip.duration);else {
   // Reuse the original walk clip's upper-body variation; legs remain contact IK.
   applyClip((.3125+time*clip.duration/2)%clip.duration);
   const moving={};for(const name of ['Spine','Spine1','Spine2','Neck','Head'])if(bones[name])moving[name]=bones[name].quaternion.clone();
   applyClip(.3125);for(const [name,q] of Object.entries(moving))bones[name].quaternion.slerp(q,.42);
  }
  root.updateMatrixWorld(true);
  // During a transfer, interpolate the two actual tread/landing heights. Sampling
  // terrain between rungs would incorrectly pull a swinging boot down a cliff.
  const actualSupport=(x,z)=>{const y=support(x,z);if(y==null||!Number.isFinite(y))throw Error('No actual bearing surface at '+x+','+z);return y;};
  const footSurfaces=Object.fromEntries(['Left','Right'].map(side=>{const f=plan.feet[side],x=side==='Left'?-.13:.13,a=actualSupport(x,f.fromZ),b=actualSupport(x,f.toZ);return [side,T.MathUtils.lerp(a,b,f.progress)];}));
  // Follow a small bank step-down continuously while both stance feet stay locked.
  let surface=mode==='baseline'?(actualSupport(0,plan.feet[plan.active==='Left'?'Right':'Left'].z)):Math.min(footSurfaces.Left,footSurfaces.Right);
  // Preserve knee bend by following the lower planted boot as the first foot
  // drops off the far edge. The clipped old pelvis path raised it above leg reach.
  root.position.y=mode==='baseline'?surface:surface-.045-plan.bodyDrop;root.position.x=mode==='baseline'?0:plan.weightShift+clamp(balance,-1,1)*.015;
  root.updateMatrixWorld(true);
  const feet={},hands={};
  if(mode==='crossing'){
   // Small visual correction: carry the loaded torso forward and look toward the next treads.
   // Only torso/head pose changes; corrected clavicle local transforms and bind data stay fixed.
   const cycle=Math.PI*time/(options.gait?.stepSeconds??STEP_SECONDS),settle=Math.sin(Math.PI*plan.phase),turn=.032*Math.sin(cycle);
   worldQ(bones.Hips,Q().setFromEuler(new T.Euler(.012*settle,turn,-.018*Math.sin(cycle))).multiply(bones.Hips.getWorldQuaternion(Q())));
   worldQ(bones.Spine1,Q().setFromEuler(new T.Euler(-.12-.028*settle,-turn*.65,.018*Math.sin(cycle))).multiply(bones.Spine1.getWorldQuaternion(Q())));
   if(options.farBankSupport)worldQ(bones.Spine1,Q().setFromAxisAngle(V(0,0,1),-clamp(balance,-1,1)*.22).multiply(bones.Spine1.getWorldQuaternion(Q())));
   worldQ(bones.Neck,Q().setFromAxisAngle(V(1,0,0),-.12-.025*Math.sin(cycle*.5)).multiply(bones.Neck.getWorldQuaternion(Q())));
   worldQ(bones.Head,Q().setFromAxisAngle(V(1,0,0),-.07-.018*settle).multiply(bones.Head.getWorldQuaternion(Q())));
   // Rest-corrected clavicles are never driven by the old procedural shoulder transfer.
   for(const side of ['Left','Right']){const b=bones[side+'Shoulder'],r=rest[side+'Shoulder'];b.position.copy(r.p);b.quaternion.copy(r.q);b.scale.copy(r.s);}
   root.updateMatrixWorld(true);
   for(const side of ['Left','Right']){
    const d=data[side],f=plan.feet[side],x=side==='Left'?-.13:.13,sy=footSurfaces[side],target=V(x,(sy??surface)+f.lift+.001,f.z),ankle=target.clone().sub(d.offset),swingPitch=f.phase==='swing'?.12*Math.sin(Math.PI*f.progress*2):0;
    const onSnow=(options.farBankSupport&&f.z < -1.54)||(options.gait?.footholds&&f.z>1.54);
    function normalAt(z) {
      if(!options.gait?.footholds || Math.abs(z)<=1.54)return V(-BRIDGE_CROSS,1,-BRIDGE_SLOPE).normalize();
      const h=actualSupport(x,z);
      const dx=((support(x+.045,z)??h)-(support(x-.045,z)??h))/.09;
      const dz=((support(x,z+.045)??h)-(support(x,z-.045)??h))/.09;
      return V(-dx,1,-dz).normalize();
    }
    function landingHeight(z){
      if(d.landingHeights.has(z))return d.landingHeights.get(z);
      const turn=Q().setFromUnitVectors(V(0,1,0),normalAt(z));
      let anchorY=-Infinity;
      for(const probe of d.soleProbes){
        const delta=probe.p.clone().sub(d.anchor.p).applyQuaternion(turn);
        const y=support(x+delta.x,z+delta.z);
        if(y!==null)anchorY=Math.max(anchorY,y-delta.y);
      }
      if(!Number.isFinite(anchorY))anchorY=actualSupport(x,z);
      d.landingHeights.set(z,anchorY);return anchorY;
    }
    const swingHeight=T.MathUtils.lerp(landingHeight(f.fromZ),landingHeight(f.toZ),f.progress)+f.lift+.001;
    const normal=normalAt(f.fromZ).lerp(normalAt(f.toZ),f.progress).normalize();
    const levelQ=Q().setFromUnitVectors(V(0,1,0),normal).multiply(rest[side+'Foot'].wq);
    const footQ=Q().setFromAxisAngle(V(1,0,0),swingPitch).multiply(levelQ);let reachLimit=false;
    bones[side+'ToeBase'].quaternion.copy(rest[side+'ToeBase'].q);bones[side+'ToeBase_end'].quaternion.copy(rest[side+'ToeBase_end'].q);
    // Resolve only real bearing surfaces in stance. An overhanging toe has
    // no support; inventing a snow plane below it lifts the entire boot.
    const grounded=f.phase==='stance';
    const probes=d.soleProbes;
    const contact=grounded?1:0;
    for(let i=0;i<6;i++){
      reachLimit=ik(side+'UpLeg',side+'Leg',side+'Foot',ankle,V(0,0,-1),d.legLengths).reachLimit;
      worldQ(bones[side+'Foot'],footQ);root.updateMatrixWorld(true);
      const a=point(d.anchor);
      let clearance=Infinity;
      if(contact>0)for(const vertex of probes){
        const p=point(vertex);
        const height=support(p.x,p.z);
        if(height!==null)clearance=Math.min(clearance,p.y-height);
      }
      if(!Number.isFinite(clearance))clearance=a.y-sy;
      const correction=T.MathUtils.lerp(swingHeight-a.y,f.lift+.001-clearance,contact);
      const error=V(target.x-a.x,correction,target.z-a.z);
      if(error.length()<.000025)break;
      ankle.add(error);
    }
    root.updateMatrixWorld(true);const a=point(d.anchor),positions=d.boot.map(v=>point(v)),min=Math.min(...positions.map(p=>p.y)),bearing=positions.map(p=>({p,h:support(p.x,p.z)})).filter(v=>v.h!==null),clearance=bearing.length?Math.min(...bearing.map(v=>v.p.y-v.h)):Math.min(...positions.map(p=>p.y-sy-BRIDGE_CROSS*(p.x-x)-BRIDGE_SLOPE*(p.z-f.z)));feet[side]={phase:f.phase,rungZ:f.z,surfaceY:sy,physicalSurfaceY:support(x,f.z),target:target.toArray(),actualCramponVertex:a.toArray(),soleMinimumY:min,soleGap:clearance,bearingVertexCount:bearing.length,anchorHorizontalError:Math.hypot(a.x-target.x,a.z-target.z),actualSupportY:support(a.x,a.z),reachLimit,checkedVertices:d.boot.length};
   }
   for(const side of ['Left','Right']){
    const d=data[side],target=ropePoint(side,plan.bodyZ-.17+.032*Math.sin(Math.PI*time+(side==='Left'?0:Math.PI)));
    if (options.gait?.footholds && plan.bodyZ > 1.43) {
     const approach=smooth((plan.bodyZ-1.43)/.65),sign=side==='Left'?-1:1;
     target.z=T.MathUtils.lerp(target.z,plan.bodyZ-.28,approach);
     target.y=T.MathUtils.lerp(target.y,root.position.y+(side==='Left'?1.02:1.24),approach);
     target.x+=sign*.12*approach;
     if(side==='Left'){target.y+=.075*approach;target.x+=.04*approach;target.z+=.05*approach;}
    }
    if(options.gait?.footholds && plan.bodyZ<-1.25) {
      const finish=smooth((-1.25-plan.bodyZ)/.58);
      target.z=T.MathUtils.lerp(target.z,plan.bodyZ-.14,finish);
      target.y=T.MathUtils.lerp(target.y,root.position.y+1.07,finish);
      target.x=T.MathUtils.lerp(target.x,side==='Left'?-.36:.36,finish);
    }
    const shoulderDrop=bones[side+'Arm'].getWorldPosition(V()).y-target.y,handDown=clamp(.25+1.6*(shoulderDrop-.20),.20,.60),handQ=Q().setFromUnitVectors(d.restHandDirection,V(side==='Left'?-.10:.10,-handDown,-1).normalize()).multiply(rest[side+'Hand'].wq),handRotation=handQ.clone().multiply(rest[side+'Hand'].wq.clone().invert()),offset=d.palmOffset.clone().applyQuaternion(handRotation),wrist=target.clone().sub(offset);let solve;
    // Solve against the deformed mitten centroid, rather than only the wrist bone.
    // This corrects the small blend-weight offset without touching approved clavicles.
    let palm=V();
    // Only the far-bank step-down changes wrist orientation. Keep every preview pose exact.
    const bankWristBlend=clamp((.151-surface)/(.151-.052),0,1)*.72,previewHandQ=handQ.clone();
    for(let i=0;i<(bankWristBlend>0?8:3);i++){solve=ik(side+'Arm',side+'ForeArm',side+'Hand',wrist,V(side==='Left'?-.08:.08,-.25,1),d.armLengths);if(bankWristBlend>0){const forearmDirection=bones[side+'Hand'].getWorldPosition(V()).sub(bones[side+'ForeArm'].getWorldPosition(V())).normalize(),aligned=Q().setFromUnitVectors(d.restHandDirection,forearmDirection).multiply(rest[side+'Hand'].wq);handQ.copy(previewHandQ).slerp(aligned,bankWristBlend);}worldQ(bones[side+'Hand'],handQ);root.updateMatrixWorld(true);palm.set(0,0,0);for(const v of d.glove)palm.add(point(v));palm.divideScalar(d.glove.length);const error=target.clone().sub(palm);if(error.length()<.000025)break;wrist.add(error);}
    let closest=Infinity;for(const v of d.glove.filter((_,i)=>i%64===0)){const p=point(v);closest=Math.min(closest,p.distanceTo(nearestRopePoint(side,p)));}
    const shoulder=bones[side+'Arm'].getWorldPosition(V()),elbow=bones[side+'ForeArm'].getWorldPosition(V()),hand=bones[side+'Hand'].getWorldPosition(V()),handEnd=bones[side+'Hand_end'].getWorldPosition(V()),wristBend=elbow.clone().sub(hand).negate().normalize().angleTo(handEnd.clone().sub(hand).normalize())*180/Math.PI;
    hands[side]={wrist:hand.toArray(),palmCenter:palm.toArray(),target:target.toArray(),palmTargetError:palm.distanceTo(target),palmToActualCurve:palm.distanceTo(nearestRopePoint(side,palm)),nearestGloveVertexToRopeAxis:closest,elbowDegrees:solve.elbowDegrees,wristBendDegrees:wristBend,reachLimit:solve.reachLimit,shoulder:shoulder.toArray(),elbow:elbow.toArray(),gloveVertices:d.glove.length};
   }
  }
  root.updateMatrixWorld(true);report={asset:'User-approved shoulder-repaired Hunyuan climber',assetFile:'climber-web.glb',mode,time,balance,step:plan.step,phase:plan.phase,boneCount:Object.keys(bones).length,feet,hands,bodyPosition:root.position.toArray(),hipPosition:bones.Hips.getWorldPosition(V()).toArray(),shoulderBindUnchanged:true,posture:{rootForwardOffset:.025,torsoForwardRadians:.135,additionalNeckLookDownRadians:.15,additionalHeadLookDownRadians:.08},clavicleLocalDeviation:Math.max(...['Left','Right'].map(s=>bones[s+'Shoulder'].quaternion.clone().normalize().angleTo(rest[s+'Shoulder'].q.clone().normalize()))),weightSettled:plan.weightSettled,method:'Continuous root travel, original walk-clip upper-body blending, pelvis/spine counterrotation and swing ankle roll; short step-to gait, actual skinned crampon contact correction and stance locking; kinematic skinned-palm targets and position-based dynamic rope; mitten silhouette approximation with no finger joints; no full physics or mocap claim'};return plan;
 }
 function serialize(){root.updateMatrixWorld(true);const nodes={},bonesOut={};model.traverse(o=>{nodes[o.name]={position:o.position.toArray(),quaternion:o.quaternion.toArray(),scale:o.scale.toArray(),matrixWorld:o.matrixWorld.toArray()};if(o.isBone)bonesOut[o.name]=nodes[o.name];});return {time:report.time,rootMatrix:root.matrixWorld.toArray(),nodes,bones:bonesOut,diagnostics:report};}
 pose(0);return {root,model,gltf,pose,diagnostics:()=>report,serialize,restNodes,calibration:()=>Object.fromEntries(Object.entries(data).map(([s,d])=>[s,{soleOffset:d.offset.toArray(),palmOffset:d.palmOffset.toArray(),legLengths:d.legLengths,armLengths:d.armLengths,bootVertices:d.boot.length,gloveVertices:d.glove.length}]))};
}
