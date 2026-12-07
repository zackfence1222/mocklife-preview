import {geometryURL,geometryBytes} from './packed-field-geometry.mjs';
import {solarGeometry} from './alpine-solar-field.mjs?build=everest-interaction-20261109-f4';
import {createClothingState} from './alpine-clothing-state.mjs?build=everest-interaction-20261109-f4';
import {createWallFootholdGeometry,registerWallFootholdPath,deriveWallFootholdOptions,createFootholdDisplay} from './alpine-wall-footholds.mjs?build=khumbu-finite-20261110';
import {createFootSurface} from './passage-foot-contact.mjs?build=everest-required-passages-v1';
import {applyMountainLight,mountainLightUniforms,syncMountainLight} from './passage-surface-light.mjs?build=everest-required-passages-v1';
import {applyCrossingSurface} from './passage-landform-surface.mjs?build=everest-required-passages-v1';
import {makeRegionalRidges} from './field-lab-regional-ridges.mjs?build=alpine-field-20261105-r5';
import {createKhumbuAtmosphere} from './khumbu-atmosphere.mjs';
import {makeKhumbuShelter} from './khumbu-camp.mjs';
import {closeContactEdges} from './khumbu-contact-edges.mjs';
import {makeKhumbuMassif,blendContactIntoMassif,contactBindings,splitContact} from './khumbu-massif.mjs?build=khumbu-k4';
import {createTideBridgeAtmosphere} from './field-lab-tide-bridge-atmosphere.mjs?build=alpine-field-20261105-r5';
// Full historical south-col exercise. Physics owns XYZ; the host owns resources,
// journey phase, saves, input lifetime and the single render scheduler.
import {createSnowFieldToolkit} from './snow-field-geometry.mjs?build=khumbu-stride-31';
import {createJourneyClimberLoader,normalizeJourneyLoadout} from './alpine-expedition-climber.mjs?build=khumbu-stride-31';
import {createJourneyQueries,createJourneyDressing} from './passage-everest-journey-geometry.mjs?build=everest-required-passages-v1';
import {createJourneyWalker} from './everest-journey-physics.mjs?build=khumbu-stride-31';
import {createBridgeRigging} from './passage-everest-bridge-rigging.mjs?build=everest-required-passages-v1';
import {createJourneyNavigation,shouldRefreshJourneyNavigation} from './passage-field-lab-mandatory-navigation.mjs?build=everest-required-passages-v1';
import {createChallengeGeometry,combineColliders,nearestChallengePath,challengeLocal} from './passage-everest-journey-challenges.mjs?build=everest-required-passages-v1';
import {JOURNEY_CAMERA_DEFAULTS,JOURNEY_CAMERA_FRAME,JOURNEY_CAMERA_FRAME_VERSION,JOURNEY_CAMERA_LEGACY_FRAME_VERSION,JOURNEY_ROUTE_FLAG_INTERVAL_M,journeyCameraBasis,journeyRecommendedCamera,journeyProjectionStatus,journeyOrbitFrame,journeyOrbitBlend,createJourneyCameraCollision,journeyRelativeBearing} from './passage-everest-journey-camera.mjs?build=everest-required-passages-v1';
import {journeyLighting,journeyWeatherFlow,journeyTerrainShader,JOURNEY_TERRAIN_MICRO_RELIEF_M,JOURNEY_ROCK_MATERIAL_RELIEF_M,createJourneyIceMaterial,createJourneyHeadlamp,createGroundSpindrift,createJourneyFlag,createJourneySafetyLine,createTentAppearance} from './passage-field-lab-everest-journey-presentation.mjs?build=south-col-metric-29';
const base=new URL('./assets/',import.meta.url);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/**
 * step({x,y,speedMps,externalVelocity:{x,z}}, dt) consumes camera-relative input.
 * moveWorld({dx,dz},dt) consumes explicit world displacement in game metres.
 * update(view/environment) draws one frame; it never advances resources/motor.
 * Source station, game station, actual cumulative distance and altitude differ.
 */
