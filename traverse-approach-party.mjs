// Two simulated travellers on the public PR7 mesh. Walk is CMU 07_01, credited to the
// CMU Graphics Lab and NSF EIA-0196217. The only derivative loaded here is a 12-pose
// walking mesh. There is no face scan, headlamp, private portrait or second live skeleton.
import {campCarrierTrack} from './basecamp-life.mjs';
import {
  loadNpcAsset,
  loadClimberPbrTextures,
  createClimberNpcMaterial,
  createRiggedNpcInstance,
} from './everest-npc-models.mjs?build=everest-ascent-116';
const MODEL=new URL('./assets/traverse-ground/approach-party.bin?build=khumbu-field-30',import.meta.url);
const pace=.83,firstLeader=53,ropeGap=9.4;
const valleyPaceMps=1.16;
const RIGGED_STRIDE_M=1.46;

function unpack(T,bytes){
 const h=new DataView(bytes),count=h.getUint32(4,true),nix=h.getUint32(8,true),frames=h.getUint32(12,true),stride=h.getFloat32(16,true);
 if(h.getUint32(0,false)!==0x52505431||count<100||count>8000||nix%3||frames<4||frames>24||stride<.5||stride>3)throw Error('离营队步态数据异常');
 const expected=24+count*(frames*6+6)+nix*2+frames*24;
 if(bytes.byteLength!==expected)throw Error('离营队步态数据不完整');
 let off=24;
 const packed=new Int16Array(bytes,off,count*3*frames);off+=packed.byteLength;
 const color=new Uint8Array(bytes,off,count*3);off+=color.byteLength;
 const coat=new Uint8Array(bytes,off,count);off+=count;
 const leg=new Uint8Array(bytes,off,count*2);off+=leg.byteLength;
 const ix=new Uint16Array(bytes,off,nix);off+=ix.byteLength;
 const foot=new Float32Array(frames*6);for(let i=0;i<foot.length;i++)foot[i]=h.getFloat32(off+i*4,true);
 const geo=new T.BufferGeometry(),positions=[],normals=[];
 geo.setIndex(new T.BufferAttribute(ix,1));
 for(let f=0;f<frames;f++){
   const ps=new Float32Array(count*3),start=f*ps.length;
   for(let i=0;i<ps.length;i++)ps[i]=packed[start+i]*.001;
   const attr=new T.BufferAttribute(ps,3);geo.setAttribute('position',attr);geo.computeVertexNormals();
   positions.push(attr);normals.push(new T.BufferAttribute(geo.getAttribute('normal').array.slice(),3));
 }
 const colorCopy=new Uint8Array(color),coatCopy=new Uint8Array(coat),p0=positions[0].array;
 for(let i=0;i<count;i++){
   const y=p0[i*3+1],r=colorCopy[i*3],g=colorCopy[i*3+1],b=colorCopy[i*3+2];
   // Smooth isolated dark seam triangles on arms/shoulders/hips into clean fabric
   if(coatCopy[i]>40&&r<90&&g<90&&b<90&&y>0.72&&y<1.48){
     colorCopy[i*3]=176;colorCopy[i*3+1]=176;colorCopy[i*3+2]=176;
   }
 }
 geo.setAttribute('position',positions[0]);geo.setAttribute('normal',normals[0]);geo.setAttribute('color',new T.BufferAttribute(colorCopy,3,true));
 geo.setAttribute('partyCoat',new T.BufferAttribute(coatCopy,1,true));geo.setAttribute('partyLeg',new T.BufferAttribute(leg,2,true));
 geo.morphAttributes.position=positions;geo.morphAttributes.normal=normals;geo.computeBoundingSphere();geo.boundingSphere.radius+=.24;
 return {geometry:geo,frames,stride,foot};
}

