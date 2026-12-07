import * as T from 'three';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {applyClimberFinish} from './climber-finish.js';
const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
export async function loadClimber(scene,height){
 const gltf=await new GLTFLoader().loadAsync('../shared/climber-web.glb');
 await applyClimberFinish(gltf.scene);
 const root=new T.Group(),model=gltf.scene;root.add(model);scene.add(root);
 const bones={},skins=[];model.traverse(o=>{if(o.isBone)bones[o.name]=o;if(o.isMesh){o.layers.enable(1);o.layers.enable(2);o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;if(o.isSkinnedMesh)skins.push(o);}});
 const box=new T.Box3().setFromObject(model,true);model.scale.multiplyScalar(1.78/box.getSize(V()).y);root.updateMatrixWorld(true);model.position.y-=new T.Box3().setFromObject(model,true).min.y;root.updateMatrixWorld(true);
 const clip=gltf.animations.find(c=>c.name==='Ground_Walk_Shoulder_Repair');if(!clip)throw Error('现有登山人物的行走动画缺失');
 const rest=Object.fromEntries(Object.entries(bones).map(([name,b])=>[name,{position:b.position.clone(),quaternion:b.quaternion.clone(),scale:b.scale.clone()}]));
 const idleTracks=clip.tracks.map(track=>{
  const [name,property]=track.name.split('.'),quaternion=property==='quaternion',interpolant=track.createInterpolant();
  let value=rest[name]?.[property]?.toArray();
  if(!/^(Hips|LeftUpLeg|RightUpLeg|LeftLeg|RightLeg|LeftFoot|RightFoot|LeftToe|RightToe)/.test(name)||!value){
   for(let i=0;i<20;i++){const x=Array.from(interpolant.evaluate(i/20*clip.duration));if(i===0)value=x;else if(quaternion)value=Q().fromArray(value).slerp(Q().fromArray(x),1/(i+1)).toArray();else value=value.map((v,k)=>v+(x[k]-v)/(i+1));}
  }
  return new track.constructor(track.name,[0,1],[...value,...value]);
 });
 const mixer=new T.AnimationMixer(model),walk=mixer.clipAction(clip),idle=mixer.clipAction(new T.AnimationClip('Relaxed_Standing',1,idleTracks));walk.play();idle.play();walk.weight=0;idle.weight=1;
 walk.weight=1;idle.weight=0;const zz={Left:[],Right:[]};
 for(let i=0;i<40;i++){mixer.setTime(i/40*clip.duration);root.updateMatrixWorld(true);for(const side of ['Left','Right'])zz[side].push(bones[side+'Foot'].getWorldPosition(V()).z);}
 const naturalSpeed=T.MathUtils.clamp((Math.max(...zz.Left)-Math.min(...zz.Left)+Math.max(...zz.Right)-Math.min(...zz.Right))/clip.duration,.25,1.5);
 mixer.setTime(0);walk.weight=0;idle.weight=1;
 const sole={};
 for(const side of ['Left','Right']){
  const vertices=[];
  for(const mesh of skins){const ids=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight,names=mesh.skeleton.bones.map(b=>b.name);for(let i=0;i<ids.count;i++){let w=0;for(let j=0;j<4;j++)if(names[ids.getComponent(i,j)]?.startsWith(side+'Foot')||names[ids.getComponent(i,j)]?.startsWith(side+'Toe'))w+=weights.getComponent(i,j);if(w>.60)vertices.push({mesh,index:i});}}
  sole[side]=vertices.filter((_,i)=>i%Math.max(1,Math.floor(vertices.length/35))===0);
 }
 function matrices(){root.updateMatrixWorld(true);for(const mesh of skins)mesh.skeleton.update();}
 function footGap(side){let min=Infinity;for(const v of sole[side]){const p=v.mesh.getVertexPosition(v.index,V()).applyMatrix4(v.mesh.matrixWorld),y=height(p.x,p.z);if(y!==null)min=Math.min(min,p.y-y);}return Number.isFinite(min)?min:0;}
 function worldRotation(bone,q){bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(q));bone.updateWorldMatrix(false,true);}
 function aim(name,child,target){const b=bones[name],p=b.getWorldPosition(V()),from=bones[child].getWorldPosition(V()).sub(p).normalize(),to=target.clone().sub(p).normalize();worldRotation(b,Q().setFromUnitVectors(from,to).multiply(b.getWorldQuaternion(Q())));}
 const lengths={};for(const side of ['Left','Right'])lengths[side]=[bones[side+'UpLeg'].getWorldPosition(V()).distanceTo(bones[side+'Leg'].getWorldPosition(V())),bones[side+'Leg'].getWorldPosition(V()).distanceTo(bones[side+'Foot'].getWorldPosition(V()))];
 function adjustLeg(side,delta,limit=.13,anchor=null){
  const hip=bones[side+'UpLeg'].getWorldPosition(V()),knee=bones[side+'Leg'].getWorldPosition(V()),ankle=bones[side+'Foot'].getWorldPosition(V()),fq=bones[side+'Foot'].getWorldQuaternion(Q());
  const target=ankle.clone();if(anchor){target.x+=T.MathUtils.clamp(anchor.x-ankle.x,-.24,.24);target.z+=T.MathUtils.clamp(anchor.z-ankle.z,-.24,.24);}target.y+=T.MathUtils.clamp(delta,-limit,limit);const [a,b]=lengths[side],d=target.clone().sub(hip),len=T.MathUtils.clamp(d.length(),Math.abs(a-b)+.002,a+b-.002),dir=d.normalize();
  let pole=weight<.15?new T.Vector3(0,0,1).applyQuaternion(root.quaternion):knee.clone().sub(hip);pole.addScaledVector(dir,-pole.dot(dir));if(pole.lengthSq()<1e-5)pole.set(0,0,1).applyQuaternion(root.quaternion);pole.normalize();
  const c=T.MathUtils.clamp((a*a+len*len-b*b)/(2*a*len),-.999,.999),k=hip.clone().addScaledVector(dir,a*c).addScaledVector(pole,a*Math.sqrt(1-c*c));
  aim(side+'UpLeg',side+'Leg',k);aim(side+'Leg',side+'Foot',hip.clone().addScaledVector(dir,len));worldRotation(bones[side+'Foot'],fq);
 }
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;const sc=shadowCanvas.getContext('2d'),gradient=sc.createRadialGradient(32,32,2,32,32,30);gradient.addColorStop(0,'rgba(10,31,45,.55)');gradient.addColorStop(1,'rgba(10,31,45,0)');sc.fillStyle=gradient;sc.fillRect(0,0,64,64);
 const shadowMap=new T.CanvasTexture(shadowCanvas),shadows={};
 for(const side of ['Left','Right']){const shadow=new T.Mesh(new T.PlaneGeometry(.55,.72),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,opacity:.5,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));shadow.rotation.x=-Math.PI/2;shadow.renderOrder=3;scene.add(shadow);shadows[side]=shadow;}
 let weight=0,report={},locks={Left:null,Right:null};
 const locked={Left:false,Right:false};root.rotation.y=Math.PI;
 return {root,setVisible(v){root.visible=v;for(const s of Object.values(shadows))s.visible=v;},update(player,dt){
  weight=T.MathUtils.damp(weight,player.speed>.05?1:0,11,dt);walk.weight=weight;idle.weight=1-weight;
  walk.timeScale=Math.max(.12,player.speed/naturalSpeed);mixer.update(dt);
  root.position.copy(player.position);const turn=Math.atan2(Math.sin(player.facing-root.rotation.y),Math.cos(player.facing-root.rotation.y));root.rotation.y+=turn*(1-Math.exp(-dt*9));if(Math.abs(turn)>.32){locks.Left=locks.Right=null;}matrices();
  const left=footGap('Left'),right=footGap('Right');
  for(const side of ['Left','Right']){const low=side==='Left'?left:right,other=side==='Left'?right:left,contact=player.speed>.04&&weight>.25&&low<other+.018;if(contact){if(!locks[side])locks[side]=bones[side+'Foot'].getWorldPosition(V());}else locks[side]=null;locked[side]=!!locks[side];}if(player.grounded!==false){root.position.y+=T.MathUtils.clamp(.018-Math.min(left,right),-.14,.14);
  // Settle the pelvis on uneven ground so the downhill leg can reach without
  // stretching; the uphill knee bends instead of leaving the other boot afloat.
  root.position.y-=Math.min(.16,Math.abs(left-right)*.65)*(1-weight);matrices();
  for(let pass=0;pass<2;pass++)for(const side of ['Left','Right']){const gap=footGap(side);if(weight<.15||gap<.14)adjustLeg(side,.018-gap,weight<.15?.30:.13,locks[side]);matrices();}}
  matrices();report={leftSoleGap:footGap('Left'),rightSoleGap:footGap('Right'),walkWeight:weight,nativeClipSpeed:naturalSpeed,stanceLocked:{...locked},turnRadians:turn};
  for(const side of ['Left','Right']){const p=bones[side+'Foot'].getWorldPosition(V()),y=height(p.x,p.z);if(y===null){shadows[side].visible=false;continue;}const gap=side==='Left'?report.leftSoleGap:report.rightSoleGap;shadows[side].visible=true;shadows[side].position.set(p.x,y+.018,p.z);shadows[side].material.opacity=T.MathUtils.clamp(.55-gap*1.5,.08,.55);const dx=((height(p.x+.12,p.z)??y)-(height(p.x-.12,p.z)??y))/.24,dz=((height(p.x,p.z+.12)??y)-(height(p.x,p.z-.12)??y))/.24;shadows[side].quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(-dx,1,-dz).normalize());}
 },stats:()=>({clip:clip.name,footSamples:Object.fromEntries(Object.entries(sole).map(([s,a])=>[s,a.length])),...report})};
}