export async function mountEverestJourneyField(container,{onState,lowPower,qaCapture=false,loadout,savedContent}={}){
 const frozenLoadout=normalizeJourneyLoadout(loadout);
 const [T,bvh,{GLTFLoader},{createClimberEquipment},{createSnowFootprints},{applyClimberFinish},{createTrekkingArmRig}]=await Promise.all([
  import('./assets/snow-trek-pr7/vendor/three.module.js'),import('./assets/snow-trek-pr7/vendor/mesh-bvh.js'),
  import('./assets/snow-trek-pr7/vendor/loaders/GLTFLoader.js'),import('./assets/snow-trek-pr7/photo-patch/climber-equipment.js'),
  import('./alpine-session-footprints.mjs?build=everest-interaction-20261109-f4'),import('./assets/snow-trek-pr7/photo-patch/climber-finish.js'),import('./assets/snow-trek-pr7/photo-patch/trekking-arm-rig.js'),
 ]);
 T.BufferGeometry.prototype.computeBoundsTree=bvh.computeBoundsTree;
 T.BufferGeometry.prototype.disposeBoundsTree=bvh.disposeBoundsTree;
 T.Mesh.prototype.raycast=bvh.acceleratedRaycast;
 let footSurface=null,trackPool=null,contactLight=1,canStamp=false,footholdData=null,footholdDisplay=null,clothing=null,lastTrackTime=-1,lastTrackSide=-1;
 const toolkit=createSnowFieldToolkit(T),loadClimber=createJourneyClimberLoader(T,{GLTFLoader,createClimberEquipment,applyClimberFinish,createTrekkingArmRig,
  createSnowFootprints(){return {stamp:()=>false,update(){},clear(){},setVisible(){},stats:()=>({mode:'session-owned'}),dispose(){}};}});
 const low=typeof lowPower==='boolean'?lowPower:globalThis.matchMedia?.('(pointer:coarse)').matches||container.getBoundingClientRect().width<=700||(navigator.hardwareConcurrency||4)<=4;
 const renderer=new T.WebGLRenderer({antialias:!low,alpha:false,preserveDrawingBuffer:qaCapture,powerPreference:'default'});
 renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio||1,low?1.25:1.5));
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.shadowMap.enabled=!low;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const canvas=renderer.domElement;canvas.style.cssText='width:100%;height:100%;display:block;touch-action:none';
 canvas.setAttribute('role','img');canvas.setAttribute('aria-label','南坳历史路线的连续三维缩编演练场');container.append(canvas);
 const scene=new T.Scene();scene.background=new T.Color(0x93b5c8);
 const atmosphere=createKhumbuAtmosphere(T);
 const contactBlend=contactBindings(T,atmosphere);let contactTiles=null,campShelters=null;
 const camera=new T.PerspectiveCamera(JOURNEY_CAMERA_FRAME.fovDegrees,1,.08,2400),overview=new T.OrthographicCamera(-100,100,100,-100,.1,2400);
 const abort=new AbortController(),geometries=new Set(),materials=new Set(),textures=new Set(),bitmaps=new Set(),targets=new Set(),skeletons=new Set();
 let destroyed=false,failed=false,retired=false,paused=true,ready=false,manifest,queries,walker,climber,pendingClimberOwner,snow,protection,headlamp,terrain,routeLayer,routeTrace,sky,sun,fill,skyLight;
 let lastDiagnosticAt=-Infinity,bridgeAtmosphere=null;
 let width=0,height=0,lastTime=null,cameraReady=false,lastMode='',lastMotor=null,distanceM=0,distance3dM=0,climbDistanceM=0,facing=0,speedMps=0,grade=0,resetSerial=0;
 const view={...JOURNEY_CAMERA_DEFAULTS,activeSeconds:0,routeHints:true,wind:4,daylight:1,packKg:10,settled:false};
 const stats={state:'loading',contentVersion:null,quality:low?'balanced':'detailed',downloadBytes:0,frames:0,drawCalls:0,triangles:0,physicsWorlds:0};
 const player={position:new T.Vector3(),facing:0,speed:0,grade:0,grounded:true,resetSerial:0};
 const cameraObstacles=[],flags=[],cameraBases=new Map(),cameraCollision=createJourneyCameraCollision(T,cameraObstacles,ground);
 let journeyNavigation=null,navigationPlan=null,navigationOrigin=null,navigationKey='',lastNavigationPlanAt=-Infinity,currentCamera=camera,overviewLayer,overviewPlayer,overviewArrow,waypointRing;
 function own(root){const characterOwner=climber||pendingClimberOwner;root?.traverse(o=>{if(o.geometry&&!characterOwner?.ownsGeometry(o.geometry))geometries.add(o.geometry);if(o.skeleton)skeletons.add(o.skeleton);for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){if(!characterOwner?.ownsMaterial(m))materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}if(o.shadow?.map)targets.add(o.shadow.map);});return root;}
 function emit(state,message=''){stats.state=state;onState?.({state,message,stats:{...stats}});}
 async function bytes(name){const url=geometryURL(name,base),response=await fetch(url,{signal:abort.signal,cache:'force-cache'});if(!response.ok)throw Error(`路线资源未载入：${name}（${response.status}）`);const data=await response.arrayBuffer();stats.downloadBytes+=data.byteLength;if(destroyed||failed||retired)throw new DOMException('已离开场景','AbortError');return geometryBytes(url,data);}
 async function json(name){return JSON.parse(new TextDecoder().decode(await bytes(name)));}
 async function texture(name,isData=false){
  let bitmap=await createImageBitmap(new Blob([await bytes(name)]),{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:isData?'none':'default'});
  const cap=low?2048:4096;if(Math.max(bitmap.width,bitmap.height)>cap){const previous=bitmap,ratio=cap/Math.max(bitmap.width,bitmap.height);try{bitmap=await createImageBitmap(previous,{resizeWidth:Math.round(previous.width*ratio),resizeHeight:Math.round(previous.height*ratio),resizeQuality:'high',imageOrientation:'none'});}finally{previous.close();}}
  if(destroyed||failed||retired){bitmap.close();throw new DOMException('已离开场景','AbortError');}
  bitmaps.add(bitmap);const t=new T.Texture(bitmap);t.flipY=false;t.colorSpace=isData?T.NoColorSpace:T.SRGBColorSpace;t.needsUpdate=true;t.anisotropy=low?2:4;textures.add(t);return t;
 }
 function release(){
  clothing?.destroy();clothing=null;footholdDisplay?.destroy();footholdDisplay=null;
  if(trackPool){const mesh=scene.getObjectByName('SnowFootprints');if(mesh){geometries.delete(mesh.geometry);materials.delete(mesh.material);}
   trackPool.dispose();trackPool=null;}footSurface?.dispose();footSurface=null;
  walker?.dispose();walker=null;(climber||pendingClimberOwner)?.destroy();own(scene);for(const g of geometries){g.disposeBoundsTree?.();g.dispose();}for(const m of materials)m.dispose();for(const s of skeletons)s.dispose();for(const t of textures)t.dispose();for(const b of bitmaps)b.close();for(const t of targets)t.dispose();
  for(const set of [geometries,materials,textures,bitmaps,targets,skeletons])set.clear();scene.clear();cameraObstacles.length=flags.length=0;cameraBases.clear();climber=pendingClimberOwner=snow=protection=headlamp=terrain=sky=routeLayer=routeTrace=skyLight=null;stats.physicsWorlds=0;
  if(!retired){retired=true;renderer.renderLists.dispose();renderer.dispose();renderer.forceContextLoss();}
  journeyNavigation=navigationPlan=navigationOrigin=overviewLayer=overviewPlayer=overviewArrow=waypointRing=null;
 }
 function ground(x,z){return queries?.ground(x,z)??null;}
 function state(extra={}){
  if(!ready||!walker)return {ready:false,paused,contentVersion:manifest?.contentVersion,...extra};
  const position=walker.position;
  return {ready:true,paused,contentVersion:manifest.contentVersion,routeId:manifest.routeId,position,facing,speedMps,grade,grounded:lastMotor.grounded,contacts:lastMotor.contacts,blocked:lastMotor.blocked,droppedTime:lastMotor.droppedTime,movementMode:view.movementMode||'walk',surfaceKind:footSurface?.label(position[0],position[2])||'unknown',distanceM,distance3dM,cameraHeading:cameraHeading(),...queries.locate(position),...extra};
 }
 function cameraHeading(){return initialBearing()+Math.PI+(Number(view.lookYaw)||0);}
 function cameraBasis(){return cameraBases.get(view.frameVersion)||journeyCameraBasis(manifest,view.frameVersion);}
 function initialBearing(){return cameraBasis().orbitYaw;}
 function moveWorld({dx=0,dy=0,dz=0,movementMode='walk'}={},dt){
  if(!ready||!walker||paused)return state({movedM:0});
  if(dy!==0&&movementMode!=='climb')throw Error('竖直受控位移必须声明climb模式');
  if(!['walk','climb'].includes(movementMode))throw Error('未知人物运动模式');
  view.movementMode=movementMode;const before=walker.position;lastMotor=movementMode==='climb'?walker.moveControlled(dx,dy,dz,dt):walker.move(dx,dz,dt);const p=lastMotor.position,movedM=Math.hypot(p[0]-before[0],p[2]-before[2]);
  speedMps=dt>0&&dt<=.1?movedM/dt:0;grade=movedM>.0005?(p[1]-before[1])/movedM:0;distanceM+=movedM;distance3dM+=Math.hypot(p[0]-before[0],p[1]-before[1],p[2]-before[2]);if(movedM>.0005)facing=Math.atan2(p[0]-before[0],p[2]-before[2]);
  if(movementMode==='climb')climbDistanceM+=Math.hypot(p[0]-before[0],p[1]-before[1],p[2]-before[2]);
  return state({movedM,blocked:lastMotor.blocked,droppedTime:lastMotor.droppedTime,worldDisplacement:[p[0]-before[0],p[1]-before[1],p[2]-before[2]]});
 }
 function step({x=0,y=0,speedMps:requestedSpeed=0,externalVelocity={x:0,z:0}}={},dt){
  const magnitude=Math.hypot(x,y),factor=magnitude>1?1/magnitude:1,heading=cameraHeading(),fx=Math.sin(heading),fz=Math.cos(heading),speed=Math.max(0,Number(requestedSpeed)||0);
  const moving=magnitude>=.12&&view.cameraMode!=='overview',vx=(moving?(-fz*x+fx*y)*factor*speed:0)+(Number(externalVelocity.x)||0),vz=(moving?(fx*x+fz*y)*factor*speed:0)+(Number(externalVelocity.z)||0);
  return moveWorld({dx:vx*dt,dz:vz*dt},dt);
 }
 function restorePose(snapshot){
  if(!ready)throw Error('路线尚未就绪');if(snapshot.contentVersion!==manifest.contentVersion||snapshot.routeId!==manifest.routeId)throw Error('存档路线或场景版本不同，不能静默迁移位置');
  const p=snapshot.position;if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)||ground(p[0],p[2])===null)throw Error('存档位置不在当前DEM范围');
  const challenge=manifest.challenges.find(c=>c.id===snapshot.challengeId),local=challenge&&challengeLocal(challenge,p[0],p[2]),near=challenge&&nearestChallengePath(challenge,p);
  const ropeRestore=snapshot.movementMode==='climb'&&snapshot.supportConstraint==='rope'&&challenge?.kind==='wall'&&near.distanceM<.6;
  const belayRestore=snapshot.movementMode==='climb'&&snapshot.supportConstraint==='belay'&&challenge&&near.distanceM<=3.5&&local.v>=-2&&local.v<=challenge.lengthM+2&&Math.abs(local.u)<=challenge.widthM/2+2.5;
  if(Math.abs(p[1]-ground(p[0],p[2]))>2&&!ropeRestore&&!belayRestore)throw Error('存档位置缺少可恢复的支持面或本挑战挂绳约束');
  view.movementMode=ropeRestore||belayRestore?'climb':'walk';
  lastMotor=walker.reset(p,{settle:false});distanceM=Math.max(0,Number(snapshot.distanceM)||0);distance3dM=Math.max(distanceM,Number(snapshot.distance3dM)||distanceM);facing=Number(snapshot.facing)||0;speedMps=grade=0;resetSerial++;cameraReady=false;lastTime=null;return state();
 }
 const ray=new T.Raycaster(),direction=new T.Vector3();ray.firstHitOnly=true;
 function projectAnchor(point,current){
  const projected=point.clone().project(current),inFrustum=journeyProjectionStatus(projected).inFrustum;
  let occluded=null;
  if(inFrustum){
   direction.copy(point).sub(current.position);const length=direction.length();direction.normalize();ray.set(current.position,direction);ray.far=Math.max(0,length-.08);
   occluded=cameraObstacles.some(mesh=>ray.intersectObject(mesh,false).length>0);
  }
  return journeyProjectionStatus(projected,occluded);
 }
 function projectWorld(position,{heightOffsetM=0,map=false}={}){
  if(!ready)return null;if(!Array.isArray(position)||position.length!==3||!position.every(Number.isFinite)||!Number.isFinite(heightOffsetM))throw Error('投影须为有限世界XYZ/米');const point=new T.Vector3(...position);point.y+=heightOffsetM;const projection=point.clone().project(currentCamera),forward=currentCamera.getWorldDirection(new T.Vector3());forward.y=0;if(forward.lengthSq()<1e-8)forward.set(0,0,-1);forward.normalize();const relativeBearingRadians=journeyRelativeBearing(player.position.toArray(),point.toArray(),forward.toArray()),behind=point.clone().applyMatrix4(currentCamera.matrixWorldInverse).z>0;
  const status=map?journeyProjectionStatus(projection,false):projectAnchor(point,currentCamera);
  return {...status,behind,pixelX:(projection.x+1)*width/2,pixelY:(1-projection.y)*height/2,relativeBearingRadians};
 }
 const minimapForward=new T.Vector3();let lastMapAzimuth=0;
 function updateNavigation(){
  if(!journeyNavigation)return;
  if(view.navigationContext?.finished){stats.navigation=null;waypointRing.visible=false;overviewLayer.visible=false;return;}
  const p=walker.position,context=view.navigationContext||{},key=JSON.stringify(context);
  const navigationNow=Number(view.activeSeconds)||0;
  if(shouldRefreshJourneyNavigation({position:p,origin:navigationOrigin,plan:navigationPlan,contextChanged:key!==navigationKey,activeSeconds:navigationNow,lastPlanSeconds:lastNavigationPlanAt,blocked:lastMotor?.blocked})){navigationPlan=journeyNavigation.plan(p,context);navigationOrigin=p.slice();navigationKey=key;lastNavigationPlanAt=navigationNow;}
  const target=navigationPlan.target,projected=target?projectWorld(target.position,{heightOffsetM:.7}):null;
  currentCamera.getWorldDirection(minimapForward);
  if(Math.hypot(minimapForward.x,minimapForward.z)>1e-4)lastMapAzimuth=Math.atan2(minimapForward.x,-minimapForward.z);
  const navigation={...navigationPlan,target:target?{...target,distanceM:Math.hypot(target.position[0]-p[0],target.position[2]-p[2]),screen:projected,relativeBearingRadians:projected.relativeBearingRadians}:null,player:{position:p.slice(),facing,screen:projectWorld(p,{map:true})},map:{viewAzimuthRad:lastMapAzimuth,camps:manifest.camps.map(c=>({id:c.id,name:c.name,position:c.position,screen:projectWorld(c.position,{map:true})})),direction:view.navigationContext?.direction||'outbound'}};
  stats.navigation=navigation;stats.navigationLandmark=navigation.target;
  waypointRing.visible=view.cameraMode!=='overview'&&view.routeHints!==false&&!view.summitFraming&&target?.walkable===true&&Math.hypot(target.position[0]-p[0],target.position[2]-p[2])>.9;if(waypointRing.visible)waypointRing.position.set(target.position[0],target.position[1]+.06,target.position[2]);
  overviewLayer.visible=view.cameraMode==='overview';overviewPlayer.position.set(p[0],p[1]+2,p[2]);overviewArrow.position.copy(overviewPlayer.position);overviewArrow.rotation.y=facing;
 }
 let ridges=null,ridgeJob=null,groundLight=null,massif=null,massifJob=null;
 function loadMassif(source,positions){
  massifJob=makeKhumbuMassif(T,{manifest,source,positions,contactHeight:queries.terrainHeight,atmosphere,shared:contactBlend,json,bytes,texture,alive:()=>!destroyed&&!retired&&!failed})
    .then(result=>{
      if(!result||destroyed||retired||failed)return;
      massif=result;scene.add(own(massif.group));contactTiles=splitContact(T,terrain);scene.add(own(contactTiles.group));
      stats.massif={source:'khumbu-massif-2',levels:massif.registrations};
      if(ready)draw(true);
    }).catch(error=>{
      if(!destroyed&&!failed&&!retired){stats.massif={source:'archived regional relief',reason:error.message};warmRidges();}
    });
  return massifJob;
 }
 function warmRidges(){
  if(ridgeJob)return ridgeJob;
  ridgeJob=Promise.all([json('journey/himalaya-relief.json'),bytes('journey/himalaya-relief.u16'),texture('journey/himalaya-terra.webp')]).then(([meta,heights,imagery])=>{
   if(destroyed||retired||failed)return; ridges=own(makeRegionalRidges(T,meta,heights,imagery));scene.add(ridges);
   stats.regionalRelief={bytes:heights.byteLength,triangles:ridges.geometry.index.count/3,active:true};if(ready)draw(true);
  }).catch(()=>{stats.regionalRelief={active:false};});
  return ridgeJob;
 }
 function draw(force=false){
  if(!ready||destroyed||document.hidden||paused&&!force)return;
  const rect=container.getBoundingClientRect(),w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));
  if(w!==width||h!==height){width=w;height=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  const clock=Math.max(0,Number(view.activeSeconds)||0),dt=force||lastTime===null?0:clamp(clock-lastTime,0,.1),p=walker.position;
  const contactSite=view.movementMode==='climb'?(manifest.challenges.find(c=>c.id===view.climbPose?.challengeId)||queries.locate(p).nearbyChallenge):null;
  const flow=journeyWeatherFlow(view.weatherFlow);
  const light={...journeyLighting(view),...solarGeometry(view)};
  canStamp=!paused&&dt>0&&lastMotor.grounded&&view.movementMode!=='climb'&&view.cameraMode!=='overview';
  contactLight=clamp((light.sunIntensity+.09)/2.15,.05,1);
  player.position.fromArray(p);Object.assign(player,{facing:contactSite?.facing??facing,speed:speedMps,grade,grounded:lastMotor.grounded,windMs:flow.speedMps,weatherFlow:view.weatherFlow,packKg:view.packKg,resetSerial,settled:view.settled===true,movementMode:view.movementMode,climbPose:view.climbPose,climbDistanceM,posture:view.posture,bridgeBalance:view.bridgeBalance});player.contactLight=contactLight;climber.update(player,dt);clothing?.update(view);
  if(trackPool){for(const t of view.sessionTracks||[])if(t.time>lastTrackTime||t.time===lastTrackTime&&t.side!==lastTrackSide){const side=t.side?1:-1;trackPool.stamp({x:t.position[0]+Math.cos(t.facing)*side*.09,z:t.position[2]-Math.sin(t.facing)*side*.09,forward:{x:Math.sin(t.facing),z:Math.cos(t.facing)},side:t.side?'Left':'Right',windMs:0});lastTrackTime=t.time;lastTrackSide=t.side;}trackPool.update(dt);}
  footholdDisplay?.setCandidates(view.wallFootholdOptions||[],{selectedId:view.wallFootholdSelectedId,visible:!paused});
  const attachments=climber.getAttachmentAnchors(),waist=view.safetyLine&&attachments?.harness?new T.Vector3(...attachments.harness.position):null;protection.update(view.safetyLine,waist);
  const mode=view.cameraMode==='overview'?'overview':'follow',yaw=initialBearing()+(Number(view.lookYaw)||0),pitch=clamp(JOURNEY_CAMERA_FRAME.basePitchRadians+(Number(view.lookPitch)||0),JOURNEY_CAMERA_FRAME.minPitchRadians,JOURNEY_CAMERA_FRAME.maxPitchRadians),distance=clamp(Number(view.cameraDistance)||JOURNEY_CAMERA_DEFAULTS.cameraDistance,4,24);
  let current=camera;
  if(mode==='overview'){
   const points=[...manifest.route.points,p],xs=points.map(p=>p[0]),zs=points.map(p=>p[2]),ys=points.map(p=>p[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2;
   const usableWidth=Math.max(80,w-48),usableHeight=Math.max(100,h-200),metresPerPixel=Math.max((Math.max(...xs)-Math.min(...xs)+12)/usableWidth,(Math.max(...zs)-Math.min(...zs)+12)/usableHeight),range=metresPerPixel*w;overview.left=-range/2;overview.right=range/2;overview.top=range/(2*w/h);overview.bottom=-overview.top;overview.updateProjectionMatrix();overview.position.set(cx,Math.max(...ys)+300,cz+1);overview.lookAt(cx,0,cz);current=overview;
  }else{
   const orbit=journeyOrbitFrame(p,yaw,pitch,distance),solution=cameraCollision.solve(new T.Vector3(...orbit.target),yaw,pitch,distance),target=solution.target;
   let next=solution.position;
   if(cameraReady&&dt>0&&lastMode===mode){const previous=camera.position.clone().sub(target),wanted=next.clone().sub(target);next=target.clone().add(new T.Vector3(...journeyOrbitBlend(previous.toArray(),wanted.toArray(),1-Math.exp(-dt*5))));next=cameraCollision.clear(target,next);if(next.distanceTo(target)<JOURNEY_CAMERA_FRAME.minArmM)next=solution.position;}
   // A third-person camera cleared to the chest can still lose both boots behind a snow lip.
   // Sample the actual support under the sightline. Lift or shorten the arm in the same
   // azimuth, preserving the player’s chosen direction, even after a summit takeover.
   if(view.movementMode!=='climb'){
    const floorSight=p[1]+.23;
    let rise=0;
    for(let j=1;j<15;j++){
     const t=j/15,xx=p[0]+(next.x-p[0])*t,zz=p[2]+(next.z-p[2])*t,land=ground(xx,zz);
     if(Number.isFinite(land))rise=Math.max(rise,(land+.09-(floorSight+t*(next.y-floorSight)))/t);
    }
    if(rise>.015){const wanted=next.clone();wanted.y+=Math.min(4.2,rise+.08);next=cameraCollision.clear(target,wanted);}
   }
   camera.position.copy(next);camera.lookAt(target);cameraReady=true;stats.cameraCollision={armM:camera.position.distanceTo(target),minimumArmM:JOURNEY_CAMERA_FRAME.minArmM,limited:solution.limited,resolvedPitch:solution.resolvedPitch,targetLiftM:solution.targetLiftM,target:target.toArray()};
   // Reframe the physical orbit in the portrait viewport. Its position, ground
   // clearance, viewing direction, environment and the player stay in the field.
   const composition=view.summitFraming;
   if(composition&&[composition.x,composition.y,composition.fov].every(Number.isFinite)){
    camera.fov=clamp(composition.fov,50,JOURNEY_CAMERA_FRAME.fovDegrees);
    camera.setViewOffset(w,h,clamp(composition.x,-.22,.22)*w,clamp(composition.y,-.2,.2)*h,w,h);
   }else if(camera.view?.enabled||camera.fov!==JOURNEY_CAMERA_FRAME.fovDegrees){
    camera.fov=JOURNEY_CAMERA_FRAME.fovDegrees;camera.clearViewOffset();
   }
  }
  current.updateMatrixWorld();currentCamera=current;sky.position.copy(current.position);
  atmosphere.update(view,light,flow.speedMps);
  const sunDirection=new T.Vector3(Math.sin(light.sunAzimuth)*Math.cos(light.sunAltitude),Math.sin(light.sunAltitude),Math.cos(light.sunAzimuth)*Math.cos(light.sunAltitude));
  syncMountainLight(groundLight,light);const lampAdapt=light.night?1:light.twilight?.22:1;climber.setHeadlamp?.(light.headlampStrength);headlamp.update(attachments,{...light,headlampIntensityCd:light.headlampIntensityCd*lampAdapt});
  sun.position.copy(player.position).addScaledVector(sunDirection,70);sun.target.position.copy(player.position);sun.target.updateMatrixWorld();sun.intensity=light.sunIntensity;sun.color.set(light.sunColor);
  skyLight.intensity=light.skyIntensity*(light.night?1:1.16);skyLight.color.set(light.night?'#637d99':'#c8dffd');skyLight.groundColor.set('#a4b4bb').multiplyScalar(light.snowBounceIntensity/light.skyIntensity);
  fill.position.copy(player.position).add(new T.Vector3(-sunDirection.x*25,16,-sunDirection.z*25));fill.target.position.copy(player.position);fill.target.updateMatrixWorld();fill.intensity=light.fillIntensity;
  scene.environmentIntensity=light.environmentIntensity;renderer.toneMappingExposure=light.exposure;
  bridgeAtmosphere?.update(view.bridgeSignal,view.weatherFlow,clock,mode!=='overview');snow.update(dt,player,view.weatherFlow,clock,mode!=='overview');for(const flag of flags)flag.update(view.weatherFlow,clock);scene.fog.color.set(light.skyHorizon);scene.fog.density=mode==='overview'?.00004:light.fogDensity;
  const fieldView=mode!=='overview';campShelters?.userData.observe(p[0],p[2]);
  contactBlend.khumbuReady.value=massif&&fieldView?1:0;
  contactBlend.khumbuWalker.value.set(p[0],p[2]);
  if(massif){massif.group.visible=fieldView;massif.update(p[0],p[2],contactBlend);contactTiles.update(p[0],p[2],fieldView,contactBlend.kReach.value);}
  if(ridges){ridges.visible=fieldView&&!massif;if(ridges.visible)ridges.applyDaylight({...light,sunIntensity:light.night?.15:Math.max(.78,light.sunIntensity)});}
  routeLayer.visible=view.routeHints!==false;
  // A marker between the camera and the backpack must not occupy the player's silhouette.
  if(mode!=='overview'&&routeLayer.visible){
   const ax=camera.position.x,az=camera.position.z,dx=player.position.x-ax,dz=player.position.z-az,len=dx*dx+dz*dz;
   for(const flag of routeLayer.children){
    if(!flag.userData.trailMarker)continue;
    const x=flag.position.x-ax,z=flag.position.z-az,t=(x*dx+z*dz)/(len||1);
    flag.visible=!(t>0 && t<1.04 && Math.hypot(x-t*dx,z-t*dz)<.63);
   }
  }
  routeTrace.material.opacity=mode==='overview'?.42:.12;updateNavigation();renderer.render(scene,current);
  lastTime=clock;lastMode=mode;stats.frames++;
  // Camp occlusion probes and serialized inspection data are for QA. The
  // player's navigation, controls and renderer above still run every tick.
  const now=performance.now();
  if(!force&&!qaCapture&&now-lastDiagnosticAt<250)return;
  lastDiagnosticAt=now;
  const anchors=manifest.camps.map(c=>({id:c.id,name:c.name,...projectAnchor(new T.Vector3(...c.position).add(new T.Vector3(0,1.45,0)),current)}));
  const navigationLandmark=stats.navigationLandmark;
  const contact=climber.stats();contact.substrate=footSurface?.label(p[0],p[2]);Object.assign(stats,{drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,camera:current.position.toArray(),cameraFrameVersion:view.frameVersion,cameraMode:mode,cameraPitch: pitch,cameraDistance:distance,cameraFov:camera.fov,position:p,anchors,navigationLandmark,contact,appearanceStatus:contact.appearance?'applied':'legacy',appliedSlots:contact.appearance?.slots||null,motor:walker.diagnostics,lighting:light,spindrift:snow.stats(),bridgeAtmosphere:bridgeAtmosphere?.stats(),weatherFlow:flow,safetyLine:protection.stats(),headlamp:headlamp.stats()});
  canvas.dataset.presentation=JSON.stringify({...state(),...stats});
 }
 function alongCrossing(station){return manifest.challenges.some(c=>station>=c.gameRangeM[0]-.25&&station<=c.gameRangeM[1]+.25);}
 function addRoute(){
  routeLayer=new T.Group();scene.add(routeLayer);const positions=[];
  for(let d=.4;d<manifest.route.lengthM;d+=.4){if(alongCrossing(d)||alongCrossing(d-.4))continue;for(const s of [d-.4,d]){const p=queries.routeAt(s).position;positions.push(p[0],p[1]+.025,p[2]);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));routeTrace=new T.LineSegments(g,new T.LineBasicMaterial({color:0x9e947c,transparent:true,opacity:.12,depthWrite:false}));routeLayer.add(routeTrace);
  const poleGeometry=new T.CylinderGeometry(.018,.024,1.7,6),poleMaterial=new T.MeshStandardMaterial({color:0x666c69,roughness:.9});
  for(let d=0;d<=manifest.route.lengthM;d+=JOURNEY_ROUTE_FLAG_INTERVAL_M){if(manifest.challenges.some(c=>d>=c.gameRangeM[0]-9&&d<=c.gameRangeM[1]+7))continue;const p=queries.routeAt(d),group=new T.Group(),pole=new T.Mesh(poleGeometry,poleMaterial);pole.position.y=.85;group.add(pole);group.position.fromArray(p.position);const dx=Math.cos(p.facing),dz=-Math.sin(p.facing),baseY=ground(p.position[0],p.position[2]);
   const flank=[1.45,-1.45].map(offset=>[p.position[0]+dx*offset,p.position[2]+dz*offset])
    .find(([x,z])=>Number.isFinite(ground(x,z))&&Math.abs(ground(x,z)-baseY)<.7);
   if(!flank)continue;
   group.position.set(flank[0],ground(...flank),flank[1]);group.userData.trailMarker=true;group.rotation.y=p.facing;flags.push(createJourneyFlag(T,{width:.36,height:.24,color:0xcbb77e,parent:group,phase:d*.7}));routeLayer.add(group);}
  for (const camp of manifest.camps) {
   const isSummit = camp.kind === 'summit';
   if (!isSummit && manifest.challenges.some(site => Math.abs(site.gameRangeM[1] - camp.gameStationM) < 3)) continue;
   const marker = new T.Group();
   marker.position.fromArray(camp.position);
   if (isSummit) {
    // Plant the pennant beyond and beside the arrival area so the climber can look back unobstructed.
    const forward = Math.sin(camp.facing), side = Math.cos(camp.facing);
    marker.position.x += 1.8 * forward + 1.5 * side;
    marker.position.z += 1.8 * side - 1.5 * forward;
    marker.position.y = ground(marker.position.x, marker.position.z);
    marker.userData.trailMarker = true;
   }
   const pole = new T.Mesh(poleGeometry, poleMaterial);
   pole.position.y = .85;
   marker.add(pole);
   flags.push(createJourneyFlag(T, {width: .52, height: .34, color: isSummit ? 0xc1ae83 : 0x98acb4,
    parent: marker, phase: camp.gameStationM * .7}));
   routeLayer.add(marker);
  }
  own(routeLayer);
  overviewLayer=new T.Group();scene.add(overviewLayer);const ribbon=[],ribbonOutline=[],ribbonIndices=[];
  manifest.route.points.forEach((p,i)=>{const a=manifest.route.points[Math.max(0,i-1)],b=manifest.route.points[Math.min(manifest.route.points.length-1,i+1)],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)||1;for(const side of [-1,1]){ribbon.push(p[0]-dz/length*.65*side,p[1]+.12,p[2]+dx/length*.65*side);ribbonOutline.push(p[0]-dz/length*1.3*side,p[1]+.12,p[2]+dx/length*1.3*side);}if(i){const k=i*2;ribbonIndices.push(k-2,k-1,k,k-1,k+1,k);}});
  const mapMaterial=color=>new T.MeshBasicMaterial({color,depthTest:false,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  const outlineMesh=new T.Mesh(toolkit.geometry(new Float32Array(ribbonOutline),new Uint32Array(ribbonIndices)),mapMaterial(0x152631));outlineMesh.renderOrder=100;overviewLayer.add(outlineMesh);
  const ribbonGeometry=toolkit.geometry(new Float32Array(ribbon),new Uint32Array(ribbonIndices)),ribbonMesh=new T.Mesh(ribbonGeometry,mapMaterial(0xe7cf8f));ribbonMesh.renderOrder=101;overviewLayer.add(ribbonMesh);
  const campGeometry=new T.CircleGeometry(3,12);campGeometry.rotateX(-Math.PI/2);for(const c of manifest.camps){const border=new T.Mesh(campGeometry,mapMaterial(0x152631)),mark=new T.Mesh(campGeometry,mapMaterial(0xf0e9ce));border.position.fromArray(c.position);mark.position.fromArray(c.position);mark.scale.setScalar(.65);border.renderOrder=102;mark.renderOrder=103;overviewLayer.add(border,mark);}
  const playerGeometry=new T.RingGeometry(2.3,3.5,20);playerGeometry.rotateX(-Math.PI/2);overviewPlayer=new T.Mesh(playerGeometry,mapMaterial(0xffffff));overviewPlayer.renderOrder=105;const playerBackGeometry=new T.CircleGeometry(4.1,20);playerBackGeometry.rotateX(-Math.PI/2);const playerBacking=new T.Mesh(playerBackGeometry,mapMaterial(0x142630));playerBacking.renderOrder=104;overviewPlayer.add(playerBacking);overviewLayer.add(overviewPlayer);
  const arrowGeometry=toolkit.geometry(new Float32Array([0,0,6,-2,0,2,2,0,2]),new Uint32Array([0,1,2]));overviewArrow=new T.Mesh(arrowGeometry,mapMaterial(0xf2bc73));overviewArrow.renderOrder=106;overviewLayer.add(overviewArrow);own(overviewLayer);
  const waypointGeometry=new T.RingGeometry(.28,.4,20);waypointGeometry.rotateX(-Math.PI/2);waypointRing=own(new T.Mesh(waypointGeometry,new T.MeshBasicMaterial({color:0xdfc78b,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide,toneMapped:false})));scene.add(waypointRing);
 }
 const resize=new ResizeObserver(()=>{width=height=0;draw(true);});resize.observe(container);
 function onContextLost(event){if(destroyed||retired)return;event.preventDefault();paused=true;walker?.pause();emit('error','路线三维画面中断，请保存后重新载入');}
 canvas.addEventListener('webglcontextlost',onContextLost);
 const controller={stats,ground,step,moveWorld,getState:state,restorePose,projectWorld,
  getWallFootholds(id,{position=walker?.position,direction='outbound'}={}){const challenge=manifest?.challenges.find(c=>c.id===id);return challenge?.kind==='wall'&&footholdData?deriveWallFootholdOptions(challenge,{position,direction,field:footholdData.fields[id]}):{status:'unsupported',options:[]};},getNavigation:()=>ready&&!destroyed&&stats.navigation?structuredClone(stats.navigation):null,
  capabilities:{controlled3D:true,climbPose:'simulated-PR7-contact-IK',lowPosture:'simulated-PR7-brace',capsuleHeightFollowsPosture:false,controlledClimbNeedsHostGrip:true,maxControlledSpeedMps:2},
  get manifest(){return manifest;},
  get recommendedCamera(){return journeyRecommendedCamera();},
  cameraLimits:JOURNEY_CAMERA_FRAME,
  get route(){return manifest?.route;},get sections(){return manifest?.sections;},get camps(){return manifest?.camps;},get challenges(){return manifest?.challenges;},get frame(){return manifest?.frame;},
  get navigation(){return manifest?{bounds:manifest.terrain.bounds,kind:'physical-dem',authoritative:false,route:manifest.route,camps:manifest.camps,challenges:manifest.challenges}:null;},
  update(next={}){Object.assign(view,next.environment||{},next);if('routeVisible'in next)view.routeHints=next.routeVisible;draw(paused);return state();},pause(){paused=true;speedMps=0;walker?.pause();lastTime=null;},resume(){if(destroyed)return;paused=false;walker?.resume();lastTime=null;},
  destroy(){if(destroyed)return;destroyed=true;ready=false;abort.abort();resize.disconnect();canvas.removeEventListener('webglcontextlost',onContextLost);release();canvas.remove();stats.state='destroyed';},
 };
 controller.dispose=controller.destroy;
 controller.ready=(async()=>{
  try{
   emit('loading','正在载入南坡路线和地形…');
   const archived=savedContent==='everest-south-col-landforms-v2-body-interaction';
   manifest=await json(archived?'journey/alpine-summit-ground.json':'journey/khumbu-flanks.json');manifest.contentVersion+='-body-interaction';stats.contentVersion=manifest.contentVersion;
   for(const version of [JOURNEY_CAMERA_FRAME_VERSION,JOURNEY_CAMERA_LEGACY_FRAME_VERSION])cameraBases.set(version,journeyCameraBasis(manifest,version));
   facing=cameraBases.get(JOURNEY_CAMERA_FRAME_VERSION).forwardHeading;
   const [source,p,i,albedo,grain,iceMap,hdrBytes,rock,scan,horizonMap,horizonData,horizonInfo]=await Promise.all([json('everest-source.json'),bytes('journey/'+manifest.terrain.positionsUrl),bytes('journey/'+manifest.terrain.indicesUrl),texture('journey/alpine-study-sentinel.webp'),texture('khumbu3d/snow-color.jpg'),texture('khumbu3d/khumbu-seamless-ice.jpg'),bytes('khumbu3d/alpine-light-web.hdr'),texture('journey/alpine-rock-color.jpg'),texture('journey/snow-scan.png',true).catch(()=>null),texture('journey/alpine-summit-horizon.png',true).catch(()=>null),bytes('journey/alpine-summit-horizon.rgba'),json('journey/alpine-summit-horizon-data.json')]);
   if(destroyed){release();return false;}
   const positions=new Float32Array(p),indices=new Uint32Array(i),uv=new Float32Array(manifest.terrain.vertices*2),n=manifest.terrain.size;
   const bb=manifest.terrain.bounds;manifest.solarField={pixels:new Uint8Array(horizonData),width:horizonInfo.width,height:horizonInfo.height,bounds:bb};
   for(let k=0;k<positions.length/3;k++){uv[2*k]=(positions[3*k]-bb.minX)/(bb.maxX-bb.minX);uv[2*k+1]=1-(positions[3*k+2]-bb.minZ)/(bb.maxZ-bb.minZ);}
   queries=createJourneyQueries(manifest,source,positions);const geometry=toolkit.geometry(positions,indices,uv);geometry.computeBoundsTree();
   contactBlend.kIce.value=iceMap;contactBlend.kRock.value=rock;
   for(const t of [grain,iceMap,rock])t.wrapS=t.wrapT=T.RepeatWrapping;
   if(scan&&horizonMap){scan.wrapS=scan.wrapT=T.RepeatWrapping;groundLight=mountainLightUniforms(T,scan,horizonMap,manifest.terrain.bounds);}
   const material=new T.MeshStandardMaterial({map:albedo,roughness:.95,side:T.DoubleSide,envMapIntensity:.65});
   material.onBeforeCompile=shader=>{
    Object.assign(shader,journeyTerrainShader(shader,grain,rock));applyCrossingSurface(shader,manifest.challenges,iceMap);applyMountainLight(shader,groundLight);
    blendContactIntoMassif(shader,contactBlend);
   };
   stats.terrainMaterial={identity:'archived-albedo-with-CC0-exposed-rock-material',microReliefM:JOURNEY_TERRAIN_MICRO_RELIEF_M,rockMaterialReliefM:JOURNEY_ROCK_MATERIAL_RELIEF_M,displacement:false,materialOnly:true,newAssetBytes:859211};
   const stitched=closeContactEdges(T,manifest.terrain,geometry,material);if(stitched)scene.add(own(stitched));
   terrain=own(new T.Mesh(geometry,material));scene.add(terrain);terrain.receiveShadow=true;terrain.updateMatrixWorld();cameraObstacles.push(terrain);
   loadMassif(source,positions);
   const dressing=createJourneyDressing(manifest,ground);
   campShelters=own(makeKhumbuShelter(T,scene,dressing.tents,ground));
   const iceMaterial=createJourneyIceMaterial(T,{snow:grain,ice:iceMap});
   footholdData=createWallFootholdGeometry(manifest.challenges,{collisionSurface:{vertices:positions,indices}});
   manifest.challenges=manifest.challenges.map(c=>c.kind==='wall'?registerWallFootholdPath(c,footholdData.fields[c.id],{ground:queries.ground}):c);
   const challengeGeometry=createChallengeGeometry(manifest.challenges,queries.terrainHeight);
   const rimMaterial=iceMaterial.clone();rimMaterial.color.set(0x8aa0ae);rimMaterial.envMapIntensity=.18;
   rimMaterial.customProgramCacheKey=()=> 'Khumbu attached ice lips';rimMaterial.onBeforeCompile=shader=>{
    iceMaterial.onBeforeCompile(shader);
    // Match the blue ice face: a long, distant row of tiny lips should resolve
    // as relief in the glacier; it must not read as a shiny portable ladder.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float closeFoot=1.-smoothstep(3.,11.,distance(kRibWalker,journeyIceWorld));
      vec3 profile=mix(vec3(.036,.062,.088),outgoingLight,.39+.61*closeFoot);
      outgoingLight=profile;#include <opaque_fragment>`.replace(';#',';\n#'));
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 kRibWalker;');
    shader.uniforms.kRibWalker={value:player.position};
   };footholdDisplay=createFootholdDisplay(T,scene,footholdData,{material:rimMaterial});cameraObstacles.push(footholdDisplay.mesh);
   const ladderMetal=new T.MeshStandardMaterial({color:0x8c989d,metalness:.55,roughness:.6});
   // Continue the registered ground image and material into both abutments.
   const banks=challengeGeometry.banks,{minX,maxX,minZ,maxZ}=manifest.terrain.bounds;
   if(banks.indices.length){
    const bankUV=new Float32Array(banks.vertices.length/3*2);
    const faceDetail=new Float32Array(banks.vertices.length/3);
    for(let i=0;i<banks.vertices.length/3;i++){
     const x=banks.vertices[i*3],y=banks.vertices[i*3+1],z=banks.vertices[i*3+2];
     bankUV[i*2]=(x-minX)/(maxX-minX);
     bankUV[i*2+1]=1-(z-minZ)/(maxZ-minZ);
     faceDetail[i]=clamp((y-queries.terrainHeight(x,z))/.22,0,1);
    }
    // An overhead image stretches into vertical stripes on a steep cut face.
    // Use the same local ice texture in the face plane; fade back to the
    // registered ground image at its buried foot and across the tread.
    const bankMaterial=terrain.material.clone();
    bankMaterial.customProgramCacheKey=()=> 'journey-bridge-cut';
    bankMaterial.onBeforeCompile=shader=>{
     terrain.material.onBeforeCompile(shader);
     shader.uniforms.journeyBankIce={value:iceMap};
     shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float faceDetail;varying float bankDetail;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nbankDetail=faceDetail;');
     shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D journeyBankIce;varying float bankDetail;')
      .replace('#include <roughnessmap_fragment>',`vec3 bankN=abs(normalize(cross(dFdx(journeyWorld),dFdy(journeyWorld))));
float side=bankDetail*(1.-smoothstep(.32,.87,bankN.y));float bankX=bankN.x/max(bankN.x+bankN.z,.001);
vec3 cut=mix(texture2D(journeyBankIce,journeyWorld.xy/2.7).rgb,texture2D(journeyBankIce,journeyWorld.zy/2.7).rgb,bankX);
diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(dot(cut,vec3(.2126,.7152,.0722))),cut,.38)*vec3(.89,.92,.94),side);
#include <roughnessmap_fragment>`);
    };
    const g=toolkit.geometry(banks.vertices,banks.indices,bankUV);g.setAttribute('faceDetail',new T.BufferAttribute(faceDetail,1));g.computeBoundsTree({indirect:true});
    const mesh=own(new T.Mesh(g,bankMaterial));mesh.receiveShadow=true;scene.add(mesh);mesh.updateMatrixWorld();cameraObstacles.push(mesh);
   }
   for(const [meshData,material]of [[dressing.ice,iceMaterial],[dressing.tents,new T.MeshBasicMaterial()],[challengeGeometry.ice,iceMaterial],[challengeGeometry.metal,ladderMetal]]){
    if(!meshData.vertices.length||!meshData.indices.length)continue;
    const g=toolkit.geometry(meshData.vertices,meshData.indices);g.setAttribute('cavity',new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1),1));if(meshData===dressing.tents){const uv=new Float32Array(g.attributes.position.count*2);for(let i=0;i<g.attributes.position.count;i++)uv.set([g.attributes.position.getX(i)*1.5,g.attributes.position.getY(i)*1.5],i*2);g.setAttribute('uv',new T.BufferAttribute(uv,2));}g.computeBoundsTree();const mesh=own(new T.Mesh(g,material));mesh.castShadow=!low;mesh.receiveShadow=true;if(meshData===dressing.tents)mesh.visible=false;scene.add(mesh);mesh.updateMatrixWorld();cameraObstacles.push(mesh);
   }
   stats.dressing={identity:dressing.identity,objects:dressing.objects.length,collisionTriangles:dressing.collider.indices.length/3};
   const ropeMaterial=new T.MeshStandardMaterial({color:0x9e9376,roughness:.95});materials.add(ropeMaterial);
   for(const points of challengeGeometry.ropes){
    const bridge=challengeGeometry.bridgeHandlines.get(points);
    const rig=bridge&&createBridgeRigging(T,bridge,points,ground,ropeMaterial,ladderMetal);
    if(rig){scene.add(own(rig));continue;}
    const wall=manifest.challenges.find(c=>c.kind==='wall'&&c.riggingLine===points);
    const geometry=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),wall?.riggingTubeSegments||12,.014,5,false);
    scene.add(own(new T.Mesh(geometry,ropeMaterial)));
   }
   const holdGeometry=new T.SphereGeometry(.055,6,4),holdMaterial=new T.MeshStandardMaterial({color:0x92b6c0,roughness:.75});for(const p of challengeGeometry.holds){const hold=new T.Mesh(holdGeometry,holdMaterial);hold.position.fromArray(p);scene.add(own(hold));}
   emit('loading','正在准备雪地和路面的碰撞…');
   walker=await createJourneyWalker({positions,indices,spawn:manifest.spawn,bounds:manifest.terrain.bounds,ice:combineColliders(dressing.collider,challengeGeometry.collider,footholdData.collider)});if(destroyed){release();return false;}walker.pause();lastMotor={position:walker.position,grounded:true,contacts:0};stats.physicsWorlds=1;
   skyLight=new T.HemisphereLight(0xc5d8e5,0x9aadb5,.8);scene.add(skyLight);sun=new T.DirectionalLight(0xfff7e6,2.7);sun.castShadow=!low;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:1,far:160});sun.shadow.bias=-.00002;sun.shadow.normalBias=.025;scene.add(sun,sun.target);fill=new T.DirectionalLight(0xc9e0f3,.3);scene.add(fill,fill.target);
   const data=toolkit.parseHDR(hdrBytes),hdr=new T.DataTexture(data.data,data.width,data.height,T.RGBAFormat,data.type);hdr.colorSpace=T.LinearSRGBColorSpace;hdr.needsUpdate=true;const generator=new T.PMREMGenerator(renderer),environment=generator.fromEquirectangular(hdr);targets.add(environment);scene.environment=environment.texture;generator.dispose();hdr.dispose();
   sky=own(atmosphere.dome);scene.add(sky);addRoute();
   emit('loading','正在载入你的分身与装备…');
   footSurface=createFootSurface(albedo.image,manifest,ground);climber=await loadClimber(scene,ground,{snowAt:(x,z)=>canStamp&&footSurface?.label(x,z)==='snow',posture:'loaded-walk',loadout:frozenLoadout,isCancelled:()=>destroyed||failed||retired,onResourceOwner:owner=>{pendingClimberOwner=owner;}});if(destroyed){release();return false;}clothing=createClothingState(T,climber.root);clothing.update(view);trackPool=createSnowFootprints(scene,ground,{capacity:1200,snowAt:(x,z)=>footSurface?.label(x,z)==='snow',lightAt:()=>contactLight});bridgeAtmosphere=createTideBridgeAtmosphere(T,scene,manifest.challenges.find(c=>c.kind==='bridge'),ground,{lowPower:low});snow=createGroundSpindrift(T,scene,ground,{lowPower:low});protection=createJourneySafetyLine(T,scene);headlamp=createJourneyHeadlamp(T,scene,ground);scene.fog=new T.FogExp2(0xb7c8ce,.0012);own(scene);
   journeyNavigation=createJourneyNavigation(manifest,queries,{obstructed(a,b){
    const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);if(length<.05)return false;const count=Math.ceil(length/.7),right=[-dz/length,dx/length];
    for(let i=0;i<count;i++)for(const side of [-.24,0,.24])for(const lift of [.45,1.2]){
     const t=i/count,u=(i+1)/count,x=a[0]+dx*t+right[0]*side,z=a[2]+dz*t+right[1]*side,xx=a[0]+dx*u+right[0]*side,zz=a[2]+dz*u+right[1]*side,h=ground(x,z),hh=ground(xx,zz);if(h===null||hh===null)return true;
     const origin=new T.Vector3(x,h+lift,z),delta=new T.Vector3(xx,hh+lift,zz).sub(origin),span=delta.length();ray.set(origin,delta.normalize());ray.far=span;for(let k=1;k<cameraObstacles.length;k++)if(ray.intersectObject(cameraObstacles[k],false).length)return true;
    }return false;
   }});
   stats.sourceLengthM=manifest.route.sourceLengthM;stats.routeLengthM=manifest.route.lengthM;stats.supportModifiedVertices=manifest.terrain.modifiedVertices;ready=true;draw(true);emit('ready','南坳连续缩编演练场已就绪');return true;
  }catch(error){failed=true;ready=false;if(!destroyed)emit('error',error.message);abort.abort();release();return false;}
 })();
 return controller;
}