function person(T,asset,parent,dye){
 const lift={value:new T.Vector2()},color=new T.Vector3(...dye);
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,metalness:.015,side:T.DoubleSide});
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
 function feet(shader){
   shader.uniforms.partyLift=lift;
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 partyLeg;uniform vec2 partyLift;').replace('#include <morphtarget_vertex>','#include <morphtarget_vertex>\ntransformed.y+=dot(partyLeg,partyLift);');
 }
 depth.onBeforeCompile=feet;depth.customProgramCacheKey=()=> 'departure-boot-depth';
 material.onBeforeCompile=sh=>{
   feet(sh);sh.uniforms.partyDye={value:color};
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float partyCoat;varying float crewCloth;').replace('#include <begin_vertex>','#include <begin_vertex>\ncrewCloth=partyCoat;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float crewCloth;uniform vec3 partyDye;').replace('#include <color_fragment>','#include <color_fragment>\nfloat clothShade=mix(0.66,1.0,smoothstep(0.06,0.52,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))));diffuseColor.rgb=mix(diffuseColor.rgb,partyDye*clothShade,smoothstep(0.12,0.58,crewCloth));');
 };
 material.customProgramCacheKey=()=> 'departure-pack-and-jacket-v2';
 const mesh=new T.Mesh(asset.geometry,material);mesh.customDepthMaterial=depth;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
 const w=mesh.morphTargetInfluences;let lastA=0,lastB=0;
 let place=null,clearance=[0,0];
 function update(p,cycle,ground){
   place=p;mesh.position.set(p.x,p.y,p.z);mesh.rotation.y=p.yaw;
   const m=(cycle-Math.floor(cycle))*asset.frames,a=Math.floor(m),b=(a+1)%asset.frames,t=m-a;
   w[lastA]=w[lastB]=0;w[a]=1-t;w[b]=t;lastA=a;lastB=b;
   const c=Math.cos(p.yaw),s=Math.sin(p.yaw),f=asset.foot;
   for(let side=0;side<2;side++){
     const k=a*6+side*3,l=b*6+side*3,dx=f[k]+(f[l]-f[k])*t,dz=f[k+2]+(f[l+2]-f[k+2])*t;
     const x=p.x+c*dx+s*dz,z=p.z-s*dx+c*dz;
     const delta=ground(x,z)-p.y,sole=f[k+1]+(f[l+1]-f[k+1])*t;
     lift.value.setComponent(side,Math.max(-.24,Math.min(.24,delta))+.006);
     clearance[side]=sole+lift.value.getComponent(side)-delta;
   }
 }
 return {mesh,update,report:()=>({position:place,bootGapsM:[...clearance]}),dispose(){parent.remove(mesh);depth.dispose();material.dispose();}};
}

