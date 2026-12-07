import {drawMoraine} from './traverse-moraine.mjs?build=everest-ascent-116';

/** Expedition facilities in the survey's metre frame. All fixtures use the actual track and supporting ground. */
export {loadTrailGroundObservations,createTrailSurface} from './traverse-trail-surface.mjs?build=everest-ascent-116';
export {installTraverseSurface} from './traverse-material.mjs?build=khumbu-field-30';
import {sharedTrailAtlas,releaseTraverseMaterials} from './traverse-material.mjs?build=khumbu-field-30';
import {rigWorkingTube} from './traverse-working-rope.mjs?build=khumbu-field-30';
import {createWallParty,tubeShape} from './cwm-near/cwm-wall-party.mjs?build=everest-ascent-116';
import {bridgePostSideM,bridgePostBeforeDeckM} from './traverse-clip-points.mjs';
import {makeLadderLashings} from './traverse-ladder-lashing.mjs';
import {crosswindAtWalker} from './traverse-crosswind.mjs';
import {makeTraverseSpindrift} from './traverse-spindrift.mjs';

const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const seeded=seed=>{let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};};
function drawOwner(T,parent,name,center,range){
 const group=new T.Group();group.name=name;parent.add(group);
 return {group,center,range,update(pos){group.visible=Math.hypot(pos[0]-center.x,pos[2]-center.z)<range;}};
}
/** Each local group draws in a few batches. Retain actual widths and placement, also after the traveller turns back. */
class PrimitiveBatches{
 constructor(T,group){this.T=T;this.group=group;this.batches=new Map();this.geos=new Map();this.materials=new Map();}
 material(key,color,roughness=.9,metalness=0){
   if(!this.materials.has(key))this.materials.set(key,new this.T.MeshStandardMaterial({color,roughness,metalness,side:this.T.DoubleSide}));
   return this.materials.get(key);
 }
 obj(type,key,mat,position,scale,quat){
   const T=this.T;
   if(!this.geos.has(type)){
     let g;
     if(type==='rod')g=new T.CylinderGeometry(1,1,1,7);
     else if(type==='rock')g=new T.IcosahedronGeometry(1,0);
     else if(type==='soft')g=new T.SphereGeometry(1,10,7);
     else g=new T.BoxGeometry(1,1,1);
     this.geos.set(type,g);
   }
   const id=type+'-'+key;
   if(!this.batches.has(id))this.batches.set(id,{mesh:this.geos.get(type),mat,items:[]});
   const p=new T.Vector3(...position),v=new T.Vector3(...scale),q=quat||new T.Quaternion();
   this.batches.get(id).items.push(new T.Matrix4().compose(p,q,v));
 }
 rod(a,b,r,mat,key){
   const T=this.T,v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=v.length();
   if(len<.0001)return;
   const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.multiplyScalar(1/len));
   this.obj('rod',key,mat,a.map((value,k)=>(value+b[k])*.5),[r,len,r],q);
 }
 looseLine(a,b,r,mat,key,sag,segments=8){
   let from=a;
   for(let i=1;i<=segments;i++){
     const f=i/segments,p=a.map((value,k)=>value+(b[k]-value)*f);p[1]-=4*f*(1-f)*sag;
     this.rod(from,p,r,mat,key);from=p;
   }
 }
 seal(){
   for(const {mesh,mat,items} of this.batches.values()){
     if(!items.length)continue;
     const im=new this.T.InstancedMesh(mesh,mat,items.length);
     items.forEach((m,i)=>im.setMatrixAt(i,m));im.castShadow=im.receiveShadow=true;im.computeBoundingSphere();this.group.add(im);
   }
 }
}
function bridgeDressing(T,root,surface,sampleGround){
 const bridge=surface.bridge,at=bridge.world.bind(bridge);
 const owner=drawOwner(T,root,'昆布冰瀑 · 拼接铝梯与保险手绳',{x:bridge.centerX,z:bridge.centerZ},730),bucket=new PrimitiveBatches(T,owner.group);
 const aluminium=bucket.material('weathered aluminium',0xb0b5b1,.59,.50),contact=bucket.material('tread',0x9eaaa8,.53,.38);
 const hardware=bucket.material('oxide',0x7a8181,.72,.30),cord=bucket.material('static sheath',0x77705a,.94),sling=bucket.material('bearing lashing',0xc5c3a3,.95);
 const deckY=z=>bridge.y0+(bridge.y1-bridge.y0)*((z+bridge.half)/bridge.length);
 const point=(x,z,level)=>{const q=at(x,z);return [q.x,bridge.height(z)+level,q.z];};
 const deckPoint=(x,z,level)=>{const q=at(x,z);return [q.x,deckY(z)+level,q.z];};
 // 0.28 m D-tread pitch and 0.60 m bearing from PR7's aluminium ladder. Extend visual rails +0.55 m onto each snow lip!
 const alongVector=new T.Vector3(bridge.tx,(bridge.y1-bridge.y0)/bridge.length,bridge.tz).normalize();
 const sideVector=new T.Vector3(bridge.rx,0,bridge.rz),upVector=alongVector.clone().cross(sideVector).normalize();
 const frame=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(sideVector,upVector,alongVector));
 const joints=makeLadderLashings(T,{railX:.338,railY:-.052,railWidth:.056,railHeight:.107,
   joints:[-bridge.half/3,bridge.half/3].map(z=>z*Math.hypot(bridge.length,bridge.y1-bridge.y0)/bridge.length)});
 joints.position.set(...point(0,0,0));joints.quaternion.copy(frame);owner.group.add(joints);
 const n=Math.round(bridge.length/.28),pitch=bridge.length/n;
 for(let i=0;i<n;i++){
    const z=(i+.5)*pitch-bridge.half;
    bucket.obj('box','rung',contact,point(0,z,-.024),[.618,.048,.060],frame);
 }
 // Extra solid-snow landing bearing rungs so both ladder ends sit deeply anchored on flat snow lips
 const landingExt=.55,visSpan=bridge.length+landingExt*2;
 const visSlopeLen=Math.hypot(bridge.length,bridge.y1-bridge.y0)*(visSpan/bridge.length);
 for(const extraZ of [-bridge.half-.16,-bridge.half-.44,bridge.half+.16,bridge.half+.44]){
   bucket.obj('box','rung',contact,deckPoint(0,extraZ,-.024),[.618,.048,.060],frame);
 }
 for(const side of [-1,1]){
   const x=side*.326;
   bucket.obj('box','aluminium',aluminium,deckPoint(x,0,-.052),[.032,.107,visSlopeLen],frame);
   for(const z of [-bridge.half/3,bridge.half/3]){
     bucket.obj('box','sleeve',hardware,point(x+side*.024,z,-.057),[.024,.103,.42],frame);
   }
   // Pull rear ice screws inward slightly onto solid crest snow & sink all stakes 30 cm deep into snow
   const a=at(side*.72,-bridge.half-2.95),b=at(side*.72,bridge.half+3.45);
   const postA=at(side*bridgePostSideM,-bridge.half-bridgePostBeforeDeckM),postB=at(side*.52,bridge.half+1.15);
   const gPostA=sampleGround(postA.x,postA.z),gPostB=sampleGround(postB.x,postB.z);
   const shoreA=[postA.x,Math.max(bridge.y0,gPostA)+.98,postA.z];
   const shoreB=[postB.x,Math.max(bridge.y1,gPostB)+.96,postB.z];
   const anchorA=[a.x,sampleGround(a.x,a.z)+.08,a.z],anchorB=[b.x,sampleGround(b.x,b.z)+.08,b.z];
   bucket.rod(anchorA,[a.x+.045,anchorA[1]-.34,a.z+.06],.016,hardware,'ice screws');
   bucket.rod(anchorB,[b.x-.06,anchorB[1]-.34,b.z-.045],.016,hardware,'ice screws');
   bucket.rod(shoreA,[shoreA[0],gPostA-.30,shoreA[2]],.014,hardware,'tension stakes');
   bucket.rod(shoreB,[shoreB[0],gPostB-.30,shoreB[2]],.014,hardware,'tension stakes');
   bucket.looseLine(anchorA,shoreA,.009,cord,'handline',.10);
   bucket.looseLine(shoreA,shoreB,.009,cord,'handline',.13,14);
   bucket.looseLine(shoreB,anchorB,.009,cord,'handline',.11);
   bucket.looseLine(deckPoint(side*.31,-bridge.half-.30,-.025),anchorA,.011,sling,'lashing',.08,8);
   bucket.looseLine(deckPoint(side*.31,bridge.half+.30,-.025),anchorB,.011,sling,'lashing',.08,8);
 }
 bucket.seal();return owner;
}
function smallRocks(T,group,bucket,frame,sampleGround,camp,seed){
 const rng=seeded(seed),rock=bucket.material('weathered moraine',camp==='base'?0x69645b:0x4d4c48,.98);
 const count=camp==='base'?275:145;
 for(let i=0;i<count;i++){
   const a=rng()*Math.PI*2,r=3+33*Math.sqrt(rng());
   const x=frame.x+r*Math.cos(a),z=frame.z+r*Math.sin(a),y=sampleGround(x,z);
   if(!Number.isFinite(y))continue;
   const v=.025+.12*(rng()**2.7);
   const q=new T.Quaternion().setFromEuler(new T.Euler(.15*(rng()-.5),rng()*Math.PI,(rng()-.5)*.4));
   bucket.obj('rock','stone',rock,[x,y+.001,z],[v*(1.2+rng()),v*(.23+.29*rng()),v*(.65+rng())],q);
 }
}
function makeTentShadowTexture(T){
 const c=document.createElement('canvas');c.width=64;c.height=64;
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,4,32,32,31);
 g.addColorStop(0,'rgba(12,22,38,0.58)');
 g.addColorStop(.52,'rgba(14,25,44,0.44)');
 g.addColorStop(.76,'rgba(16,28,48,0.22)');
 g.addColorStop(1,'rgba(16,28,48,0)');
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
 return tex;
}
function fieldTents(T,root,ground,sample,site,index,solids,surface,sharedNight){
 const cwm=site.id==='c2';
 const isGlowCamp=site.id==='c2'||site.id==='south-col';
 const target=ground.at(site.stationM),rng=seeded((index+1)*1739),owner=drawOwner(T,root,site.label+' · 营地区',target,cwm?2900:1500);
 const meshGroup=cwm?new T.Group():owner.group,bucket=new PrimitiveBatches(T,meshGroup),panels=new Map(),metal=bucket.material('pegs',0x7e7972,.76,.19),guy=bucket.material('camp cord',0xb8a16a,.96);
 const farPositions=[],farColors=[],farIndices=[];
 const aoPositions=[],aoUvs=[],aoIndices=[];
 if(cwm)owner.group.add(meshGroup);
 const side=[Math.cos(target.yaw),-Math.sin(target.yaw)],forward=[Math.sin(target.yaw),Math.cos(target.yaw)];
 const options={
   base:[[-3.8,12.8],[5.7,22],[-6,29],[12,12],[-5,-14],[9,-10],[-18,32],[17,25],[-13,-25]],
   c1:[[-4,13],[5,22],[-8,-10]],
   c2:[[-5,-4],[-12,-1],[-9,7]],
   c3:[[-4.2,13],[6,18],[-8,29],[12,-17]],
   'south-col':[[-4.1,11.7,-2.9592],[5.8,19.7,-2.9592],[-3.8,12.5],[5.4,18.5],[-7.5,22],[10.5,29],[-5.4,-13],[9,-20],[-11,-28]]
 };
 const track=[];for(let off=-55;off<=55;off+=1.4)track.push(ground.at(Math.max(0,Math.min(ground.lengthM,site.stationM+off))));
 const clearance=(x,z)=>Math.sqrt(track.reduce((m,p)=>Math.min(m,(p.x-x)**2+(p.z-z)**2),Infinity));
 const bodies=options[site.id]||[];
 const mats=[
   bucket.material('burnt orange fly',0xbc592c,.89),bucket.material('amber fly',0xcf8a38,.94),bucket.material('weathered red',0x914c36,.93),
   bucket.material('door',0x555651,.95),bucket.material('seams',0xa49c84,.89)
 ];
 function pushQuad(mat,a,b,c,d){
   if(!panels.has(mat))panels.set(mat,{pts:[],idx:[]});
   const geo=panels.get(mat),k=geo.pts.length/3;geo.pts.push(...a,...b,...c,...d);geo.idx.push(k,k+1,k+2,k,k+2,k+3);
 }
 for(let tid=0;tid<bodies.length;tid++){
   const [offs,along,angle]=bodies[tid],sign=Math.sign(offs),bearing=angle??target.yaw;
   const tx=Math.sin(bearing),tz=Math.cos(bearing);
   let best=null;
   // Pick a supporting ledge beside the track. Enforce >= 5.8 m center-to-center spacing so tents & vestibules never overlap!
   const aSearch=site.id==='c3'?[-1,0,1.5,3.5,5.5,9.5,14.5,20,27]:site.id==='south-col'?[-2.5,-1.2,0,1.2,2.5,4.2,6.0]:[-1,-.4,0,.8,1.6,3.5];
   const sSearch=site.id==='c3'?[-9,-5,-2,0,2,4,8,13,20]:site.id==='south-col'?[-5,-2.5,0,2.5,5,8]:[-2,0,2.5,5];
   for(const da of aSearch)for(const dl of sSearch){
     const off=offs+sign*da,x=target.x+off*tz+(along+dl)*tx,z=target.z-off*tx+(along+dl)*tz;
     if(Math.abs(off)<2.55||clearance(x,z)<2.25)continue;
     const vals=[sample(x-1,z-.8),sample(x+1,z-.8),sample(x+1,z+.8),sample(x-1,z+.8)];
     const maxY=Math.max(...vals),relief=maxY-Math.min(...vals);if(!Number.isFinite(relief))continue;
     const weight=relief+.018*(Math.abs(da)+Math.abs(dl));
     if((!best||weight<best.weight)&&!solids.some(q=>Math.hypot(q.x-x,q.z-z)<5.8))best={x,z,weight,relief,maxY};
   }
   if(!best||best.relief>(site.id==='c3'?.95:site.id==='south-col'?.42:.88))continue;
   const rotation=bearing+.1+(rng()-.5)*1.18,c=Math.cos(rotation),s=Math.sin(rotation);
   const ww=1.10+(.24*rng()),ll=1.36+.25*rng(),hh=(site.id==='south-col'?1.24:1.21)+rng()*.12;
   const x0=best.x,z0=best.z,y0=site.id==='south-col'?Math.max(sample(x0,z0),(best.maxY??sample(x0,z0)))+.10:sample(x0,z0),sectors=20,levels=8,mat=mats[(tid+index)%3];
   function section(theta,v){
     const ca=Math.cos(theta),sa=Math.sin(theta),u=Math.PI*.5*v,radius=Math.cos(u);
     const ripple=1-.045*Math.sin(Math.PI*v)*Math.sin(theta*4+.24)**2;
     // Sink tent storm-valence skirt -0.22 m into snow at v=0 with gentle outward snow-flap flare so tents never float on terrain facets!
     const skirtW=(1-v)*(1-v),flare=1+.048*skirtW;
     const xloc=ww*ca*radius*ripple*flare,zloc=ll*sa*radius*ripple*flare;
     const x=x0+xloc*c+zloc*s,z=z0-xloc*s+zloc*c;
     const gx=x0+ww*ca*c+ll*sa*s,gz=z0-ww*ca*s+ll*sa*c;
     const base=sample(gx,gz)-.22*skirtW;return [x,base*(1-v)+(y0+hh)*v+(Math.sin(u)-v)*hh,z];
   }
   if(cwm){
     // All three fly sheets retain their actual metre footprint and colour.
     // At a kilometre, pegs and vestibule seams are smaller than one pixel.
     const first=farPositions.length/3;
     for(const v of [0,.50,.99])for(let k=0;k<8;k++){
       farPositions.push(...section(k*Math.PI/4,v));farColors.push(mat.color.r,mat.color.g,mat.color.b);
     }
     for(let j=0;j<2;j++)for(let k=0;k<8;k++){
       const a=first+8*j+k,b=first+8*j+(k+1)%8;farIndices.push(a,a+8,b,b,a+8,b+8);
     }
   }
   // Terrain-conforming soft dark alpine AO contact-shadow skirt ring anchoring each tent solidly into the snow
   const aoBase=aoPositions.length/3,aoSegs=16,aoRings=[.48,.76,1.0];
   const aoRx=ww*1.48,aoRz=(ll+.36)*1.44,aoShiftZ=-.22;
   const cxAo=x0+aoShiftZ*s,czAo=z0+aoShiftZ*c,cyAo=sample(cxAo,czAo);
   aoPositions.push(cxAo,(Number.isFinite(cyAo)?cyAo:y0)+.028,czAo);
   aoUvs.push(.5,.5);
   for(let ri=0;ri<aoRings.length;ri++){
     const rf=aoRings[ri];
     for(let k=0;k<aoSegs;k++){
       const a=2*Math.PI*k/aoSegs,lx=Math.cos(a)*aoRx*rf,lz=aoShiftZ+Math.sin(a)*aoRz*rf;
       const wx=x0+lx*c+lz*s,wz=z0-lx*s+lz*c,wy=sample(wx,wz);
       aoPositions.push(wx,(Number.isFinite(wy)?wy:y0)+.028,wz);
       aoUvs.push(.5+.5*rf*Math.cos(a),.5+.5*rf*Math.sin(a));
     }
   }
   for(let k=0;k<aoSegs;k++){
     const kn=(k+1)%aoSegs;
     aoIndices.push(aoBase,aoBase+1+kn,aoBase+1+k);
     for(let ri=0;ri<aoRings.length-1;ri++){
       const r0=aoBase+1+ri*aoSegs,r1=r0+aoSegs;
       aoIndices.push(r0+k,r0+kn,r1+k,r0+kn,r1+kn,r1+k);
     }
   }
   const doorCentre=1.5*Math.PI,halfAperture=Math.PI*.2;
   function doorAngle(theta,v){
     const span=halfAperture*(v<=.5?Math.sqrt(Math.max(.01,1-(v/.5)**2)):Math.min(1,.10+.90*(v-.5)/.18));
     if(theta<doorCentre-halfAperture)return theta*(doorCentre-span)/(doorCentre-halfAperture);
     if(theta>doorCentre+halfAperture)return doorCentre+span+(theta-doorCentre-halfAperture)*(2*Math.PI-doorCentre-span)/(2*Math.PI-doorCentre-halfAperture);
     return doorCentre+(theta-doorCentre)*span/halfAperture;
   }
   function doorSkin(theta,v,inside){
     const p=section(doorAngle(theta,v),v);if(!inside)return p;
     const tuck=.067+.012*Math.cos(theta*2);return [p[0]+(x0-p[0])*tuck,p[1]-.014,p[2]+(z0-p[2])*tuck];
   }
   for(let k=0;k<sectors;k++)for(let j=0;j<levels;j++){
     const t1=2*Math.PI*k/sectors,t2=2*Math.PI*(k+1)/sectors,v1=j/levels,v2=(j+1)/levels;
     // An arched liner under two separately tensioned panels, following the optical zipper line.
     const inside=v1<.5&&Math.abs((t1+t2)/2-doorCentre)<halfAperture;
     pushQuad(inside?mats[3]:mat,doorSkin(t1,v1,inside),doorSkin(t2,v1,inside),doorSkin(t2,v2,inside),doorSkin(t1,v2,inside));
   }
   // Rear-facing vestibule opens toward the approaching climber. Bury pegged fly wings -0.22 m into snow!
   const front=Math.PI*1.5,fe=section(front,.52),top=section(front,.65),left=section(front-.53,.2),right=section(front+.53,.2);
   const lbase=section(front-.65,.0),rbase=section(front+.72,.0);
   const outer=(h,off,extend)=>{const x=x0+off*c-extend*s,z=z0-off*s-extend*c;return[x,sample(x,z)+h,z];};
   const lip=outer(.56,0,ll+.34),hemL=outer(-.22,-ww*.53,ll+.58),hemR=outer(-.22,ww*.52,ll+.64);
   pushQuad(mat,left,fe,lip,hemL);pushQuad(mat,lbase,left,hemL,hemL);
   pushQuad(mat,fe,right,hemR,lip);pushQuad(mat,right,rbase,hemR,hemR);
   bucket.rod(lip,fe,.010,mats[4],'vestibule seam');
   bucket.rod(lip,hemL,.007,mats[4],'vestibule seam');
   bucket.rod(lip,hemR,.007,mats[4],'vestibule seam');
   const insideL=section(front-.41,.0),insideR=section(front+.36,.0);
   pushQuad(mats[3],insideL,section(front,.57),insideR,insideR);
   for(const angle of [.57,2.57,3.71,5.71]){
     const attachment=section(angle,.41);const base=section(angle,0),ax=x0+(base[0]-x0)*1.55,az=z0+(base[2]-z0)*1.55;
     const peg=[ax,sample(ax,az)+.045,az];bucket.looseLine(attachment,peg,.004,guy,'guyline',.025,3);
     bucket.rod(peg,[ax+.04,peg[1]-.22,az+.025],.009,metal,'peg');
     let a=section(angle,0);for(let j=1;j<=6;j++){const b=section(angle,j/6);bucket.rod(a,b,.008,mats[4],'pole seam');a=b;}
   }
   solids.push({site:site.id,x:x0,z:z0,rotation,halfWidth:ww,halfLength:ll,apexY:y0+hh});
 }
 if(aoIndices.length){
   const aoGeo=new T.BufferGeometry();
   aoGeo.setAttribute('position',new T.Float32BufferAttribute(aoPositions,3));
   aoGeo.setAttribute('uv',new T.Float32BufferAttribute(aoUvs,2));
   aoGeo.setIndex(aoIndices);aoGeo.computeBoundingSphere();
   let aoMat;
   if(isGlowCamp&&sharedNight){
     aoMat=new T.ShaderMaterial({
       uniforms:{uNightGlow:sharedNight.uNightGlow,uTime:sharedNight.uTime},
       transparent:true,depthWrite:false,side:T.DoubleSide,
       polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
       vertexShader:`varying vec2 vUv;varying vec3 vWp;void main(){vUv=uv;vec4 wp=modelMatrix*vec4(position,1.);vWp=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`,
       fragmentShader:`
         uniform float uNightGlow,uTime;
         varying vec2 vUv;varying vec3 vWp;
         void main(){
           float r=length(vUv-vec2(0.5))*2.0;
           if(r>=1.0)discard;
           float aoAlpha=(1.0-smoothstep(0.14,1.0,r))*0.56;
           float glowMask=pow(1.0-smoothstep(0.0,1.0,r),1.65);
           float cell=floor(vWp.x*0.22)*2.3+floor(vWp.z*0.22)*3.7;
           float flick=0.88+0.08*sin(uTime*2.3+cell)+0.04*sin(uTime*6.1+cell*1.7);
           vec3 dayCol=vec3(0.047,0.086,0.149);
           vec3 warmSnow=vec3(1.18,0.56,0.16)*flick;
           vec3 col=mix(dayCol,warmSnow,uNightGlow);
           float a=mix(aoAlpha,glowMask*0.58*flick,uNightGlow);
           if(a<0.006)discard;
           gl_FragColor=vec4(col,a);
           #include <tonemapping_fragment>
           #include <colorspace_fragment>
         }`
     });
   }else{
     aoMat=new T.MeshBasicMaterial({
       map:makeTentShadowTexture(T),transparent:true,depthWrite:false,side:T.DoubleSide,
       polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3
     });
     aoMat.userData={ownMap:true};
   }
   const aoMesh=new T.Mesh(aoGeo,aoMat);
   aoMesh.name=site.label+' · 帐篷雪地接触阴影';aoMesh.renderOrder=2;
   meshGroup.add(aoMesh);
 }
 for(const [material,{pts,idx}] of panels){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
   const atlas=sharedTrailAtlas(T,surface);
   const glowFly=isGlowCamp&&sharedNight&&material!==mats[4];
   const glowGain=material===mats[3]?0.48:1.05;
   if(atlas||glowFly){
     material.customProgramCacheKey=()=>glowFly?(atlas?'expedition-woven-fly-glow-v2':'expedition-fly-glow-v2'):'expedition woven fly-v1';
     material.onBeforeCompile=sh=>{
       if(atlas){sh.uniforms.flyAtlas={value:atlas};sh.uniforms.flyAtlasHeight={value:surface.facies.height};}
       if(glowFly){sh.uniforms.uCampGlow=sharedNight.uNightGlow;sh.uniforms.uCampTime=sharedNight.uTime;}
       sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 flyPosition;').replace('#include <project_vertex>','#include <project_vertex>\nflyPosition=position;');
       sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 flyPosition;'+(atlas?'uniform sampler2D flyAtlas;uniform float flyAtlasHeight;':'')+(glowFly?'uniform float uCampGlow;uniform float uCampTime;':''));
       if(atlas){
         sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
           vec3 f=flyPosition;vec2 uv=fract((f.xz+vec2(.22,-.31)*f.y)/vec2(1.45,1.15));
           vec3 stored=texture2D(flyAtlas,vec2((432.6+214.8*uv.x)/864.,(470.6+214.8*uv.y)/flyAtlasHeight)).rgb;
           diffuseColor.rgb*=exp2((stored.r-.50)*0.44+(stored.b-.50)*.14);`);
       }
       if(glowFly){
         sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
           if(uCampGlow>0.01){
             float tentCell=floor(flyPosition.x*0.22)*1.9+floor(flyPosition.z*0.22)*3.1;
             float flick=0.90+0.065*sin(uCampTime*2.4+tentCell)+0.035*sin(uCampTime*6.3+tentCell*2.3);
             float coreGrad=clamp(0.42+diffuseColor.g*0.95,0.25,1.0);
             vec3 lanternWarm=mix(vec3(1.12,0.42,0.10),vec3(1.52,0.78,0.22),coreGrad);
             totalEmissiveRadiance+=lanternWarm*flick*uCampGlow*${(glowGain*0.66).toFixed(2)};
           }`);
       }
     };
   }
   const mesh=new T.Mesh(g,material);mesh.receiveShadow=mesh.castShadow=true;meshGroup.add(mesh);
 }
 if(cwm&&farIndices.length){
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(farPositions,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(farColors,3));geo.setIndex(farIndices);geo.computeVertexNormals();
   const farMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide,emissive:new T.Color(0xff8e28),emissiveIntensity:0});
   const shells=new T.Mesh(geo,farMat);
   shells.name='远望同一组二号营帐篷';owner.group.add(shells);
   const withinRange=owner.update;
   owner.update=position=>{
     withinRange(position);
     meshGroup.visible=Math.hypot(position[0]-target.x,position[2]-target.z)<300;
     shells.visible=!meshGroup.visible;
     if(shells.visible&&sharedNight)farMat.emissiveIntensity=sharedNight.uNightGlow.value*1.05;
   };
 }
 // These two moraine fields are already part of the walkable and visible ground.
 // A second cap disagrees with the walking triangulation and draws a pale, sliced rim.
 if(site.id==='base'||site.id==='south-col')smallRocks(T,meshGroup,bucket,target,sample,site.id,index+7);
 if(site.id==='south-col'){
   const before=owner.update,blocks=surface.moraine.bySite['south-col'].filter(stone=>stone.colScree);
   let visual=null;
   owner.update=position=>{
     before(position);
     const near=Math.hypot(position[0]-target.x,position[2]-target.z)<510;
     if(near&&!visual){
       visual=new T.Group();visual.name='南坳风蚀砾地';meshGroup.add(visual);
       drawMoraine(T,visual,blocks,sample);
     }
     if(visual)visual.visible=near;
   };
 }
 if(site.id==='south-col'&&solids.length){
   const frame=solids.at(-1),cyl=bucket.material('oxygen cylinders',0x535c55,.73,.26);
   for(let k=0;k<2;k++){const x=frame.x+frame.halfWidth+.48+.20*k,z=frame.z-.4,y=sample(x,z);
     bucket.rod([x,y+.05,z],[x-.05,y+.68,z+.085],.084,cyl,'oxygen body');
     bucket.rod([x-.05,y+.68,z+.085],[x-.056,y+.76,z+.093],.035,metal,'oxygen valve');}
 }
 bucket.seal();return owner;
}
function routeString(T,root,ground,sample,a,b,site,offset,handled=false){
 const center=ground.at((a+b)/2),owner=drawOwner(T,root,site,center,800);
 const r=new PrimitiveBatches(T,owner.group),line=r.material('rope sheath',0x82683c,.94),hardware=r.material('anchors',0x847e72,.73,.35);
 let old;
 const steps=Math.ceil((b-a)/1.4),points=[],stations=[],pins=[];
 for(let i=0;i<=steps;i++){
   const s=a+(b-a)*i/steps,p=ground.at(s);
   const dx=Math.cos(p.yaw)*offset,dz=-Math.sin(p.yaw)*offset,x=p.x+dx,z=p.z+dz,y=sample(x,z);
   const level=(i===0||i===steps||i%8===0)?.13:.06;
   const t=[x,y+level,z];if(handled){
     if(i===0||i===steps||i%8===0)pins.push(points.length);
     points.push(t);stations.push(s);
     if(i<steps){
       for(let k=1;k<6;k++){const ns=s+(b-a)/steps*k/6,p=ground.at(ns),nx=p.x+Math.cos(p.yaw)*offset,nz=p.z-Math.sin(p.yaw)*offset;points.push([nx,sample(nx,nz)+.06,nz]);stations.push(ns);}}
   }else if(old)r.rod(old,t,.009,line,'fixed rope');old=t;
   if(i===0||i===steps||i%8===0)r.rod([x+.05,y-.052,z+.07],[x,y+.152,z],.014,hardware,'running anchors');
 }
 if(handled){const g=tubeShape(T,points,.009,5),m=new T.Mesh(g,line);m.receiveShadow=true;owner.group.add(m);
   const work=rigWorkingTube(g.getAttribute('position'),null,points,stations,pins,5);owner.hold=(s,h)=>work.hold(s,h);}
 r.seal();return owner;
}
function wands(T,root,ground,sample,registeredSummit,sharedNight){
 const owner=drawOwner(T,root,'沿归档路线的红金登山路旗',ground.at(0),Infinity);
 const wood=new T.MeshStandardMaterial({color:0x6d6150,roughness:.92,metalness:0});
 const poleGeo=new T.CylinderGeometry(.015,.019,1,4,1,true);
 const flagPts=[],flagAxial=[],flagColors=[],indices=[],poleMatrices=[];
 const rawStations=[8,24,42,60,78];
 // Crisp entry/exit sightline markers right outside exposed fixed-line gates
 for(const g of ground.gates){
   if(g.kind==='ridge')rawStations.push(g.startM+4.8,g.endM-4.8);
   else rawStations.push(Math.max(4,g.startM-3.5),Math.min(ground.lengthM-30,g.endM+3.5));
 }
 // Authentic Everest expedition route wands spaced every 18-24m along the full south route
 let step=0;
 for(let s=96;s<ground.lengthM-32;s+=18+6*(.5+.5*Math.sin(step++*1.75))){
   if(ground.gates.some(g=>s>g.startM-3.5&&s<g.endM+3.5))continue;
   rawStations.push(s);
 }
 for(const q of ground.stations){
   const s=Math.round(q.stationM/10)*10+2;
   if(s>12&&s<ground.lengthM-25&&!ground.gates.some(g=>s>g.startM-3.5&&s<g.endM+3.5))rawStations.push(s);
 }
 rawStations.sort((a,b)=>a-b);
 const stations=[];
 for(const s of rawStations){
   if(!stations.length||s-stations[stations.length-1]>=11)stations.push(s);
 }
 const colored=new T.Color(),upAxis=new T.Vector3(0,1,0),dirV=new T.Vector3(),posV=new T.Vector3(),sclV=new T.Vector3(),qRot=new T.Quaternion();
 let wandIdx=0;
 for(const s of stations){
   if(registeredSummit&&s>ground.lengthM-90)continue;
   const p=ground.at(s),side=(wandIdx%2===0?1:-1);
   const away=(1.72+.28*Math.sin(s*.65))*side;
   const x=p.x+Math.cos(p.yaw)*away,z=p.z-Math.sin(p.yaw)*away,y=sample(x,z),h=p.y>8150?1.18:1.44;
   if(!Number.isFinite(y))continue;
   const leanX=.032*side,leanZ=-.018;
   const bx=x,by=y-.08,bz=z,tx=x+leanX,ty=y+h,tz=z+leanZ;
   dirV.set(tx-bx,ty-by,tz-bz);const len=dirV.length();
   if(len<.01)continue;
   qRot.setFromUnitVectors(upAxis,dirV.multiplyScalar(1/len));
   posV.set((bx+tx)*.5,(by+ty)*.5,(bz+tz)*.5);
   sclV.set(1,len,1);
   poleMatrices.push(new T.Matrix4().compose(posV,qRot,sclV));
   // Broadside-readable crimson/saffron tapered expedition pennant angled obliquely across trail sightline
   const fYaw=(p.yaw||0)+side*1.08;
   const fx=Math.sin(fYaw),fz=Math.cos(fYaw);
   const j=flagPts.length/3;
   const p0x=tx,p0y=ty-.01,p0z=tz;
   const p1x=tx+fx*.24,p1y=ty-.018,p1z=tz+fz*.24;
   const p2x=tx+fx*.42,p2y=ty-.102,p2z=tz+fz*.42;
   const p3x=tx+fx*.23,p3y=ty-.192,p3z=tz+fz*.23;
   const p4x=tx-.002,p4y=ty-.215,p4z=tz+.002;
   flagPts.push(p0x,p0y,p0z,p1x,p1y,p1z,p2x,p2y,p2z,p3x,p3y,p3z,p4x,p4y,p4z);
   for(let i=0;i<5;i++)flagAxial.push(flagPts[(j+i)*3]-tx,flagPts[(j+i)*3+2]-tz);
   indices.push(j,j+4,j+1,j+1,j+4,j+3,j+1,j+3,j+2);
   // Vivid expedition crimson red & saffron gold alternating flags — unmistakable against snow and moraine!
   colored.set(wandIdx%2===0?0xdc2e24:0xf5b422);
   for(let k=0;k<5;k++)flagColors.push(colored.r,colored.g,colored.b);
   wandIdx++;
 }
 if(poleMatrices.length){
   const poles=new T.InstancedMesh(poleGeo,wood,poleMatrices.length);
   for(let i=0;i<poleMatrices.length;i++)poles.setMatrixAt(i,poleMatrices[i]);
   poles.castShadow=poles.receiveShadow=true;poles.computeBoundingSphere();owner.group.add(poles);
 }else{
   poleGeo.dispose();wood.dispose();
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(flagPts,3));geo.setAttribute('color',new T.Float32BufferAttribute(flagColors,3));geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
 const free=new Float32Array(flagPts.length/3);
 for(let i=0;i<free.length;i++)free[i]=[0,.56,1,.58,0][i%5];
 geo.setAttribute('looseEnd',new T.BufferAttribute(free,1));
 geo.setAttribute('flagOffset',new T.Float32BufferAttribute(flagAxial,2));
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.04,side:T.DoubleSide});
 const fieldTime={value:0},fieldWind={value:0},highFlow={value:new T.Vector2()};
 const nightUniform=sharedNight?sharedNight.uNightGlow:{value:0};
 material.customProgramCacheKey=()=>'expedition-crimson-wands-v2';
 material.onBeforeCompile=shader=>{
   shader.uniforms.wandTime=fieldTime;shader.uniforms.wandWind=fieldWind;shader.uniforms.highFlow=highFlow;shader.uniforms.wandNightGlow=nightUniform;
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float looseEnd;attribute vec2 flagOffset;uniform float wandTime;uniform float wandWind;uniform vec2 highFlow;varying vec3 vWandWorld;varying float vWandLoose;')
     .replace('#include <begin_vertex>',`#include <begin_vertex>
       vWandLoose=looseEnd;
       float localWeight=1.-smoothstep(28.,115.,distance(cameraPosition,position));
       float flutter=looseEnd*localWeight*clamp(.25+wandWind/12.,0.,1.25);
       float beat=wandTime*(3.4+.15*wandWind)+.11*position.x+.17*position.z;
       if(position.y>7750. && localWeight>0.){
         float speed=length(highFlow),taut=smoothstep(0.,8.,speed);
         vec2 dir=highFlow/max(speed,.01);
         transformed.xz+=localWeight*((dir*flagOffset.x+vec2(-dir.y,dir.x)*flagOffset.y)*taut-flagOffset);
         transformed.y-=localWeight*(1.-taut)*flagOffset.x*.65;
       }
       transformed.y+=flutter*.044*sin(beat-looseEnd*2.6);
       transformed.z+=flutter*.032*sin(beat*1.43-looseEnd*3.1);
       vWandWorld=(modelMatrix*vec4(transformed,1.)).xyz;`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float wandTime;uniform float wandNightGlow;varying vec3 vWandWorld;varying float vWandLoose;')
     .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
       if(wandNightGlow>0.01){
         float wandDist=distance(cameraPosition,vWandWorld);
         float nearGlint=(1.-smoothstep(14.,160.,wandDist))*smoothstep(1.2,4.8,wandDist);
         float tapeBand=smoothstep(.08,.24,vWandLoose)*(1.-smoothstep(.46,.66,vWandLoose));
         float shimmer=.78+.22*sin(wandTime*3.4+vWandWorld.x*.25+vWandWorld.z*.25);
         vec3 glintCol=mix(vec3(.96,.98,1.),vec3(1.,.84,.44),.38);
         totalEmissiveRadiance+=glintCol*(tapeBand*1.48+.18)*nearGlint*shimmer*wandNightGlow;
       }`);
 };
 const flags=new T.Mesh(geo,material);flags.castShadow=true;owner.group.add(flags);
 owner.wind=(seconds,wind,flow)=>{fieldTime.value=seconds;fieldWind.value=wind;highFlow.value.set(flow?.x??0,flow?.z??0);};
 return owner;
}
function summitLine(T,root,ground,sample){
 const summit=ground.stations.find(p=>p.id==='summit');if(!summit)return null;
 const p=ground.at(summit.stationM),owner=drawOwner(T,root,'峰顶雪冠的末端绳结',p,450),bucket=new PrimitiveBatches(T,owner.group);
 // A low endpoint and a few worn pieces of cloth leave the horizon open, including on the return.
 const lo=ground.at(summit.stationM-5),hw=bucket.material('terminal anchor',0x6d6f6b,.71,.38),rope=bucket.material('sun-bleached cord',0x928264,.93);
 const a=[lo.x+.25,sample(lo.x+.25,lo.z)+.15,lo.z],b=[p.x+.53,sample(p.x+.53,p.z)+.42,p.z];
 bucket.rod(b,[b[0]+.06,b[1]-.5,b[2]+.02],.017,hw,'summit peg');bucket.looseLine(a,b,.009,rope,'last rope',.09,12);
 const ps=[],cs=[],ix=[],colors=[0x825e46,0x677e80,0xa49978,0x9f7a53,0x64776a];
 for(let i=0;i<5;i++){const f=.67+i*.064,x=a[0]+(b[0]-a[0])*f,z=a[2]+(b[2]-a[2])*f,y=a[1]+(b[1]-a[1])*f-.09*4*f*(1-f);
   ps.push(x,y,z,x+.13,y-.03,z-.025,x+.15,y-.11,z+.014,x+.015,y-.09,z+.028);const k=i*4;ix.push(k,k+1,k+3,k+3,k+1,k+2);
   const c=new T.Color(colors[i]);for(let j=0;j<4;j++)cs.push(c.r,c.g,c.b);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setIndex(ix);g.computeVertexNormals();
 const tags=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94}));owner.group.add(tags);bucket.seal();return owner;
}
export function dressTraverse({T,scene,ground,surface,sampleGround,visibleGround,entryRingAtFoot=false,signal,camp,campRef=null,deferBaseCamp=false,registeredSummit=false}){
 const y=(x,z)=>sampleGround?sampleGround(x,z):surface.terrainHeight(x,z,ground.sample(x,z));
 const parent=new T.Group();parent.name='珠峰南坡实地旅程';scene.add(parent);
 const sharedNight={uNightGlow:{value:0},uTime:{value:0}};
 let atmosphereUniforms=scene?.getObjectByName?.('Cwm atmosphere')?.material?.uniforms||null;
 const chunks=[],solids=[],working=new Map();let loadedRope=null;
 const bridge=bridgeDressing(T,parent,surface,y);chunks.push(bridge);
 for(const [index,s] of ground.stations.filter(s=>['base','c1','c2','c3','south-col'].includes(s.id)).entries())if(!((camp||deferBaseCamp)&&s.id==='base'))chunks.push(fieldTents(T,parent,ground,y,s,index,solids,surface,sharedNight));
 const cwmShelters=solids.filter(t=>t.site==='c2').map(t=>({x:t.x,z:t.z,apexY:t.apexY}));
 chunks.push(wands(T,parent,ground,y,registeredSummit,sharedNight));
 const ridge=ground.gates.find(g=>g.kind==='ridge');
 const spindrift=makeTraverseSpindrift(T,parent,ground,y,surface);
 if(ridge)chunks.push(routeString(T,parent,ground,y,ridge.startM-4,ridge.endM+6,'东南脊贴坡固定绳',.58));
 for(const support of ground.supports??[]){
   if(ground.gates.some(g=>support.startM<g.endM+15&&support.endM>g.startM-15))continue;
   const rope=routeString(T,parent,ground,y,support.startM-1.4,support.endM+1.4,'陡坡路上的短固定绳',.37,true);chunks.push(rope);working.set(support.id,rope.hold);
 }
 const terminal=registeredSummit?null:summitLine(T,parent,ground,y);if(terminal)chunks.push(terminal);
 const f=ground.gates.find(g=>g.kind==='rope');let wall=null,cameraProxy={position:{x:0,y:0,z:0}};
 if(f){
    const trail=[];
    for(let s=0;s<=162;s+=2){const p=ground.at(f.startM+s);trail.push({...p,stationM:s});}
    wall=createWallParty({THREE:T,scene:parent,ground:y,visibleGround:visibleGround??y,entryRingAtFoot,wallTrail:trail,signal});working.set(f.id,(s,h)=>wall.hold(s-f.startM,h));
 }
 let disposed=false;
 return {
   ready:wall?.ready||Promise.resolve(),
   setWorkingHold(line,hands){const held=line&&hands&&!line.approach?working.get(line.id):null;
     if(loadedRope&&loadedRope!==held)loadedRope(0,null);loadedRope=held;
     return held?.(line.at,hands);},
   solidAt(x,z){
     const activeCamp=campRef?campRef():camp;
     return !!activeCamp?.solidAt(x,z)||solids.some(k=>{const dx=x-k.x,dz=z-k.z,c=Math.cos(k.rotation),s=Math.sin(k.rotation);return ((dx*c-dz*s)/(k.halfWidth+.1))**2+((dx*s+dz*c)/(k.halfLength+.1))**2<1;});
   },
   stats(){return {camps:solids.length,cwmShelters,objects:chunks.length,bridge:surface.bridge.length,ropeTeam:wall?.stats(),spindrift:spindrift.stats()};},
   update(pos,seconds,camera,tile,wind=0,solarHour=null){
      if(!atmosphereUniforms&&scene)atmosphereUniforms=scene.getObjectByName?.('Cwm atmosphere')?.material?.uniforms||null;
      let nightGlow=0;
      if(Number.isFinite(solarHour)){
        nightGlow=solarHour<5.75?clamp((5.85-solarHour)/.45,0,1):(solarHour>18.5?clamp((solarHour-18.4)/.45,0,1):0);
      }else if(atmosphereUniforms?.sunDir?.value){
        nightGlow=clamp((.125-atmosphereUniforms.sunDir.value.y)/.115,0,1);
      }
      sharedNight.uNightGlow.value=nightGlow;
      sharedNight.uTime.value=seconds;
      const flow=pos[1]>7700?crosswindAtWalker(ground,seconds,pos,wind):null;
      for(const group of chunks){group.update(pos);if(group.wind)group.wind(seconds,wind,flow);}
      spindrift.update(pos,seconds,flow,camera);
      cameraProxy.position.x=pos[0];cameraProxy.position.y=pos[1]+1.6;cameraProxy.position.z=pos[2];
      wall?.update(seconds,camera||cameraProxy,tile??(Math.round(pos[0]/10)*65536+Math.round(pos[2]/10)));
   },
   dispose(){
      if(disposed)return;disposed=true;wall?.dispose();
      const geo=new Set(),mat=new Set();parent.traverse(o=>{if(o.geometry)geo.add(o.geometry);if(o.material)for(const m of [o.material].flat())mat.add(m);if(o.isInstancedMesh)o.dispose();});scene.remove(parent);parent.clear();
      for(const g of geo)g.dispose();for(const m of mat){if(m.userData?.ownMap)m.map?.dispose();m.dispose();}releaseTraverseMaterials(surface);
   }
 };
}
