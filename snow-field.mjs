import {geometryURL,geometryBytes} from './packed-field-geometry.mjs';
// A finite Khumbu glacier field using the complete original R7/R8 geometry.
// PR7 owns the climber and gait; callers own input, resources and the clock.
import {createSnowFieldToolkit,createFieldRoute,createFieldCollision,buildFieldNavigation,createMotorClimberLoader} from './snow-field-geometry.mjs?build=khumbu-stride-31';
import {createFieldWalker,FIELD_PHYSICS} from './snow-field-physics.mjs?build=khumbu-stride-31';
const assetBase=new URL('./assets/khumbu3d/',import.meta.url);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export async function mountSnowField(container,{onState,lowPower,qaCapture=false}={}){
 const [T,bvh,{GLTFLoader},{createClimberEquipment},{createSnowFootprints},{applyClimberFinish},{createWindSnow}]=await Promise.all([
  import('./assets/snow-trek-pr7/vendor/three.module.js'),import('./assets/snow-trek-pr7/vendor/mesh-bvh.js'),
  import('./assets/snow-trek-pr7/vendor/loaders/GLTFLoader.js'),import('./assets/snow-trek-pr7/photo-patch/climber-equipment.js'),import('./assets/snow-trek-pr7/photo-patch/snow-footprints.js'),import('./assets/snow-trek-pr7/photo-patch/climber-finish.js'),import('./assets/snow-trek-pr7/photo-patch/wind-snow.js'),
 ]);
 T.BufferGeometry.prototype.computeBoundsTree=bvh.computeBoundsTree;T.BufferGeometry.prototype.disposeBoundsTree=bvh.disposeBoundsTree;T.Mesh.prototype.raycast=bvh.acceleratedRaycast;
 const toolkit=createSnowFieldToolkit(T),loadClimber=createMotorClimberLoader(T,{GLTFLoader,createClimberEquipment,createSnowFootprints,applyClimberFinish}),abort=new AbortController(),coarse=globalThis.matchMedia?.('(pointer: coarse)').matches;
 const low=typeof lowPower==='boolean'?lowPower:coarse||container.getBoundingClientRect().width<=700||(navigator.hardwareConcurrency||4)<=4||(navigator.deviceMemory||8)<=4;
 const renderer=new T.WebGLRenderer({antialias:!low,alpha:false,preserveDrawingBuffer:qaCapture,powerPreference:'default'});
 renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio||1,low?1.25:1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.shadowMap.enabled=!low;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const canvas=renderer.domElement;canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none';canvas.setAttribute('role','img');canvas.setAttribute('aria-label','昆布局部冰川三维试走；可自由观察、查看路线与开放区域');container.append(canvas);
 const scene=new T.Scene();scene.background=new T.Color('#99bfce');scene.fog=new T.FogExp2(0xc5dfeb,.000065);
 const perspective=new T.PerspectiveCamera(60,1,.08,60000),overview=new T.OrthographicCamera(-30,30,30,-30,.1,60000);
 const owned={geometries:new Set(),materials:new Set(),textures:new Set(),bitmaps:new Set(),targets:new Set(),skeletons:new Set()},texturePromises=new Map();
 let destroyed=false,paused=false,ready=false,terrain,iceCollision,collision,navigation,route,meta,climber,snow,physical,sky,sun,fill,surface,walker,routeLayer,areaLayer;
 let lastClock=null,lastReset=null,renderWidth=0,renderHeight=0,lastMode=null,cameraReady=false,rendererRetired=false;
 let input={activeSeconds:0,wind:4,daylight:1,packKg:8,lookYaw:0,lookPitch:0,cameraDistance:13.8,cameraMode:'follow',routeHints:true,phase:'outbound',paused:false};
 const player={position:new T.Vector3(),facing:0,speed:0,grounded:true,resetSerial:0,collapsed:false};
 const stats={state:'loading',source:'original-khumbu-r7-r8',quality:low?'balanced':'detailed',frames:0,triangles:0,drawCalls:0,downloadBytes:0,position:[],navigationAreaM2:0,cameraMode:'follow',routeLength:0,sourceCommit:'1ac182417ac505664e67ae0bd834dc57066f0cae'};
 const emit=(state,message='')=>{stats.state=state;canvas.dataset.state=state;onState?.({state,message,stats:{...stats}});};
 function ownTree(root){root?.traverse(o=>{if(o.geometry)owned.geometries.add(o.geometry);if(o.skeleton)owned.skeletons.add(o.skeleton);if(o.shadow?.map)owned.targets.add(o.shadow.map);for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){owned.materials.add(m);for(const t of Object.values(m))if(t?.isTexture){owned.textures.add(t);if(t.image?.close)owned.bitmaps.add(t.image);}for(const u of Object.values(m.uniforms||{}))if(u.value?.isTexture)owned.textures.add(u.value);}});return root;}
 async function fetchAsset(name,kind='buffer',orientation='flipY'){
  const url=geometryURL(name,assetBase),response=await fetch(url,{signal:abort.signal,cache:'force-cache'});if(!response.ok)throw Error(`冰川资源未载入：${name}（${response.status}）`);
  const wire=await response.arrayBuffer();stats.downloadBytes+=wire.byteLength;const buffer=geometryBytes(url,wire);if(destroyed)throw new DOMException('已离开冰川','AbortError');
  if(kind==='json')return JSON.parse(new TextDecoder().decode(buffer));
  if(kind!=='texture')return buffer;
  let bitmap=await createImageBitmap(new Blob([buffer]),{imageOrientation:orientation});
  const cap=low?2048:4096;if(Math.max(bitmap.width,bitmap.height)>cap){const previous=bitmap,scale=cap/Math.max(bitmap.width,bitmap.height);try{bitmap=await createImageBitmap(previous,{resizeWidth:Math.max(1,Math.round(previous.width*scale)),resizeHeight:Math.max(1,Math.round(previous.height*scale)),resizeQuality:'high',imageOrientation:'none'});}finally{previous.close();}}
  if(destroyed){bitmap.close();throw new DOMException('已离开冰川','AbortError');}
  owned.bitmaps.add(bitmap);const texture=new T.Texture(bitmap);texture.flipY=false;texture.needsUpdate=true;texture.anisotropy=low?2:4;owned.textures.add(texture);return texture;
 }
 const load={buffer:name=>fetchAsset(name),json:name=>fetchAsset(name,'json'),texture:name=>{if(!texturePromises.has(name))texturePromises.set(name,fetchAsset(name,'texture'));return texturePromises.get(name);},ownTree};
 function release(){
  walker?.dispose();walker=null;
  ownTree(scene);if(iceCollision)ownTree(iceCollision);if(collision?.mesh)ownTree(collision.mesh);
  for(const g of owned.geometries){g.disposeBoundsTree?.();g.dispose();}for(const m of owned.materials)m.dispose();for(const s of owned.skeletons)s.dispose();for(const t of owned.textures)t.dispose();for(const b of owned.bitmaps)b.close();for(const t of owned.targets)t.dispose();for(const s of Object.values(owned))s.clear();texturePromises.clear();
  scene.clear();terrain=iceCollision=collision=climber=physical=sky=surface=routeLayer=areaLayer=null;stats.physicsWorlds=0;stats.resourceCounts=Object.fromEntries(Object.entries(owned).map(([key,set])=>[key,set.size]));
  if(!rendererRetired){rendererRetired=true;renderer.renderLists.dispose();renderer.dispose();renderer.forceContextLoss();}
 }
 const ray=new T.Raycaster(),rayOrigin=new T.Vector3(),direction=new T.Vector3();ray.firstHitOnly=true;
 function constrainCamera(target,wanted){
  direction.copy(wanted).sub(target);const length=direction.length();direction.normalize();let distance=length;
  // Several offset rays protect the camera's near plane, not just its centre.
  for(const offset of [[0,0,0],[.22,0,0],[-.22,0,0],[0,.22,0],[0,-.22,0],[0,0,.22],[0,0,-.22]]){
   rayOrigin.copy(target).add(new T.Vector3(...offset));ray.set(rayOrigin,direction);ray.far=length+.25;
   for(const mesh of [terrain,iceCollision]){const hit=ray.intersectObject(mesh,false)[0];if(hit)distance=Math.min(distance,Math.max(.02,hit.distance-.32));}
  }
  return target.clone().addScaledVector(direction,distance);
 }
 function floor(x,z){let y=surface?.height(x,z)??null;if(y===null)return null;const nearby=Math.hypot(x-player.position.x,z-player.position.z)<2,ice=physical?.support.height(x,z,(nearby?player.position.y:y)+.38);if(ice!==null&&ice!==undefined&&ice>y)y=ice;return y;}
 floor.move=(from,dx,dz,dt,serial)=>{if(!walker)throw Error('冰川运动控制器未就绪');const result=walker.move(from,dx,dz,dt,serial);stats.motor=walker.diagnostics;return result;};
 floor.reset=(position,serial)=>{if(!walker)throw Error('冰川运动控制器未就绪');const wasPaused=walker.diagnostics.paused;walker.resume();walker.reset(position,serial);let result;for(let i=0;i<30;i++)result=walker.move(walker.position,0,0,1/60,serial);if(wasPaused)walker.pause();stats.motor=walker.diagnostics;stats.physicsWorlds=1;player.position.fromArray(result.position);cameraReady=false;lastClock=null;return result;};
 const controller={stats,ground:floor,get route(){return route;},get navigation(){return navigation;},
  update(next={}){const cameraChanged=['lookYaw','lookPitch','cameraDistance','cameraMode','routeHints'].some(k=>k in next&&next[k]!==input[k]);input={...input,...next};render(cameraChanged&&(paused||input.paused));},pause(){paused=true;walker?.pause();lastClock=null;},resume(){paused=false;walker?.resume();lastClock=null;render();},
  destroy(){if(destroyed)return;destroyed=true;ready=false;stats.state='destroyed';abort.abort();resize.disconnect();canvas.removeEventListener('webglcontextlost',onContextLost);release();canvas.remove();},
 };
 function onContextLost(event){if(destroyed||rendererRetired)return;event.preventDefault();paused=true;walker?.pause();emit('error','冰川三维画面已中断，请重新载入');}
 canvas.addEventListener('webglcontextlost',onContextLost);
 function render(resizeOnly=false){
  if(destroyed||!ready||document.hidden||(!resizeOnly&&(paused||input.paused)))return;
  const rect=container.getBoundingClientRect(),w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));
  if(w!==renderWidth||h!==renderHeight){renderWidth=w;renderHeight=h;renderer.setSize(w,h,false);perspective.aspect=w/h;perspective.updateProjectionMatrix();overview.left=-30;overview.right=30;overview.top=30/(w/h);overview.bottom=-overview.top;overview.updateProjectionMatrix();}
  const now=Math.max(0,Number(input.activeSeconds)||0),dt=resizeOnly||lastClock===null||lastReset!==input.resetSerial?0:clamp(now-lastClock,0,.1);
  player.position.fromArray(input.position||walker.position);player.facing=input.facing??0;player.speed=input.speed??0;player.grade=input.grade??0;player.windMs=Math.abs(input.wind);player.packKg=input.packKg;player.resetSerial=input.resetSerial??0;player.grounded=input.grounded??true;player.settled=input.settled===true;
  climber.update(player,dt);
  const mode=input.cameraMode==='overview'?'overview':input.cameraMode==='observe'?'observe':'follow',yaw=Number(input.lookYaw)||0;
  const pitch=clamp(.38+(Number(input.lookPitch)||0),8*Math.PI/180,65*Math.PI/180),distance=clamp(Number(input.cameraDistance)||13.8,4,24);
  let camera=perspective;
  if(mode==='overview'){
   // Orthographic horizontal width is always 60m, even in portrait viewports.
   const center=new T.Vector3(0,meta.spawn[1]+9,0),bearing=.22;
   overview.position.copy(center).add(new T.Vector3(Math.sin(bearing)*58,105,Math.cos(bearing)*58));overview.lookAt(center);camera=overview;
  }else{
   const target=player.position.clone().add(new T.Vector3(0,1.08,0));
   // Initial bearing opens the original ice corridor; yaw is a world orbit,
   // matching camera-relative movement without sudden turns with the avatar.
   const bearing=yaw+4.6,wanted=target.clone().add(new T.Vector3(Math.sin(bearing)*Math.cos(pitch),Math.sin(pitch),Math.cos(bearing)*Math.cos(pitch)).multiplyScalar(distance));
   let clear=constrainCamera(target,wanted);
   // Lift within the supported pitch range before accepting a very close wall
   // camera; never move the camera through that wall to retain a fixed distance.
   if(clear.distanceTo(target)<3)for(const lifted of [.85,65*Math.PI/180]){if(lifted<=pitch)continue;const alternate=constrainCamera(target,target.clone().add(new T.Vector3(Math.sin(bearing)*Math.cos(lifted),Math.sin(lifted),Math.cos(bearing)*Math.cos(lifted)).multiplyScalar(distance)));if(alternate.distanceTo(target)>clear.distanceTo(target))clear=alternate;if(clear.distanceTo(target)>=3)break;}
   if(!cameraReady||lastMode!==mode||dt===0)perspective.position.copy(clear);else perspective.position.lerp(clear,1-Math.exp(-dt*5));
   perspective.position.copy(constrainCamera(target,perspective.position));perspective.lookAt(target);cameraReady=true;
  }
  camera.updateMatrixWorld();sky.position.copy(camera.position);
  const light=clamp(Number(input.daylight)||0,0,1);sun.position.copy(player.position).add(new T.Vector3(-25,40,-25));sun.target.position.copy(player.position);sun.target.updateMatrixWorld();sun.intensity=.4+light*2.3;fill.intensity=.3+light*.8;scene.environmentIntensity=.12+light*.2;renderer.toneMappingExposure=.58+light*.42;
  snow.update(dt,player,player.windMs,now,mode!=='overview',perspective);
  // Keep nearby route, boundaries and figures readable in wind; the weather
  // remains spatial but does not erase the map-scale context in overview.
  if(mode==='overview')scene.fog.density=.000065;else scene.fog.density=Math.min(scene.fog.density,.012);
  routeLayer.visible=input.routeHints!==false;areaLayer.visible=mode==='overview'&&input.routeHints!==false;
  renderer.render(scene,camera);
  const progress=Number.isFinite(input.progress)?clamp(input.progress,0,1):progressAt(player.position.x,player.position.z);
  const marks=[0,7,14,21,28,35,42,route.lengthM],returning=input.phase==='returning'||input.phase==='complete';
  const nextDistance=returning?marks.filter(d=>d<progress*route.lengthM-.8).at(-1)??0:marks.find(d=>d>progress*route.lengthM+1)??route.lengthM,p=routeAt(nextDistance).position;
  const guide=new T.Vector3(p[0],p[1]+1.8,p[2]).project(camera);
  const anchors=[['start',route.points[0]],['target',route.points.at(-1)],['self',player.position.toArray()]].map(([id,p])=>{const q=new T.Vector3(p[0],p[1]+(id==='self'?1:2),p[2]).project(camera);return {id,x:q.x,y:q.y,visible:q.z>-1&&q.z<1};});
  Object.assign(stats,{frames:stats.frames+1,progress,speed:player.speed,activeSeconds:now,position:player.position.toArray(),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,cameraMode:mode,camera:camera.position.toArray(),cameraTarget:mode==='overview'?[0,meta.spawn[1]+9,0]:[player.position.x,player.position.y+1.08,player.position.z],anchors,contact:{...climber.stats(),motorGround:true},guide:{x:guide.x,y:guide.y,visible:guide.z>-1&&guide.z<1,distance:Math.hypot(p[0]-player.position.x,p[2]-player.position.z),last:nextDistance===route.lengthM,start:nextDistance===0}});
  canvas.dataset.presentation=JSON.stringify(stats);canvas.dataset.navigationArea=String(navigation.areaM2);canvas.dataset.cameraMode=mode;lastClock=now;lastReset=input.resetSerial;lastMode=mode;
 }
 function routeAt(distance){
  const d=clamp(distance,0,route.lengthM);let i=1;while(i<route.distances.length-1&&route.distances[i]<d)i++;
  const a=route.points[i-1],b=route.points[i],t=(d-route.distances[i-1])/(route.distances[i]-route.distances[i-1]||1);return {position:a.map((v,k)=>v+(b[k]-v)*t),facing:Math.atan2(b[0]-a[0],b[2]-a[2])};
 }
 function progressAt(x,z){let best=Infinity,along=0;for(let i=1;i<route.points.length;i++){const a=route.points[i-1],b=route.points[i],dx=b[0]-a[0],dz=b[2]-a[2],length2=dx*dx+dz*dz;if(length2<1e-9)continue;const t=clamp(((x-a[0])*dx+(z-a[2])*dz)/length2,0,1),distance=Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t);if(distance<best){best=distance;along=route.distances[i-1]+t*(route.distances[i]-route.distances[i-1]);}}return along/route.lengthM;}
 function addRouteAndBoundary(){
  routeLayer=new T.Group();areaLayer=new T.Group();scene.add(routeLayer,areaLayer);
  const ribbon=[],indices=[];let vertex=0;
  for(let d=0;d<route.lengthM-.2;d+=1.1){const a=routeAt(d).position,b=routeAt(Math.min(route.lengthM,d+.7)).position,dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz),rx=-dz/length*.14,rz=dx/length*.14;
   const points=[[a[0]+rx,a[2]+rz],[a[0]-rx,a[2]-rz],[b[0]+rx,b[2]+rz],[b[0]-rx,b[2]-rz]];if(points.some(([x,z])=>floor(x,z)===null))continue;
   for(const [x,z]of points)ribbon.push(x,floor(x,z)+.03,z);indices.push(vertex,vertex+1,vertex+2,vertex+1,vertex+3,vertex+2);vertex+=4;
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ribbon,3));g.setIndex(indices);g.computeVertexNormals();routeLayer.add(ownTree(new T.Mesh(g,new T.MeshBasicMaterial({color:0xc8bea3,transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}))));
  // Only the original ±25m Rapier cuboid perimeter receives physical-looking
  // stakes. Internal raster contours are map references, never pretend fences.
  const poles=[],rope=[];for(let d=-25;d<25;d+=2.5)for(const side of [-1,1])for(const axis of [0,1]){const a=axis?[side*25,d]:[d,side*25],b=axis?[side*25,d+2.5]:[d+2.5,side*25],ay=surface.height(...a),by=surface.height(...b);if(ay===null||by===null)continue;rope.push(a[0],ay+.45,a[1],b[0],by+.45,b[1]);if(d%5===0)poles.push([a[0],ay,a[1]]);}
  const lineGeometry=new T.BufferGeometry();lineGeometry.setAttribute('position',new T.Float32BufferAttribute(rope,3));scene.add(ownTree(new T.LineSegments(lineGeometry,new T.LineBasicMaterial({color:0xa29683,transparent:true,opacity:.5}))));
  const stakes=new T.InstancedMesh(new T.CylinderGeometry(.025,.03,.72,5),new T.MeshStandardMaterial({color:0x786d61,roughness:.95}),poles.length),matrix=new T.Matrix4();poles.forEach((p,i)=>{matrix.makeTranslation(p[0],p[1]+.36,p[2]);stakes.setMatrixAt(i,matrix);});stakes.instanceMatrix.needsUpdate=true;scene.add(ownTree(stakes));
  const area=[],ai=[];let n=0;for(let i=0;i<navigation.cells.length;i++){if(!navigation.cells[i])continue;const x=navigation.origin[0]+(i%navigation.columns)*navigation.step,z=navigation.origin[1]+Math.floor(i/navigation.columns)*navigation.step,points=[[x,z],[x+navigation.step,z],[x,z+navigation.step],[x+navigation.step,z+navigation.step]],hs=points.map(([x,z])=>surface.height(x,z));if(hs.some(y=>y===null))continue;points.forEach(([x,z],j)=>area.push(x,hs[j]+.045,z));ai.push(n,n+2,n+1,n+1,n+2,n+3);n+=4;}
  const ag=new T.BufferGeometry();ag.setAttribute('position',new T.Float32BufferAttribute(area,3));ag.setIndex(ai);areaLayer.add(ownTree(new T.Mesh(ag,new T.MeshBasicMaterial({color:0x90b4bf,transparent:true,opacity:.14,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}))));
  const poleG=new T.CylinderGeometry(.018,.022,1.8,7),poleM=new T.MeshStandardMaterial({color:0x555d58,roughness:.8}),flagM=new T.MeshStandardMaterial({color:0xb57a51,roughness:.96,side:T.DoubleSide}),flagG=new T.PlaneGeometry(.5,.32);
  for(let d=7;d<route.lengthM-3;d+=7){const p=routeAt(d).position,group=new T.Group(),pole=new T.Mesh(poleG,poleM),flag=new T.Mesh(flagG,flagM);pole.position.y=.9;flag.position.set(.26,1.55,0);group.add(pole,flag);group.position.set(p[0],surface.height(p[0],p[2])??p[1],p[2]);group.rotation.y=-.35;scene.add(ownTree(group));}
  for(const [point,color,sides]of [[route.points[0],0xa6b9bd,[-1]],[route.points.at(-1),0xc4ad79,[-1,1]]]){const gate=new T.Group(),material=new T.MeshStandardMaterial({color,roughness:.94,side:T.DoubleSide});for(const side of sides){const pole=new T.Mesh(new T.CylinderGeometry(.026,.03,2.2,8),poleM),flag=new T.Mesh(new T.PlaneGeometry(.55,.4),material);pole.position.set(side*.55,1.1,0);flag.position.set(side*.55+.28,1.94,0);gate.add(pole,flag);}gate.position.set(point[0],surface.height(point[0],point[2])??point[1],point[2]);scene.add(ownTree(gate));}
  stats.routeGuideSegments=indices.length/6;stats.boundaryStakes=poles.length;stats.boundarySource='original Rapier cuboid inner faces ±25m';
 }
 const resize=new ResizeObserver(()=>{if(ready){renderWidth=renderHeight=0;render(true);}});resize.observe(container);
 controller.ready=(async()=>{try{
  emit('loading','正在展开昆布局部冰川…');
  meta=await load.json('scene.json');route=createFieldRoute(meta.route);stats.routeLength=route.lengthM;
  const [p,i,offsets,faces]=await Promise.all(['terrain.positions.bin','terrain.indices.bin','collider.offsets.bin','collider.faces.bin'].map(load.buffer));
  surface=new toolkit.MeasuredSurface(new Float32Array(p),new Uint32Array(i),new Uint32Array(offsets),new Uint32Array(faces));terrain=ownTree(new T.Mesh(toolkit.collisionGeometry(p,i),new T.MeshBasicMaterial({side:T.DoubleSide})));terrain.updateMatrixWorld();
  scene.add(new T.HemisphereLight(0x8dc5ef,0x456779,.3));sun=new T.DirectionalLight(0xfff9ef,2.7);sun.castShadow=!low;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:1,far:110});sun.shadow.bias=-.00002;sun.shadow.normalBias=.025;scene.add(sun,sun.target);fill=new T.DirectionalLight(0xc9e9ff,.8);fill.position.set(15,8,-20);scene.add(fill);
  physical=await toolkit.createEnvironment(scene,renderer,load);
  if(destroyed){release();return false;}
  const cg=toolkit.collisionGeometry(physical.collider.vertices,physical.collider.indices);iceCollision=ownTree(new T.Mesh(cg,new T.MeshBasicMaterial({side:T.DoubleSide})));iceCollision.updateMatrixWorld();
  collision=createFieldCollision(T,surface,cg,{height:2*(FIELD_PHYSICS.radius+FIELD_PHYSICS.halfHeight),limit:25-FIELD_PHYSICS.radius});
  navigation=buildFieldNavigation(collision,meta.spawn,route,{maxSlope:48});floor.navigation=navigation;stats.navigationAreaM2=navigation.areaM2;stats.navigationBasis='support reference only; original Rapier controls movement';stats.navigationStep=navigation.step;
  walker=await createFieldWalker({terrainVertices:new Float32Array(p),terrainIndices:new Uint32Array(i),iceVertices:physical.collider.vertices,iceIndices:physical.collider.indices,spawn:meta.spawn});
  if(destroyed){release();return false;}floor.reset(meta.spawn,0);walker.pause();stats.motor=walker.diagnostics;stats.physics='original Rapier GlacierWalker 0.17.3';
  const [mp,mi,mu,mountainMap,cp,ci,color,iceColor,hdrBytes]=await Promise.all(['mountains.positions.bin','mountains.indices.bin','mountains.uv.bin'].map(load.buffer).concat([load.texture('mountains.jpg'),load.buffer('context.positions.bin'),load.buffer('context.indices.bin'),load.texture('snow-color.jpg'),load.texture('khumbu-seamless-ice.jpg'),load.buffer('alpine-light-web.hdr')]));
  if(destroyed){release();return false;}
  for(const texture of [mountainMap,color,iceColor])texture.colorSpace=T.SRGBColorSpace;for(const texture of [color,iceColor])texture.wrapS=texture.wrapT=T.RepeatWrapping;
  const contextGeometry=toolkit.geometry(cp,ci);contextGeometry.setAttribute('cavity',new T.BufferAttribute(new Float32Array(contextGeometry.attributes.position.count).fill(1),1));scene.add(ownTree(new T.Mesh(contextGeometry,toolkit.iceMaterial({color,iceColor}))));scene.add(ownTree(new T.Mesh(toolkit.geometry(mp,mi,mu),toolkit.createOriginalMountainMaterial(mountainMap))));
  const hdrData=toolkit.parseHDR(hdrBytes),hdr=new T.DataTexture(hdrData.data,hdrData.width,hdrData.height,T.RGBAFormat,hdrData.type);hdr.colorSpace=T.LinearSRGBColorSpace;hdr.needsUpdate=true;const pmrem=new T.PMREMGenerator(renderer),environment=pmrem.fromEquirectangular(hdr);owned.targets.add(environment);scene.environment=environment.texture;pmrem.dispose();hdr.dispose();
  sky=ownTree(new T.Mesh(new T.SphereGeometry(26000,24,12),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color('#064579')},bottom:{value:new T.Color('#91bbcf')}},vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 dir;uniform vec3 top;uniform vec3 bottom;void main(){float h=normalize(dir).y;gl_FragColor=vec4(mix(bottom,top,pow(max(0.,h),.55)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'})));scene.add(sky);
  addRouteAndBoundary();
  climber=await loadClimber(scene,floor,{snowAt:()=>false,posture:'loaded-walk'});
  if(destroyed){release();return false;}
  snow=createWindSnow(scene,floor);ownTree(scene);let textureBytes=0;for(const t of owned.textures){if(t.image?.width&&t.image?.height)textureBytes+=t.image.width*t.image.height*4*(t.generateMipmaps?4/3:1);}stats.estimatedTextureBytes=Math.round(textureBytes);stats.textureSizeCap=low?2048:4096;stats.resourceCounts=Object.fromEntries(Object.entries(owned).map(([key,set])=>[key,set.size]));
  ready=true;render();emit('ready','昆布局部冰川已就绪');return true;
 }catch(error){if(!destroyed){ready=false;emit('error',error.name==='AbortError'?'冰川载入已取消':error.message);}abort.abort();release();return false;}})();
 return controller;
}