function tether(T,parent){
 const n=20,sides=5,points=new Float32Array((n+1)*sides*3),normals=new Float32Array(points.length),ix=[];
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(points,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('normal',new T.BufferAttribute(normals,3).setUsage(T.DynamicDrawUsage));
 for(let i=0;i<n;i++)for(let k=0;k<sides;k++){const a=i*sides+k,b=i*sides+(k+1)%sides;ix.push(a,b,a+sides,b,b+sides,a+sides);}
 geo.setIndex(ix);
 const mat=new T.MeshStandardMaterial({color:0x967549,roughness:.93,side:T.DoubleSide}),mesh=new T.Mesh(geo,mat);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
 const spine=Array.from({length:n+1},()=>new T.Vector3()),axis=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(),vertical=new T.Vector3(0,1,0);
 function update(a,b,ground){
   const anchors=[a,b].map(p=>({x:p.x+.15*Math.cos(p.yaw),y:p.y+.94,z:p.z-.15*Math.sin(p.yaw)}));
   for(let i=0;i<=n;i++){
     const t=i/n,left=anchors[0],right=anchors[1],x=left.x+(right.x-left.x)*t,z=left.z+(right.z-left.z)*t;
     const y=Math.max(ground(x,z)+.13,left.y+(right.y-left.y)*t-.58*4*t*(1-t));
     spine[i].set(x,y,z);
   }
   for(let i=0;i<=n;i++){
     axis.subVectors(spine[Math.min(n,i+1)],spine[Math.max(0,i-1)]).normalize();side.crossVectors(axis,vertical).normalize();up.crossVectors(side,axis).normalize();
     for(let k=0;k<sides;k++){
       const c=Math.cos(k*2*Math.PI/sides),s=Math.sin(k*2*Math.PI/sides);
       const j=(i*sides+k)*3,nx=side.x*c+up.x*s,ny=side.y*c+up.y*s,nz=side.z*c+up.z*s;
       points[j]=spine[i].x+.0055*nx;points[j+1]=spine[i].y+.0055*ny;points[j+2]=spine[i].z+.0055*nz;
       normals[j]=nx;normals[j+1]=ny;normals[j+2]=nz;
     }
   }
   geo.attributes.position.needsUpdate=geo.attributes.normal.needsUpdate=true;geo.computeBoundingSphere();
 }
 return {update,dispose(){parent.remove(mesh);mat.dispose();geo.dispose();}};
}

function sharedTrack(route,sample,obstructed,endLimit,firstBay=100){
 let bay=null,lookedForBay=false;
 function offset(st,off){
  const p=route.at(st),a=route.at(st-1.2),b=route.at(st+1.2),yaw=Math.atan2(b.x-a.x,b.z-a.z);
  const x=p.x+off*Math.cos(yaw),z=p.z-off*Math.sin(yaw);return {x,z,y:sample(x,z),yaw,stationM:st};
 }
 // Choose a real, stable resting shoulder for both people and the chord of their rope. Do this only as the party approaches it.
 function restingBay(){
  if(lookedForBay)return bay;
  lookedForBay=true;
  for(let end=endLimit;end>firstBay;end-=7.5)for(const off of [4.7,-4.7]){
   const a=offset(end,off),b=offset(end-ropeGap,off);let ok=true;
   for(let t=0;t<=1&&ok;t+=.125){const st=end-t*ropeGap,q=offset(st,off),x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
    if(!Number.isFinite(q.y)||Math.abs(q.y-offset(st+.7,off).y)>.32||obstructed(q.x,q.z))ok=false;
    for(let j=-10;ok&&j<=10;j+=2){const c=route.at(st+j);if(Math.hypot(c.x-x,c.z-z)<2.45)ok=false;}
   }
   if(ok)return bay={end,off};
  }
  return null;
 }
 function at(st){
  const p=route.at(st),off=.99+.12*Math.sin(st*.049),q=offset(st,off),use=Number.isFinite(q.y)&&Math.abs(q.y-sample(p.x,p.z))<=.62&&!obstructed(q.x,q.z)?off:0;
  if(bay&&st>bay.end-65){const u=Math.max(0,Math.min(1,(st-(bay.end-65))/44));return offset(st,use+(bay.off-use)*u*u*(3-2*u));}
  return use===off?q:offset(st,0);
 }
 return {at,limit(st){if(st>endLimit-250&&!bay)restingBay();return Math.min(st,bay?.end??endLimit);}};
}

function groundDistance(a,b){return Math.hypot(a.x-b.x,a.z-b.z);}

// While the player is still on the lower glacier, this pair is waiting outside
// C2. Once they leave, their position is a function of expedition time. Looking
// away, resting, returning down-valley and reloading do not reset their walk.
function valleyExpedition(route,sample,obstructed){
 const camp=route.stations?.find(s=>s.id==='c2'),foot=route.stations?.find(s=>s.id==='face-foot');
 if(!camp||!foot)return null;
 const start=camp.stationM+22,end=foot.stationM-9;
 const track=sharedTrack(route,sample,obstructed,end,end-145);
 return {track,start,contains(p){
   return p[0]>=Math.min(camp.x,foot.x)-420&&p[0]<=Math.max(camp.x,foot.x)+420&&
     p[2]>=Math.min(camp.z,foot.z)-420&&p[2]<=Math.max(camp.z,foot.z)+420;
 },elapsed(s,now,p){
   if(!Number.isFinite(s.cwmPartyDepartureSeconds)){
     const location=route.nearest(p[0],p[2]);
     if(location.stationM<camp.stationM-6||location.acrossM>85)return 0;
     // Older saves or an explicit test stop can already be farther up the valley.
     const reached=s.leg==='back'?Math.max(s.highestStationM,location.stationM):location.stationM;
     const inferredM=Math.max(0,Math.min(end-start,reached-camp.stationM));
     s.cwmPartyDepartureSeconds=now-inferredM/valleyPaceMps;
   }
   return Math.max(0,now-s.cwmPartyDepartureSeconds);
 }};
}

function riggedPerson(T,gltf,textures,parent,suitHex,tag){
 const material=createClimberNpcMaterial(T,textures,{suitHex,cacheTag:tag});
 const handle=createRiggedNpcInstance(T,gltf,{targetHeight:1.78,material,pose:'walk'});
 parent.add(handle.root);
 let place=null,clearance=[0.008,0.008];
 function update(p,cycle,ground){
   place=p;
   const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
   // Ground smoothly across stance width so boots never float or sink on moraine ridges
   const gL=ground(p.x-c*0.14,p.z+s*0.14),gR=ground(p.x+c*0.14,p.z-s*0.14);
   const baseY=Number.isFinite(gL)&&Number.isFinite(gR)?Math.min(p.y,(gL+gR)*0.5+0.02):p.y;
   handle.root.position.set(p.x,baseY,p.z);
   handle.root.rotation.y=p.yaw;
   handle.setWalkPhase(cycle);
   clearance=[
     Number.isFinite(gL)?Math.max(0,baseY-gL):0.008,
     Number.isFinite(gR)?Math.max(0,baseY-gR):0.008,
   ];
 }
 return {mesh:handle.root,update,report:()=>({position:place,bootGapsM:[...clearance]}),dispose(){handle.dispose();material.dispose();}};
}

export function withApproachParty(dressing,{T,scene,route,sample,signal,session,camp,campGround,GLTFLoader=null}){
 const parent=new T.Group();parent.name='离开大本营的两人绳队';scene.add(parent);parent.visible=false;
 const carrierTrack=campCarrierTrack(T,camp,sample);
 const campGroup=new T.Group();
 if(carrierTrack){campGroup.name='大本营 · 搬运者';campGroup.visible=false;scene.add(campGroup);}
 let carrier=null;
 const obstructed=(x,z)=>dressing.solidAt(x,z),ctrl=new AbortController();
 const lower=sharedTrack(route,sample,obstructed,(route.supports?.find(q=>q.id==='handline-1')?.startM??660)-22);
 const valley=valleyExpedition(route,sample,obstructed);
 const abort=()=>ctrl.abort();signal?.addEventListener('abort',abort,{once:true});
 let asset=null,people=[],line=null,loading=false,destroyed=false,issue=null,retryAfter=0;
 let lastPhysicalTick=-100;let current=null,lastClock=NaN,places=[],lastPhase=0,priorView=-1,sector=null;
 async function load(){
   if(asset||loading||destroyed||ctrl.signal.aborted||performance.now()<retryAfter)return;
   loading=true;
   try{
     // Prefer photorealistic rigged PBR mountaineer GLB (shared cache with living mountain & wall party)
     try{
       const [gltf,textures]=await Promise.all([loadNpcAsset('climber-rigged',GLTFLoader),loadClimberPbrTextures(T)]);
       if(destroyed||ctrl.signal.aborted)return;
       asset={kind:'rigged-glb',stride:RIGGED_STRIDE_M,geometry:null};
       people=[
         riggedPerson(T,gltf,textures,parent,0x2b6eb8,'approach-lead'),
         riggedPerson(T,gltf,textures,parent,0x288d7c,'approach-second'),
       ];
       line=tether(T,parent);
       if(carrierTrack)carrier=riggedPerson(T,gltf,textures,campGroup,0xe2a024,'approach-carrier');
       issue=null;
       return;
     }catch(glbErr){
       if(destroyed||ctrl.signal.aborted)return;
       // Fallback cleanly to packed legacy morph mesh if GLB fails
       const res=await fetch(MODEL,{signal:ctrl.signal,cache:'force-cache'});if(!res.ok)throw glbErr;
       const bytes=await res.arrayBuffer();if(destroyed||ctrl.signal.aborted)return;
       asset=unpack(T,bytes);people=[person(T,asset,parent,[.06,.17,.46]),person(T,asset,parent,[.22,.44,.56])];line=tether(T,parent);if(carrierTrack)carrier=person(T,asset,campGroup,[.18,.46,.34]);issue=null;
     }
   }catch(e){if(!ctrl.signal.aborted){issue=String(e.message||e);retryAfter=performance.now()+6000;}}
   finally{loading=false;}
 }
 function blocks(x,z){
   if(!asset||places.length!==2)return false;
   if(places.some(p=>Math.hypot(x-p.x,z-p.z)<.48))return true;
   const [a,b]=places,nx=b.x-a.x,nz=b.z-a.z,len=nx*nx+nz*nz;
   if(!len)return false;
   const t=((x-a.x)*nx+(z-a.z)*nz)/len;if(t<=0||t>=1)return false;
   const sideA=.15*Math.cos(a.yaw),sideB=.15*Math.cos(b.yaw),az=-.15*Math.sin(a.yaw),bz=-.15*Math.sin(b.yaw);
   return Math.hypot(x-a.x-nx*t-(sideA+(sideB-sideA)*t),z-a.z-nz*t-(az+(bz-az)*t))<.24;
 }
 function showCarrier(p,now,camera,s){
   if(!carrierTrack||!camera)return;
   const eye=camera.position;
   const visible=s.stageId==='camp'&&Math.hypot(p[0]-camp.entry.x,p[2]-camp.entry.z)<72&&
     Math.hypot(eye.x-p[0],eye.y-p[1],eye.z-p[2])<45;
   campGroup.visible=visible&&!!carrier;
   if(!visible)return;
   if(!carrier){load();return;}
   const metres=now*.78+.8;
   const spot=carrierTrack.at(metres);
   spot.y=campGround(spot.x,spot.z);
   if(!Number.isFinite(spot.y)){campGroup.visible=false;return;}
   carrier.update(spot,metres/asset.stride+.24,campGround);
 }
 function update(p,now,camera){
   const s=session(),inValley=valley?.contains(p)??false,nextSector=inValley?'cwm':'base';
   showCarrier(p,now,camera,s);
   if(current!==s||sector!==nextSector||!Number.isFinite(lastClock)||now<lastClock){
     current=s;sector=nextSector;lastClock=now;places=[];priorView=-1;parent.visible=false;
     parent.name=inValley?'西冰斗 · 从二号营去壁脚的两人绳队':'离开大本营的两人绳队';
   }
   const track=inValley?valley.track:lower,speed=inValley?valleyPaceMps:pace,start=inValley?valley.start:firstLeader;
   const elapsed=inValley?valley.elapsed(s,now,p):now;
   const waitKey=inValley?'cwmPartyWaitSeconds':'approachPartyWaitSeconds';
   let delay=Number.isFinite(s[waitKey])?Math.max(0,Math.min(s[waitKey],elapsed)):0;
   const dt=Math.max(0,now-lastClock);lastClock=now;
   let lead=track.limit(start+(elapsed-delay)*speed),back=lead-ropeGap;
   const marker=route.at(back);
   const distance=Math.hypot(marker.x-p[0],marker.z-p[2]);
   if(distance>460){parent.visible=false;places=[];return;}
   if(!asset){load();return;}
   // If a player is standing in the crew's lane, the pair waits together.
   // Store only time actually yielded; an old save with no field starts at its own clock.
   let next=[track.at(lead),track.at(back)];
   // A newly visible or restored group never materialises inside a stationary player.
   if(!places.length&&next.some(q=>Math.hypot(p[0]-q.x,p[2]-q.z)<.65)){
     const yieldSeconds=Math.min(2.8,Math.max(0,elapsed-delay));
     delay+=yieldSeconds;s[waitKey]=delay;
     lead=track.limit(start+(elapsed-delay)*speed);back=lead-ropeGap;next=[track.at(lead),track.at(back)];
   }
   if(dt>0&&dt<5&&places.length===2&&next.some((q,i)=>Math.hypot(p[0]-q.x,p[2]-q.z)<.75&&Math.hypot(p[0]-q.x,p[2]-q.z)<Math.hypot(p[0]-places[i].x,p[2]-places[i].z))){
     delay+=dt;s[waitKey]=delay;lead=track.limit(start+(elapsed-delay)*speed);back=lead-ropeGap;
     next=[track.at(lead),track.at(back)];
   }
   places=next;
   if(!camera)return;
   const eye=camera.position;parent.visible=Math.hypot(eye.x-marker.x,eye.z-marker.z,eye.y-next[1].y)<480;
   if(!parent.visible)return;
   const phase=(lead-start)/asset.stride;
   const minPhaseStep=asset.kind==='rigged-glb'?.003:.017;
   // The cyclic foot motion is tied to distance. Rest and pause do not march in place.
   if(priorView<0||Math.abs(phase-lastPhase)>minPhaseStep||now<priorView){
     people[0].update(next[0],phase+.09,sample);people[1].update(next[1],phase+.63,sample);line.update(next[1],next[0],sample);
     lastPhase=phase;priorView=now;
   }
 }
 return {...dressing,syncBodies(p,sec){
    // Collision shares the journey clock even on dropped frames or a paused/restarted renderer.
    if(destroyed||!asset)return;const span=places.length?.072:.65;
    if(sec<lastPhysicalTick||sec-lastPhysicalTick>=span){lastPhysicalTick=sec;update(p,sec,null);}
   },solidAt(x,z){return dressing.solidAt(x,z)||blocks(x,z);},
   update(p,seconds,camera,tile,wind){if(destroyed)return;dressing.update(p,seconds,camera,tile,wind);update(p,seconds,camera);},
   stats(){return {...dressing.stats(),campCarrier:{plannedM:carrierTrack?.metres??null,visible:campGroup.visible,state:carrier?.report()},departureParty:{sector,ready:!!asset,visible:parent.visible,people:places.length?people.map(v=>v.report()):[],gapM:places.length===2?groundDistance(places[0],places[1]):null,issue}};},
   dispose(){if(destroyed)return;destroyed=true;ctrl.abort();signal?.removeEventListener('abort',abort);line?.dispose();
     for(const a of people)a.dispose();carrier?.dispose();campGroup.removeFromParent();asset?.geometry?.dispose?.();asset=null;people=[];places=[];parent.visible=false;parent.clear();scene.remove(parent);dressing.dispose();}};
}
