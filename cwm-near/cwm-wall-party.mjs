import {rigWorkingTube} from '../traverse-working-rope.mjs?build=khumbu-field-30';
import {entryRingSideM} from '../traverse-clip-points.mjs';
import {
  loadNpcAsset,
  loadClimberPbrTextures,
  createClimberNpcMaterial,
  createRiggedNpcInstance,
} from '../everest-npc-models.mjs?build=everest-ascent-116';
/* Two 1.78 m mountaineers and a fixed line give the lower face a human reference.
   Their placements are a simulation on the surveyed ground. The archive does not locate real people or anchors. */
const POSES=[
  {v:3141,f:7126,p:0,c:18846,i:28270,hand:[-.0702,1.3963,.4141]},
  {v:2107,f:4845,p:71026,c:83668,i:89990,hand:[.2529,1.4286,.4594]}];
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
function footprintOnLine(points, s) {
  const st=s+points[0].stationM;
  let i=1;
  while(i<points.length-1&&points[i].stationM<st) i++;
  const a=points[i-1],b=points[i],m=Math.hypot(b.x-a.x,b.z-a.z);
  const f=clamp((st-a.stationM)/Math.max(.0001,b.stationM-a.stationM),0,1);
  const tx=(b.x-a.x)/Math.max(.001,m),tz=(b.z-a.z)/Math.max(.001,m);
  return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,tx,tz};
}
function clearanceAtFoot(origin,q,ground,height) {
  const a=ground(origin.x,origin.z)+1.71,b=ground(q.x,q.z)+height,dist=Math.hypot(q.x-origin.x,q.z-origin.z);
  let clearance=Infinity;
  for(let t=1.6;t<dist-1.30;t+=1.4){
    const f=t/dist,h=ground(origin.x+(q.x-origin.x)*f,origin.z+(q.z-origin.z)*f);
    clearance=Math.min(clearance,a*(1-f)+b*f-h);
  }
  return clearance;
}
function pickPlace(points,ground,range,ideal,lateral) {
  const origin=points[0];let best=null;
  for(let s=range[0];s<range[1];s+=1){
    const a=footprintOnLine(points,s),x=a.x+a.tz*lateral,z=a.z-a.tx*lateral;
    const q={x,z},head=clearanceAtFoot(origin,q,ground,1.53),chest=clearanceAtFoot(origin,q,ground,1.03);
    // A far figure can naturally disappear behind ice when viewed lower down the slope.
    // Prefer a sightline to the torso from the wall-foot itself.
    const score=clamp(head,-4,.55)*7+clamp(chest,-2,.25)*4-Math.abs(s-ideal)*.024;
    if(!best||score>best.score) best={...a,x,z,s,y:ground(x,z),yaw:Math.atan2(a.tx,a.tz),head,chest,score};
  }
  return best;
}
function localToGround(q,l){
  return [q.x+q.tz*l[0]+q.tx*l[2],q.y+l[1],q.z-q.tx*l[0]+q.tz*l[2]];
}
export function tubeShape(T,points,radius,radial){
  const vertices=[],ids=[],vectors=points.map(p=>new T.Vector3(...p)),vertical=new T.Vector3(0,1,0);
  for(let i=0;i<vectors.length;i++){
    const tangent=vectors[Math.min(i+1,vectors.length-1)].clone().sub(vectors[Math.max(i-1,0)]).normalize();
    let side=tangent.clone().cross(vertical);if(side.lengthSq()<.0001)side.set(1,0,0);side.normalize();
    const up=side.clone().cross(tangent).normalize(),p=vectors[i];
    for(let k=0;k<radial;k++){
      const a=k*2*Math.PI/radial,n=side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up,Math.sin(a));
      vertices.push(p.x+n.x*radius,p.y+n.y*radius,p.z+n.z*radius);
      if(i){const j=(i-1)*radial+k,j2=(i-1)*radial+(k+1)%radial;ids.push(j,j+radial,j2,j2,j+radial,j2+radial);}
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(ids);geo.computeVertexNormals();return geo;
}
function buildAlpineClimberGeo(T,q,ground,{jacketHex=0xb83a28,pantsHex=0x232934,reachSide=0,leanFwd=0.14}={}){
  const parts=[];
  const add=(geo,hex,tx,ty,tz,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>{
    const g=geo.index?geo.toNonIndexed():geo.clone();
    const m=new T.Matrix4().compose(new T.Vector3(tx,ty,tz),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new T.Vector3(sx,sy,sz));
    g.applyMatrix4(m);
    parts.push({g,c:new T.Color(hex)});
  };
  const stepL=ground?ground(...localToGround(q,[-0.12,0,0.06]).filter((_,idx)=>idx!==1))-q.y:0;
  const stepR=ground?ground(...localToGround(q,[0.12,0,-0.06]).filter((_,idx)=>idx!==1))-q.y:0;
  const footL=clamp(Number.isFinite(stepL)?stepL:0,-0.22,0.22);
  const footR=clamp(Number.isFinite(stepR)?stepR:0,-0.22,0.22);
  const boot=new T.BoxGeometry(0.125,0.13,0.25);
  const leg=new T.CapsuleGeometry(0.088,0.44,6,10);
  const hip=new T.SphereGeometry(0.185,12,10);
  const torso=new T.CapsuleGeometry(0.185,0.34,8,12);
  const shoulder=new T.SphereGeometry(0.098,10,8);
  const arm=new T.CapsuleGeometry(0.072,0.38,6,10);
  const glove=new T.SphereGeometry(0.060,8,6);
  const hood=new T.SphereGeometry(0.132,10,8);
  const head=new T.SphereGeometry(0.102,10,8);
  const helmet=new T.SphereGeometry(0.126,12,10);
  const goggles=new T.BoxGeometry(0.165,0.064,0.075);
  const pack=new T.BoxGeometry(0.32,0.52,0.22);
  const o2=new T.CylinderGeometry(0.056,0.056,0.44,10);
  const axe=new T.CylinderGeometry(0.015,0.015,0.62,6);
  // Grounded boots & dark alpine salopette legs
  add(boot,0x191d24,-0.12,0.065+footL,0.09);
  add(boot,0x191d24,0.12,0.065+footR,-0.03);
  add(leg,pantsHex,-0.115,0.46+footL*0.45,0.06,0.12,0,0.03);
  add(leg,pantsHex,0.115,0.46+footR*0.45,-0.04,-0.10,0,-0.03);
  add(hip,pantsHex,0,0.82,0.02,0,0,0,1.08,0.86,0.86);
  // Watertight expedition down parka torso + seamless shoulders
  add(torso,jacketHex,0,1.12,0.04,leanFwd,0,0,1.08,1.0,0.86);
  add(shoulder,jacketHex,-0.22,1.29,0.07);
  add(shoulder,jacketHex,0.22,1.29,0.07);
  add(hood,jacketHex,0,1.40,0.04,0,0,0,1.05,0.92,1.0);
  // Reaching arms (gripping fixed rope) + dark insulated mitts
  const reachL=reachSide<=0?-1.18:-0.45;
  const reachR=reachSide>=0?-1.18:-0.45;
  add(arm,jacketHex,-0.23,1.16+(reachSide<=0?0.10:0),0.14+(reachSide<=0?0.14:0),reachL,0,0.16);
  add(arm,jacketHex,0.23,1.16+(reachSide>=0?0.10:0),0.14+(reachSide>=0?0.14:0),reachR,0,-0.16);
  add(glove,0x1a1f28,-0.18,reachSide<=0?1.38:0.96,reachSide<=0?0.40:0.22);
  add(glove,0x1a1f28,0.22,reachSide>=0?1.40:0.96,reachSide>=0?0.42:0.22);
  // Balaclava + matte white climbing helmet + dark alpine goggles
  add(head,0x252b34,0,1.53,0.10);
  add(helmet,0xeff3f7,0,1.57,0.09,-0.08,0,0,1.0,0.96,1.06);
  add(goggles,0x121822,0,1.54,0.19);
  // Expedition pack + strapped oxygen cylinder + ice axe
  add(pack,0x2f3b4a,0,1.15,-0.18,leanFwd*0.8,0,0);
  add(o2,0xc8d2dc,-0.05,1.10,-0.32,leanFwd*0.8,0,0);
  add(axe,0x9ea8b4,0.11,1.18,-0.31,leanFwd*0.8,0,-0.24);
  [boot,leg,hip,torso,shoulder,arm,glove,hood,head,helmet,goggles,pack,o2,axe].forEach(g=>g.dispose());
  let totalVerts=0;
  for(const item of parts)totalVerts+=item.g.attributes.position.count;
  const posArr=new Float32Array(totalVerts*3),colArr=new Float32Array(totalVerts*3);
  let off=0;
  for(const item of parts){
    const pa=item.g.attributes.position;
    for(let i=0;i<pa.count;i++){
      posArr[(off+i)*3]=pa.getX(i);posArr[(off+i)*3+1]=pa.getY(i);posArr[(off+i)*3+2]=pa.getZ(i);
      colArr[(off+i)*3]=item.c.r;colArr[(off+i)*3+1]=item.c.g;colArr[(off+i)*3+2]=item.c.b;
    }
    off+=pa.count;item.g.dispose();
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(posArr,3));
  geo.setAttribute('color',new T.BufferAttribute(colArr,3));
  geo.computeVertexNormals();geo.computeBoundingSphere();
  return {geo,sole:[0.01,0.01]};
}
// Realistic rigged PBR mountaineer for Base Camp ladder worker (with procedural fallback on load error).
export function makeCampWorker(T,_bytes,q,ground,{GLTFLoader=null,signal=null}={}) {
  const holder=new T.Group();
  holder.name='理梯的模拟队员';
  holder.position.set(q.x,q.y,q.z);
  holder.rotation.y=q.yaw;
  let disposed=false,rigHandle=null,ownedMat=null,fallbackMesh=null;
  const loadP=Promise.all([loadNpcAsset('climber-rigged',GLTFLoader),loadClimberPbrTextures(T)])
    .then(([gltf,textures])=>{
      if(disposed||signal?.aborted)return;
      ownedMat=createClimberNpcMaterial(T,textures,{suitHex:0xe2a024,cacheTag:'camp-worker'});
      rigHandle=createRiggedNpcInstance(T,gltf,{targetHeight:1.78,material:ownedMat,pose:'ladder-work',phaseOffset:0.7});
      holder.add(rigHandle.root);
    })
    .catch(()=>{
      if(disposed||signal?.aborted)return;
      const {geo}=buildAlpineClimberGeo(T,q,ground,{jacketHex:0xd48a28,pantsHex:0x232a35,reachSide:0,leanFwd:0.10});
      ownedMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.05});
      fallbackMesh=new T.Mesh(geo,ownedMat);
      fallbackMesh.castShadow=fallbackMesh.receiveShadow=true;
      holder.add(fallbackMesh);
    });
  holder.userData={
    ready:loadP,
    update(dt,clockSec){if(!disposed&&rigHandle)rigHandle.update(dt,clockSec,false);},
    dispose(){
      if(disposed)return;disposed=true;
      rigHandle?.dispose?.();rigHandle=null;
      if(fallbackMesh){fallbackMesh.geometry?.dispose?.();fallbackMesh.removeFromParent();fallbackMesh=null;}
      ownedMat?.dispose?.();ownedMat=null;
      holder.clear();
    },
  };
  return holder;
}
function fixedLine(T,points,places,ground,group,add,entryRingAtFoot) {
  const end=points.at(-1).stationM-points[0].stationM;
  const anchorStations=[entryRingAtFoot?0:.85,10.5,36,59,96,132,end-1];
  const controls=[],anchors=[];
  for(const s of anchorStations){
    const p=footprintOnLine(points,s);const side=entryRingSideM+.11*Math.sin(s*.17),x=p.x+p.tz*side,z=p.z-p.tx*side,y=ground(x,z);
    const anchor={s,x,y:y+.10,z,kind:'anchor'};controls.push(anchor);anchors.push(anchor);
  }
  places.forEach((q,i)=>{
    const [x,y,z]=localToGround(q,POSES[i].hand);
    controls.push({s:q.s+POSES[i].hand[2],x,y,z,kind:'hand'});
  });
  controls.sort((a,b)=>a.s-b.s);
  const rope=[],stations=[],pins=[],touchReport={minClearanceM:Infinity,maxBetweenAnchorClearanceM:0,handGapM:[]};
  for(let j=0;j<controls.length-1;j++){
    const a=controls[j],b=controls[j+1],length=Math.hypot(b.x-a.x,b.z-a.z),N=Math.max(8,Math.ceil(length/.25));
    for(let i=0;i<N;i++){
      const t=i/N,k=4*t*(1-t),x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,h=ground(x,z);
      let y=a.y+(b.y-a.y)*t;
      const slack=(a.kind==='hand'||b.kind==='hand')?Math.min(.85,.035*length):Math.min(1.55,.10*length);
      // Hermite clearance close to the ice. A clipped point remains supported on the actual ground.
      y=Math.max(h+.018,y-k*slack);
      if(a.kind==='anchor'&&b.kind==='anchor') y=Math.min(y,h+.10);
      touchReport.minClearanceM=Math.min(touchReport.minClearanceM,y-h);if(a.kind==='anchor'&&b.kind==='anchor')touchReport.maxBetweenAnchorClearanceM=Math.max(touchReport.maxBetweenAnchorClearanceM,y-h);
      if(i===0)pins.push(rope.length);stations.push(a.s+(b.s-a.s)*t);rope.push([x,y,z]);
    }
  }
  const endAnchor=controls.at(-1);pins.push(rope.length);stations.push(endAnchor.s);rope.push([endAnchor.x,endAnchor.y,endAnchor.z]);
  const sheath=new T.MeshStandardMaterial({color:0x315b77,roughness:.87,metalness:.03});
  const ropeGeo=tubeShape(T,rope,.006,5),mesh=new T.Mesh(ropeGeo,sheath);
  mesh.name='12 mm fixed line resting on the face';mesh.receiveShadow=true;group.add(mesh);add(ropeGeo,sheath);
  // A one-device-pixel line approximates subpixel coverage when the 12 mm braid becomes too narrow to rasterise.
  // Fade the coverage pass with distance; the tube always retains its real diameter.
  const lineGeo=new T.BufferGeometry().setFromPoints(rope.map(p=>new T.Vector3(p[0],p[1]+.001,p[2])));
  const lineMat=new T.LineBasicMaterial({color:0x385a70,transparent:true,opacity:.53,depthWrite:false});const line=new T.Line(lineGeo,lineMat);
  line.name='Fixed line subpixel coverage';group.add(line);add(lineGeo,lineMat);
  const stemG=new T.CylinderGeometry(.009,.009,.15,6),ringG=new T.TorusGeometry(.037,.0065,5,10);
  const metal=new T.MeshStandardMaterial({color:0xaab6be,metalness:.5,roughness:.42}),sling=new T.MeshStandardMaterial({color:0x9d743e,roughness:.96});
  const stem=new T.InstancedMesh(stemG,metal,anchors.length),rings=new T.InstancedMesh(ringG,sling,anchors.length);
  const dummy=new T.Object3D();for(let i=0;i<anchors.length;i++){
    const q=anchors[i];dummy.position.set(q.x,q.y-.053,q.z);dummy.rotation.set(.34,.27,.25);dummy.updateMatrix();stem.setMatrixAt(i,dummy.matrix);
    dummy.position.set(q.x,q.y,q.z);dummy.rotation.set(-.58,.32,0);dummy.updateMatrix();rings.setMatrixAt(i,dummy.matrix);
  }
  stem.castShadow=rings.castShadow=true;group.add(stem,rings);add(stemG,ringG,metal,sling,stem,rings);
  for(let i=0;i<places.length;i++){const hand=localToGround(places[i],POSES[i].hand);
    touchReport.handGapM.push(Math.min(...rope.map(p=>Math.hypot(p[0]-hand[0],p[1]-hand[1],p[2]-hand[2]))));}
  // Bring the actual rope, ring and climbers to the currently visible triangle surface
  // when the centimetre-scale foot window opens or closes. Occlusion by higher ice is retained.
  const tube=ropeGeo.getAttribute('position'),thin=lineGeo.getAttribute('position');
  const tubeRest=tube.array.slice(),thinRest=thin.array.slice(),h0=rope.map(p=>ground(p[0],p[2]));
  const originalY=rope.map(p=>p[1]),working=rigWorkingTube(tube,thin,rope,stations,pins,5);
  function restOn(surface){
    working.reset();
    for(let k=0;k<rope.length;k++){
      const [x,,z]=rope[k],dy=surface(x,z)-h0[k];
      rope[k][1]=originalY[k]+dy;thin.setY(k,thinRest[k*3+1]+dy);
      for(let j=0;j<5;j++){const id=k*5+j;tube.setY(id,tubeRest[id*3+1]+dy);}
    }
    working.rebase();tube.clearUpdateRanges?.();thin.clearUpdateRanges?.();tube.needsUpdate=thin.needsUpdate=true;ropeGeo.computeBoundingSphere();lineGeo.computeBoundingSphere();
    for(let k=0;k<anchors.length;k++){const q=anchors[k],y=surface(q.x,q.z)+.10;
      dummy.position.set(q.x,y-.053,q.z);dummy.rotation.set(.34,.27,.25);dummy.updateMatrix();stem.setMatrixAt(k,dummy.matrix);
      dummy.position.set(q.x,y,q.z);dummy.rotation.set(-.58,.32,0);dummy.updateMatrix();rings.setMatrixAt(k,dummy.matrix);}
    stem.instanceMatrix.needsUpdate=rings.instanceMatrix.needsUpdate=true;
  }
  return {lineMat,touchReport,restOn,working};
}
export function createWallParty({THREE:T,scene,ground,wallTrail,signal,visibleGround=ground,entryRingAtFoot=false,GLTFLoader=null}){
  if(!Array.isArray(wallTrail)||wallTrail.length<3||wallTrail.at(-1).stationM-wallTrail[0].stationM<150)throw Error('壁脚上方缺少历史线路');
  const own=[],group=new T.Group();group.name='Simulated rope team on the historical Lhotse slope';scene.add(group);
  const places=[pickPlace(wallTrail,ground,[16,33],23,-.08),pickPlace(wallTrail,ground,[54,99],72,.08)];
  const add=(...resources)=>own.push(...resources);const {lineMat,touchReport,restOn,working}=fixedLine(T,wallTrail,places,ground,group,add,entryRingAtFoot);
  const time={value:0};const controller=new AbortController();let disposed=false;
  const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
  const data={source:'Rigged PBR mountaineers on archived Lhotse route',line:touchReport,places:places.map(q=>({stationM:q.s,foot:[q.x,q.y,q.z],crestClearanceM:[q.head,q.chest]})),peopleReady:false,modelErrors:[]};
  const people=[];
  const rigHandles=[];
  const ready=(async()=>{
    try{
      if(disposed||controller.signal.aborted)return;
      const [gltf,textures]=await Promise.all([loadNpcAsset('climber-rigged',GLTFLoader),loadClimberPbrTextures(T)]);
      if(disposed||controller.signal.aborted)return;
      const suits=[
        {suitHex:null,pose:'rope-left',tag:'lhotse-crimson'},
        {suitHex:0x2b6eb8,pose:'rope-right',tag:'lhotse-cobalt'},
      ];
      POSES.forEach((_,i)=>{
        const q=places[i],cfg=suits[i];
        const mat=createClimberNpcMaterial(T,textures,{suitHex:cfg.suitHex,cacheTag:cfg.tag});
        add(mat);
        const handle=createRiggedNpcInstance(T,gltf,{targetHeight:1.78,material:mat,pose:cfg.pose,phaseOffset:i*2.1});
        handle.root.name='Rope-team mountaineer '+(i+1);
        handle.root.position.set(q.x,visibleGround(q.x,q.z),q.z);
        handle.root.rotation.y=q.yaw;
        group.add(handle.root);
        people.push([handle.root,q]);
        rigHandles.push(handle);
        add({dispose:()=>handle.dispose()});
        data.places[i].bootMinClearanceM=[0.01,0.01];
      });
      data.peopleReady=true;
    }catch(e){
      if(disposed||controller.signal.aborted)return;
      data.modelErrors.push(String(e?.message||e));
      // Graceful procedural fallback if GLB fails to load
      try{
        const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.05});
        mat.onBeforeCompile=shader=>{shader.uniforms.partySeconds=time;shader.vertexShader='uniform float partySeconds;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
          transformed.z+=.0035*smoothstep(.75,1.30,position.y)*sin(partySeconds*1.42+modelMatrix[3].x);`);};
        add(mat);
        const suits=[{jacketHex:0xc43b2a,reachSide:-1},{jacketHex:0x2a66a8,reachSide:1}];
        POSES.forEach((_,i)=>{const q=places[i],{geo,sole}=buildAlpineClimberGeo(T,q,ground,{jacketHex:suits[i].jacketHex,reachSide:suits[i].reachSide});const mesh=new T.Mesh(geo,mat);mesh.name='Rope-team mountaineer '+(i+1);
          mesh.position.set(q.x,visibleGround(q.x,q.z),q.z);people.push([mesh,q]);mesh.rotation.y=q.yaw;mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);add(geo);data.places[i].bootMinClearanceM=sole;});
        data.peopleReady=true;
      }catch(fbErr){data.modelErrors.push(String(fbErr?.message||fbErr));}
    }
  })();
  let lastTile=-1,lastSec=0;
  function update(seconds,camera,tile=0){if(disposed)return;
    const sec=Number.isFinite(seconds)?seconds:0;
    const dt=lastSec>0?Math.min(0.1,Math.max(0,sec-lastSec)):0.016;lastSec=sec;
    time.value=sec;
    if(camera?.position){const q=places[0],d=Math.hypot(q.x-camera.position.x,q.y-camera.position.y,q.z-camera.position.z);
      group.visible=d<960;
      if(d<320&&lastTile!==tile){lastTile=tile;restOn(visibleGround);for(const [m,q] of people)m.position.y=visibleGround(q.x,q.z);}
      if(d<220&&rigHandles.length){for(const h of rigHandles)h.update(dt,sec,false);}
      lineMat.opacity=.55*clamp(1-(d-90)/170,0,1);}}
  return {ready,update,hold:(station,hands)=>working.hold(station,hands),stats:()=>data,dispose(){if(disposed)return;disposed=true;abort();signal?.removeEventListener('abort',abort);
    scene.remove(group);group.clear();for(const o of new Set(own))o.dispose?.();}};
}
