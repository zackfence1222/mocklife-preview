// A sole stamped by the existing contact animation. Each strip conforms to the
// actual sand support; old wind-worn footprints in the scenery are independent.
const footprintShape = `
  varying vec2 sole;
  void main(){
    vec2 p=sole;
    float heel=length((p-vec2(-.04,-.60))/vec2(.67,.37));
    float toe=length((p-vec2(.055,.37))/vec2(.84,.57));
    float arch=length((p-vec2(-.22,-.08))/vec2(.51,.53));
    float d=min(min(toe,heel),arch);
    float grain=fract(sin(dot(floor(p*vec2(16.,38.)),vec2(16.47,87.21)))*15731.41);
    d+=(grain-.5)*.045;
    float edge=max(.05,fwidth(d));
    float hollow=1.-smoothstep(.72-edge,.84+edge,d);
    float bank=1.-smoothstep(.80-edge,1.+edge,d);
    if(bank<.008)discard;
    float lug=.5+.5*cos((p.y+abs(p.x)*.30)*27.);
    vec3 cut=mix(vec3(.36,.185,.097),vec3(.51,.281,.145),.26+.22*lug+.10*grain);
    vec3 lip=mix(vec3(.61,.368,.205),vec3(.88,.62,.395),clamp(.48+.45*p.x-.18*p.y,0.,1.));
    gl_FragColor=vec4(mix(lip,cut,hollow),bank*(.61+.12*hollow));
  }`;
export function makeTrailMarks(T, scene, support){
  const slices=4, stride=(slices+1)*2, geometry=new T.BufferGeometry();
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    vertexShader:'varying vec2 sole;void main(){sole=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:footprintShape});
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Fresh sand impressions from this walk';mesh.frustumCulled=false;mesh.renderOrder=3;mesh.visible=false;scene.add(mesh);
  let capacity=0,count=0,first=null,last=null;
  function allocate(n){
    capacity=Math.max(32,2**Math.ceil(Math.log2(n)));
    const pos=new T.BufferAttribute(new Float32Array(capacity*stride*3),3).setUsage(T.DynamicDrawUsage);
    const uv=new T.BufferAttribute(new Float32Array(capacity*stride*2),2).setUsage(T.DynamicDrawUsage);
    const idx=[];
    for(let i=0;i<capacity;i++)for(let j=0;j<slices;j++){
      const a=i*stride+j*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);
    }
    geometry.dispose();geometry.setAttribute('position',pos);geometry.setAttribute('uv',uv);geometry.setIndex(idx);
    count=0;first=last=null;
  }
  const matches=(a,b)=>a&&b&&a.xM===b.xM&&a.zM===b.zM&&a.yawRad===b.yawRad&&a.left===b.left;
  function update(prints,zoom){
    const n=prints?.length||0;
    mesh.visible=n>0&&zoom<95;
    if(!mesh.visible)return;
    if(n>capacity)allocate(n);
    if(n===count&&matches(first,prints[0])&&matches(last,prints[n-1]))return;
    const append=count>0&&n>count&&matches(first,prints[0])&&matches(last,prints[count-1]);
    const pos=geometry.attributes.position,uv=geometry.attributes.uv;
    for(let i=append?count:0;i<n;i++){
      const p=prints[i],cos=Math.cos(p.yawRad),sin=Math.sin(p.yawRad);
      for(let j=0;j<=slices;j++)for(let side=0;side<=1;side++){
        const a=side*2-1,b=j/slices*2-1,u=a*.092,v=b*.159;
        const x=p.xM+cos*u+sin*v,z=p.zM-sin*u+cos*v,at=i*stride+j*2+side;
        pos.setXYZ(at,x,support(x,z)+.038,z);uv.setXY(at,p.left?-a:a,b);
      }
    }
    pos.needsUpdate=true;uv.needsUpdate=true;geometry.setDrawRange(0,n*slices*6);
    count=n;first=prints[0];last=prints[n-1];
  }
  return {update,dispose(){scene.remove(mesh);geometry.dispose();material.dispose();}};
}

// Only actual registered points use this query. The camera's frustum is exact.
// Recheck the ground and visible solid scenery when the station or eye changes;
// neither the avatar, the sky, decals nor a transparent window block the subject.
export function makeTrailSight(T,camera,ground,objects){
  const target=new T.Vector3(),ndc=new T.Vector3(),dir=new T.Vector3();
  const ray=new T.Raycaster(),hits=[],meshes=[];
  for(const root of objects)root.traverseVisible(obj=>{
    if(!obj.isMesh||obj.isSkinnedMesh||obj.isInstancedMesh)return;
    if([obj.material].flat().every(m=>!m||!m.visible||m.transparent||m.wireframe))return;
    meshes.push(obj);
  });
  const memo=new Map(),eye=new T.Vector3(),named=new Map(meshes.filter(m=>m.name).map(m=>[m.name,m]));
  return (point,subjectMesh)=>{
    if(!Array.isArray(point)||point.length!==3||!point.every(Number.isFinite))return false;
    if(subjectMesh&&!named.get(subjectMesh)?.visible)return false;
    target.fromArray(point);ndc.copy(target).project(camera);
    if(Math.abs(ndc.x)>.98||Math.abs(ndc.y)>.98||ndc.z< -1||ndc.z>=1)return false;
    const now=performance.now(),key=(subjectMesh||'')+point.join(','),held=memo.get(key);
    if(held&&held.eye.distanceToSquared(camera.position)<.06**2&&now-held.at<220)return held.result;
    if(memo.size>320)memo.clear();
    eye.copy(camera.position);
    const observation={at:now,eye:eye.clone(),result:false};memo.set(key,observation);
    dir.subVectors(target,eye);const length=dir.length();
    if(length<.36)return false;
    dir.divideScalar(length);
    const margin=Math.min(2,Math.max(.24,length*.018)),end=length-margin;
    for(let i=1;i<=24;i++){
      const t=(i/25)*end;
      const h=ground(eye.x+dir.x*t,eye.z+dir.z*t);
      if(Number.isFinite(h)&&h>eye.y+dir.y*t+.12)return false;
    }
    ray.set(eye,dir);ray.near=.08;ray.far=end;
    for(const mesh of meshes){
      if(!mesh.visible||subjectMesh&&mesh.name===subjectMesh)continue;
      hits.length=0;mesh.raycast(ray,hits);
      if(hits.length)return false;
    }
    return observation.result=true;
  };
}

// This aperture is part of the detailed New York scene. Read the actual
// stepped collision height (not progress along the route) to find its bottom
// landing. The sight target is above the centre lane already drawn by addRoad:
// back −44 m / right 4.3 m; mapped street ~3.05 m + 1.2 m windscreen height.
export function makeTrailFrameSupport(id,pack,route,support,canSee){
  const window=id==='highline'&&pack?.steps.find(s=>s.id==='highline-lower-avenue');
  if(!window)return ()=>undefined;
  const lowerDeck=route.at(-1)[1],street=[-10.87,4.25,-31.73];
  return (foot,station)=>{
    if(station<window.fromM||station>window.toM)return undefined;
    const onLanding=Math.abs(support(foot[0],foot[2])-lowerDeck)<.025;
    return {id:window.id,ready:onLanding&&canSee(street),cue:onLanding?'朝窗外转，避开钢梁，让车道留在窗格里。':'再下几级木阶，走到窗前的平台。'};
  };
}

// Copy while the just-rendered WebGL buffer is still valid. Preserve the whole
// composition. There is no framebuffer readback or canvas allocation while walking.
export function captureTrailPhoto(canvas){
  const copy=document.createElement('canvas'),scale=Math.min(1,384/Math.min(canvas.width,canvas.height),680/Math.max(canvas.width,canvas.height));
  copy.width=Math.max(1,Math.round(canvas.width*scale));copy.height=Math.max(1,Math.round(canvas.height*scale));
  const ctx=copy.getContext('2d',{alpha:false});if(!ctx)throw Error('无法读取当前画面，可再试拍。');
  ctx.drawImage(canvas,0,0,copy.width,copy.height);
  for(const quality of [.77,.59,.42]){
    const data=copy.toDataURL('image/jpeg',quality);
    if(data.startsWith('data:image/jpeg;base64,')&&data.length<=65536)return data;
  }
  throw Error('画面暂未能存进手记，原照片仍在。');
}
