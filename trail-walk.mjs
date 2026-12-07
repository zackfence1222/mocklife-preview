import {trailMaterial} from './trail-pace-material.mjs';
import * as T from './assets/snow-trek-pr7/vendor/three.module.js';
import {loadTrailTerrain} from './trail-terrain.mjs';
import {makeCwmContact} from './cwm-contact.mjs?build=khumbu-stride-31';
import {placeCamera,adjustZoom,CAMERA_RANGE,wholeEarthDistance} from './cwm-camera.mjs?build=field-trails-frame-34';
import {walkingEnvelope,runningEnvelope} from './traverse-pace.mjs?build=khumbu-stride-31';
import {fieldPixelBudget} from './field-pixel-budget.mjs?build=khumbu-field-30';
import {makeTrailSky} from './trail-sky.mjs';
import {loadTrailWalker} from './trail-avatar.mjs';
import {getTrail,isNewTrail,isLongTrail,PARK_NOTES} from './national-trails.mjs';
import {findReturnWaypoint,nearestTrail,nextTrailPoint,onTreadPoint,routeFrame,routePoint} from './trail-route.mjs';
import {makeTrailFooting} from './trail-footing.mjs';
import {makeOverlookCamera} from './trail-overlook-camera.mjs';
import {makeTrailSoundField} from './trail-audio.mjs';
import {createTrailPlay} from './trail-play-rules.mjs';
import {makeTrailMarks,makeTrailSight,makeTrailFrameSupport,captureTrailPhoto} from './trail-play-marks.mjs';

const clamp=T.MathUtils.clamp;
const CITYWALK_TRAIL_IDS=new Set(['highline','cygnes','birhakeim','constitution-gardens']);
export function saveKey(id){return 'mocklife/walk-short/1/'+id;}
function validatedSave(id,length,compatibleLengths=[],visit){
  try{
    const v=JSON.parse(visit ? sessionStorage.getItem(visit.key) : localStorage.getItem(saveKey(id)));
    if(v?.v!==1||v.id!==id||(v.length!==length&&!compatibleLengths.includes(v.length))||!['out','back','done'].includes(v.leg)||!Array.isArray(v.foot)||v.foot.length!==3||!v.foot.every(Number.isFinite))return null;
    if(![v.yaw,v.pitch,v.zoom,v.distance,v.seconds,v.stamina,v.legs,v.facing].every(Number.isFinite))return null;
    if(![v.profile?.endurance,v.profile?.strength,v.profile?.balance,v.profile?.carryCapacityKg].every(Number.isFinite))return null;
    return v.leg==='done'?null:v;
  }catch{return null;}
}
export async function openTrailWalk(host,{id,route,profile,pack,fieldVisit,openingPose,initialViewMode,entryDolly=true,signal,audio,onUpdate,onError}){
  const site=getTrail(id),scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.12,90000);
  camera.userData.traverseFrame=true;camera.userData.framePlanet=true;camera.userData.compactGround=host.clientHeight<610;
  let renderer,field,features,contact,walker,pinocOverlay=null,sky,observer,raf=0,paused=true,disposed=false,previous=0,readAt=0,lastSave=0,failSave=false;
  let leg='out',settledOnce=false,seconds=0,distance=0,stamina=100,legs=0,facing=0,walkSpeed=0,running=false,blocked=false,propInWay=false,station=0,edgeTime=0,stride=0;
  let viewMode=initialViewMode==='first'||(initialViewMode!=='third'&&CITYWALK_TRAIL_IDS.has(id))?'first':'third';
  let savedThirdZoom=openingPose?.zoomM&&openingPose.zoomM>1.2?openingPose.zoomM:3.35;
  const input={x:0,y:0,run:false},lens={yaw:0,pitch:.025,zoom:CAMERA_RANGE.start,targetZoom:CAMERA_RANGE.start,maxZoom:wholeEarthDistance(host.clientWidth/(host.clientHeight||1))};
  const length=route.at(-1)[3],metric=fieldPixelBudget(window.devicePixelRatio||1,host.clientWidth<=720);
  // A story has its own tab-history entry. Its player can walk the full trail
  // without moving an existing expedition or inheriting a previous visit's feet.
  const visit=fieldVisit?.routeId===id && typeof fieldVisit.token==='string' &&
    [fieldVisit.stationM,fieldVisit.yawRad,fieldVisit.pitchRad,fieldVisit.zoomM].every(Number.isFinite) &&
    fieldVisit.stationM>=0 && fieldVisit.stationM<=length ?
      {...fieldVisit,key:'mocklife/story-walk/1/'+fieldVisit.token} : null;
  const fitsRoute=pack?.version===1&&pack.siteId===id&&Number.isFinite(pack.routeLengthM)&&Math.abs(length-pack.routeLengthM)<1&&Array.isArray(pack.steps)&&
    pack.steps.every(step=>typeof step.id==='string'&&typeof step.kind==='string'&&Number.isFinite(step.aim?.yawRad)&&Number.isFinite(step.aim?.pitchRad));
  if(!fitsRoute)pack=null;
  const overlookCamera=makeOverlookCamera(pack?.steps||[]);
  let reservedJournal;
  const isCity=id==='highline',guidePoint=(isNewTrail(id)||isLongTrail(id))?onTreadPoint:nextTrailPoint;let deck=isCity;
  let play,playView,marks,canSee,sampleFrameSupport,encounterScene,shutter=null,optic=null,watchMix=0,entryFovMix=0,entryDollyProgress=1,observedYaw=0,observedPitch=0;
  const forward=new T.Vector3(),contacts=[],locateSound=pack?makeTrailSoundField(pack):()=>null;
  const hasTracks=pack?.steps.some(s=>s.kind==='track');
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function playEntryDolly(){
    if(reduced){entryFovMix=0;entryDollyProgress=1;lens.zoom=lens.targetZoom;return;}
    lens.zoom=Math.min(lens.maxZoom,lens.targetZoom+1.4);
    entryFovMix=1;
    entryDollyProgress=0;
  }
  function raiseOptic(n){
    if(optic)return;
    optic={id:n.id,kind:n.kind,previousZoom:lens.targetZoom,position:contact.position,manualZoom:false};
    viewTarget=null;lens.yaw=observedYaw;lens.pitch=clamp(observedPitch,-1.2,1.35);lens.targetZoom=.36;if(reduced)lens.zoom=lens.targetZoom;
  }
  function lowerOptic(immediate=false){
    if(!optic)return false;
    if(!optic.manualZoom)lens.targetZoom=optic.previousZoom;
    optic=null;
    if(immediate){lens.zoom=lens.targetZoom;watchMix=0;}
    return true;
  }
  function saveZoom(){return optic&&!optic.manualZoom?optic.previousZoom:lens.targetZoom;}
  function cancelShutter(){
    if(!shutter)return;const current=shutter;shutter=null;current.resolve({ok:false,reason:'cancelled'});
  }
  function release(){
    if(disposed)return;disposed=true;cancelAnimationFrame(raf);observer?.disconnect();
    pinocOverlay?.destroy();pinocOverlay=null;
    cancelShutter();encounterScene?.dispose();marks?.dispose();walker?.dispose();contact?.dispose();features?.dispose();sky?.dispose();field?.dispose();
    if(renderer){renderer.domElement.removeEventListener('webglcontextlost',onLost);renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();}
  }
  function onLost(e){e.preventDefault();if(disposed)return;persist();pause();onError('三维画面已中断，可从刚才的位置重新进入。');}
  function vistaAt(foot){
    const vista=site.vista,geo=vista?.target,m=field?.m;
    if(!m||!Array.isArray(geo)||geo.length<2)return vista;
    const rad=Math.PI/180,scale=m.earthRadiusM*rad,[lon,lat]=m.originLonLat;
    const east=(geo[0]-lon)*scale*Math.cos(lat*rad),south=(lat-geo[1])*scale;
    return {...vista,yaw:Math.atan2(east-foot[0],south-foot[2])};
  }
  function status(){
    const p=contact.position,near=nearestTrail(route,p[0],p[2]),direction=leg==='out'?1:-1;
    if(rejoinWaypoint&&(near.distance<2.2||Math.hypot(rejoinWaypoint[0]-p[0],rejoinWaypoint[1]-p[2])<1.15)){
      rejoinWaypoint=near.distance<2.2?null:findReturnWaypoint(route,p[0],p[2],inside,direction);
    }
    const overlook=overlookRecovery(p),waypoint=rejoinWaypoint||overlook;
    const target=waypoint?[waypoint[0],0,waypoint[1]]:guidePoint(route,p[0],p[2],near,direction),goal=direction>0?route.at(-1):route[0];
    return {id,leg,position:p,station:near.station,offPath:near.distance,length,goalDistance:leg==='done'?0:Math.max(0,leg==='out'?length-near.station:near.station),
      atOverlookEdge:Boolean(overlook),
      vistaBearing:vistaAt(p)?.yaw,goalBearing:Math.atan2(target[0]-p[0],target[2]-p[2]),goal:goal.slice(0,3),yaw:lens.yaw,pitch:lens.pitch,zoom:lens.zoom,targetZoom:lens.targetZoom,
      distance,seconds,running,blocked:edgeTime>.45,propInWay,stamina,paused,saveIssue:failSave,footfalls:walker?.contactCount||0,
      profile,legs,speedMps:walkSpeed,viewMode:lens.targetZoom<=1.06?'first':'third',play:playView,playUnavailable:!pack,audioReady:audio.ready,soundEnabled:audio.on,optic:optic?.kind||null,framing:optic?.kind==='frame'&&(lens.zoom<1.06||optic.manualZoom),cameraFov:camera.fov,observedYaw,observedPitch,grounded:contact.stats.grounded,draws:renderer.info.render.calls};
  }
  function persist(){
    if(!contact||disposed)return;
    try{const snap={v:1,id,length,foot:contact.position,leg,seconds,distance,stamina,legs,profile,facing,yaw:lens.yaw,pitch:lens.pitch,zoom:saveZoom(),...(pack?{trailPlay:play.save()}:reservedJournal===undefined?{}:{trailPlay:reservedJournal})};
      if(visit) sessionStorage.setItem(visit.key,JSON.stringify(snap));
      else localStorage.setItem(saveKey(id),JSON.stringify(snap));
      failSave=false;
    }catch{failSave=true;}
    return !failSave;
  }
  function pause(){paused=true;cancelShutter();const lowered=lowerOptic(true);play?.suspend();if(play)playView=play.view();contacts.length=0;cancelAnimationFrame(raf);raf=0;previous=0;input.x=input.y=0;input.run=running=false;walkSpeed=0;edgeTime=0;contact?.pause();audio.play(false);
    if(lowered&&walker&&renderer&&!renderer.getContext().isContextLost()){const p=contact.position;setFieldView(p,0,0);renderer.render(scene,camera);}
  }
  function resume(){if(disposed||document.hidden)return;paused=false;contact.resume();previous=0;audio.play(true);if(!raf)raf=requestAnimationFrame(frame);}
  let support,cameraGround,safeFooting,viewTarget=null,rejoinWaypoint=null,shoulderTooNear=false;
  function inside(x,z){
    if(deck)return features.allows(x,z);
    // Open dune flanks use the local survey and stance slope independent of the mapped centreline.
    if(id==='dune45')return features.allows(x,z)&&safeFooting(x,z,Infinity);
    const lateral=nearestTrail(route,x,z).distance;
    return lateral<=field.m.corridorM&&field.allow(x,z,x,z)&&safeFooting(x,z,lateral)&&(features?.allows?.(x,z)??true);
  }
  let lastOverlookRecovery;
  function overlookRecovery(p){
    if(leg!=='out'||!features?.atOverlookEdge?.(p[0],p[2]))return null;
    // Display the same reachable bearing that the deliberate recovery action uses.
    // Reuse the swept-foot test while the body is resting against the same tie.
    if(!lastOverlookRecovery || Math.hypot(p[0]-lastOverlookRecovery.x,p[2]-lastOverlookRecovery.z)>.035){
      lastOverlookRecovery={x:p[0],z:p[2],point:findReturnWaypoint(route,p[0],p[2],inside,1,length)};
    }
    return lastOverlookRecovery.point;
  }
  function actOnSite(id){
    const n=playView?.near;
    if(disposed||paused||!n||n.id!==id)return {ok:false,reason:'out-of-range'};
    if(n.kind==='frame'&&!optic){raiseOptic(n);onUpdate(status());return {ok:true};}
    if(n.kind==='frame'&&n.ready&&(lens.zoom<1.06||optic?.manualZoom)){
      if(shutter)return {ok:false,reason:'pending'};
      return new Promise(resolve=>{shutter={id,resolve};});
    }
    if(n.kind==='frame')return {ok:false,reason:'aim'};
    const result=play.act(id);playView=play.view();
    if(result.ok&&n.kind==='watch'){if(playView.near?.active)raiseOptic(n);else lowerOptic();}
    onUpdate(status());return result;
  }
  function completeShutter(){
    if(!shutter)return;
    const request=shutter;shutter=null;
    try{
      if(playView?.near?.id!==request.id||!playView.near.ready){request.resolve({ok:false,reason:'aim'});return;}
      const nearTitle=playView.near.title||playView.near.label||'';
      const image=captureTrailPhoto(renderer.domElement),result=play.act(request.id,{image});
      playView=play.view();
      if(result.ok){lowerOptic();persist();readAt=0;}
      request.resolve({...result,photo:result.ok,photoData:result.ok?{title:nearTitle,image}:null});
    }catch{request.resolve({ok:false,reason:'no-image'});}
  }
  function mixSoundAt(p,yaw,surf){
    const source=locateSound(p),vista=route.at(-1);
    const range=source?.rangeM??Math.hypot(p[0]-vista[0],p[2]-vista[2]);
    audio.approach(range,Boolean(source));audio.zoom(lens.zoom);
    const near=playView?.near,listening=near?.kind==='listen'&&near.active;
    const amount=listening?playView.listening:surf?.focus??0;
    const azimuth=(!listening&&surf?surf.bearing:source?.azimuth)??near?.aimYawRad??yaw;
    audio.listen(amount,azimuth-yaw,!listening&&surf?surf.rangeM:source?.rangeM);
  }
  function setFieldView(p,dt,grade){
      sky.update(lens.zoom,p);field.updateZoom(lens.zoom,p);features.update({foot:p,zoom:lens.zoom,elapsed:seconds+(visit?.sceneTimeOffsetS??0)});
      placeCamera(camera,p,lens,cameraGround);features.clipCamera?.(camera,p);
      const boom=overlookCamera?.distance(lens,station,p,camera,cameraGround,dt)??lens.zoom;
      if(Math.abs(boom-lens.zoom)>.006){placeCamera(camera,p,{...lens,zoom:boom},cameraGround);features.clipCamera?.(camera,p);}
      // When a trunk or a rail presses the orbit right against the shoulder,
      // show the same unobstructed eye view used by the normal close camera.
      // No change to the player's actual eye, bearing, physics or walk animation.
      const eyeOffset=Math.hypot(camera.position.x-p[0],camera.position.z-p[2]);
      shoulderTooNear=boom>1.5&&eyeOffset<boom*.75&&eyeOffset<(shoulderTooNear?2.05:1.70);
      if(entryDollyProgress<1&&dt>0){
        entryDollyProgress=Math.min(1,entryDollyProgress+dt/0.42);
        const k=1-entryDollyProgress;
        entryFovMix=k*k*k;
      }else if(reduced||entryDollyProgress>=1){entryFovMix=0;}
      if(entryFovMix>.002){camera.fov=Math.min(78,camera.fov+8*entryFovMix);camera.updateProjectionMatrix();}
      const watching=optic?.kind==='watch'?1:0;
      watchMix=reduced?watching:watching+(watchMix-watching)*Math.exp(-12*dt);
      if(watchMix>.002){camera.fov+=(28-camera.fov)*watchMix;camera.updateProjectionMatrix();}
      const effectiveZoom=shoulderTooNear?.82:boom;
      const showPinoc=Boolean(pinocOverlay?.ready&&effectiveZoom>1.06&&effectiveZoom<850);
      walker.setMeshHidden?.(showPinoc);
      walker.update(p,facing,walkSpeed,grade,contact.stats.grounded,dt,running,effectiveZoom);
      if(pinocOverlay?.ready){
        pinocOverlay.sync({
          visible:showPinoc,
          camera,
          playerPos:p,
          playerYawRad:facing,
          speedMps:walkSpeed,
          forceClip:running&&walkSpeed>1.6?'run':null,
          dt:dt||0.016,
        });
      }
  }
  function frame(now){
    raf=0;if(disposed||paused||document.hidden)return;
    try{
      const frameMs=previous?now-previous:0,dt=Math.min(.09,Math.max(0,frameMs/1000));previous=now;
      if(frameMs>0){const ratio=metric.observe(frameMs);if(Math.abs(renderer.getPixelRatio()-ratio)>.004)renderer.setPixelRatio(ratio);}
      const x=input.x,y=input.y,mag=Math.min(1,Math.hypot(x,y)),cy=Math.cos(lens.yaw),sy=Math.sin(lens.yaw);
      const dx=-cy*x+sy*y,dz=sy*x+cy*y,n=Math.hypot(dx,dz)||1;
      const old=contact.position,ux=dx/n,uz=dz/n;
      const material=trailMaterial(features.surfaceAt?.(old[0],old[2])||site.surface);
      let grade=0,rate=0,workScale=1;running=false;
      if(mag>.08){
        const h=support(old[0],old[2]);grade=clamp((support(old[0]+ux*.72,old[2]+uz*.72)-h)/.72,-1.5,1.5);
        const crossGrade=clamp((support(old[0]+uz*.72,old[2]-ux*.72)-h)/.72,-1.5,1.5);
        const body={stamina,legs,cold:0},env={surface:material.ground,altitude:old[1],grade,crossGrade,packKg:3.2,grip:0};
        const walk=walkingEnvelope(profile,body,env),fast=runningEnvelope(walk.mps,profile,body,env);
        const activePace=playView.near?.kind==='pace'&&playView.near.active;
        const approachGrade=activePace?(support(old[0]+ux*2.4,old[2]+uz*2.4)-h)/2.4:undefined;
        const strideChoice=play.motion({stationM:station,grade,grounded:contact.stats.grounded,approachGrade});
        workScale=strideChoice.workScale;running=input.run&&!fast.reason&&strideChoice.speedScale===1;
        rate=(running?fast.mps:walk.mps)*material.stride*mag*strideChoice.speedScale;
      }
      blocked=false;propInWay=false;
      const p=mag>.08||!contact.stats.grounded?contact.move(ux*rate*dt,uz*rate*dt,dt,(_a,_b,x,z)=>{const yes=inside(x,z);if(!yes){blocked=true;propInWay||=Boolean(features.propBlocks?.(x,z));}return yes;}):old;
      const step=Math.hypot(p[0]-old[0],p[2]-old[2]),groundStep=step>.0001?Math.hypot(step,p[1]-old[1]):0;
      edgeTime=blocked&&step<.015?edgeTime+dt:0;walkSpeed=dt?Math.min(5,step/dt):0;
      if(step>.0008){facing=Math.atan2(p[0]-old[0],p[2]-old[2]);distance+=groundStep;stride+=groundStep;}
      seconds+=dt;stamina=clamp(stamina-groundStep*material.work*workScale*(running?.053:.012)*(1+Math.max(0,grade)*1.5)+(mag<=.08?.15*dt:0),0,100);
      legs=clamp(legs+groundStep*material.work*workScale*(running?.017:.004)*(1+Math.max(0,grade))-(mag<=.08?.055*dt:0),0,100);
      const near=nearestTrail(route,p[0],p[2]);station=near.station;
      const end=leg==='out'?route.at(-1):route[0];
      const arrivalRadius=leg==='out'?(site.outwardArrivalRadiusM??2.6):2.6;
      if(leg!=='done'&&Math.hypot(p[0]-end[0],p[2]-end[2])<arrivalRadius){
        leg=leg==='out'?'back':'done';readAt=0;
      }
      if(viewTarget){
        const a=1-Math.exp(-6*dt),turn=Math.atan2(Math.sin(viewTarget.yaw-lens.yaw),Math.cos(viewTarget.yaw-lens.yaw));
        lens.yaw+=turn*a;lens.pitch+=(viewTarget.pitch-lens.pitch)*a;
        if(Math.abs(turn)<.001&&Math.abs(viewTarget.pitch-lens.pitch)<.001)viewTarget=null;
      }
      lens.zoom=Math.exp(Math.log(lens.targetZoom)+(Math.log(lens.zoom)-Math.log(lens.targetZoom))*Math.exp(-14*dt));
      setFieldView(p,dt,grade);
      camera.getWorldDirection(forward);
      observedYaw=Math.atan2(forward.x,forward.z);observedPitch=Math.atan2(forward.y,Math.hypot(forward.x,forward.z));
      const encounters=encounterScene?.tick(seconds+(visit?.sceneTimeOffsetS??0),p,lens.zoom);
      if(encounters&&overlookCamera)for(const event of encounters)event.visibleFromTread=overlookCamera.visibleFromTread(event.id);
      if(encounters){
        const train=encounters.find(e=>e.sound)?.sound;
        audio.railPassage(train,observedYaw,train?features.railShelterAt?.(p[0],p[2]):0);
      }
      play.update({encounters,dtS:dt,aspect:camera.aspect,fovDeg:camera.fov,stationM:near.station,offPathM:near.distance,xM:p[0],yM:p[1],zM:p[2],camXM:camera.position.x,camYM:camera.position.y,camZM:camera.position.z,
        yawRad:observedYaw,pitchRad:observedPitch,zoomM:lens.zoom,speedMps:walkSpeed,grounded:contact.stats.grounded,movedM:groundStep,riseM:step>.0001?p[1]-old[1]:0,
        stamina,legs,endurance:profile.endurance,balance:profile.balance,running,leg,audioReady:audio.ready,frameSupport:sampleFrameSupport(p,near.station),soundBearingRad:locateSound(p)?.azimuth,canSee,footContacts:contacts,watchTargets:features.watchTargets?.('gulls')||[]});
      contacts.length=0;playView=play.view();
      if(optic&&(playView.near?.id!==optic.id||(optic.kind==='watch'&&!playView.near.active)||(optic.kind==='frame'&&Math.hypot(p[0]-optic.position[0],p[2]-optic.position[2])>.8)))lowerOptic();
      marks?.update(playView.prints,lens.zoom);
      if(features.perchedGull)audio.perchedCall(features.perchedGull,p,observedYaw);
      mixSoundAt(p,observedYaw,encounters?.find(e=>e.surf)?.surf);
      renderer.render(scene,camera);completeShutter();
      if(leg==='done'&&!settledOnce){settledOnce=true;persist();onUpdate(status());pause();return;}
      if(now-readAt>=140){readAt=now;onUpdate(status());}
      if(now-lastSave>3200&&step>.0001){lastSave=now;persist();}
      if(!paused&&!disposed)raf=requestAnimationFrame(frame);
    }catch(error){console.error('Trail frame',error);persist();pause();onError('现场绘制中断，可重新进入并续走。');}
  }
  try{
    field=await loadTrailTerrain(id,{signal});signal.throwIfAborted();scene.add(field.mesh);
    const opts={id,route,sample:field.sample,manifest:field.m,surfaceImagery:field.imageryForBuildings,signal,
      terrainMaterials:[field.patchMat,...new Set(field.mesh.children.map(o=>o.material).filter(Boolean))]};
    if (PARK_NOTES[id]) {
      if (isCity) features=await (await import('./highline-scene.mjs')).makeHighline(T,scene,opts);
      features=await (await import('./park-scene.mjs')).addParkScene(T,scene,opts,features);
    } else if(id==='anacapa-crossing'){
      features=await (await import('./anacapa-crossing-scene.mjs')).buildAnacapaCrossing(T,scene,opts);
    } else if(id==='cygnes'){
      const [factory,city]=await Promise.all([import('./ten-trail-scenes.mjs'),import('./cygnes-scene.mjs')]);
      signal.throwIfAborted();
      features=factory.makeTenTrailScene(T,scene,{...opts,builder:city.buildCygnes});
    } else features=isNewTrail(id)?(await import('./ten-trail-scenes.mjs')).makeTenTrailScene(T,scene,opts):isCity?await (await import('./highline-scene.mjs')).makeHighline(T,scene,opts):(await import('./trail-landmarks.mjs')).makeTrailLandmarks(T,scene,opts);
    signal.throwIfAborted();deck=Boolean(isCity||features.elevated);support=features.support||field.sample;cameraGround=features.cameraGround||support;
    if(!deck)safeFooting=makeTrailFooting(support,id==='rainier'?{dropGrade:1.75,riseGrade:2.5}:id==='dune45'?{dropGrade:.82,riseGrade:1}:undefined);
    let saved=validatedSave(id,length,site.compatibleSaveLengthsM,visit);
    if(saved&&!inside(saved.foot[0],saved.foot[2])){
      // A former save may stand on the steep side of a newly measured boundary.
      // Keep the station, direction and effort when that section still exists.
      const at=nearestTrail(route,saved.foot[0],saved.foot[2]),tread=routeFrame(route,at.station);
      const oldParisDeck=(id==='birhakeim'&&at.distance<=1.36)||(id==='cygnes'&&at.distance<=11);
      if((oldParisDeck||!deck&&at.distance<=field.m.corridorM+1.25)&&inside(tread.x,tread.z)){
        saved={...saved,foot:[tread.x,tread.y,tread.z],yaw:oldParisDeck?saved.yaw:tread.yaw+(saved.leg==='back'?Math.PI:0)};
      }else saved=null;
    }
    reservedJournal=saved?.trailPlay;
    play=createTrailPlay(pack??{version:1,siteId:id,steps:[]},pack?reservedJournal:undefined);playView=play.view();
    // Terrain is sampled directly. Raycast the already built scenery, leaving
    // future additions (the walker, transient marks, sky) outside the sight query.
    scene.updateMatrixWorld(true);
    canSee=makeTrailSight(T,camera,cameraGround,scene.children.filter(node=>node!==field.mesh));
    sampleFrameSupport=makeTrailFrameSupport(id,pack,route,support,canSee);
    if(pack?.steps.some(s=>s.kind==='passage'||s.kind==='swell')){
      const {makeFieldEncounters}=await import('./field-encounters.mjs');signal.throwIfAborted();
      encounterScene=makeFieldEncounters(T,scene,pack.steps,field.sample);
    }
    if(hasTracks)marks=makeTrailMarks(T,scene,support);
    const pose=(!saved&&!visit&&openingPose&&Number.isFinite(openingPose.stationM))?openingPose:null;
    let first=routeFrame(route,visit?.stationM??pose?.stationM??0,visit?.offsetM??pose?.offsetM??0);
    if((visit||pose)&&!inside(first.x,first.z))first=routeFrame(route,clamp(visit?.stationM??pose?.stationM??0,0,length));
    const spawn=saved?[saved.foot[0],support(saved.foot[0],saved.foot[2]),saved.foot[2]]:[first.x,support(first.x,first.z),first.z];
    station=nearestTrail(route,spawn[0],spawn[2]).station;
    if(saved){({leg,seconds,distance,stamina,legs,facing,profile}=saved);lens.yaw=saved.yaw;lens.pitch=clamp(saved.pitch,-1.2,1.35);lens.zoom=lens.targetZoom=clamp(saved.zoom,CAMERA_RANGE.min,lens.maxZoom);viewMode=lens.targetZoom<=1.06?'first':'third';if(lens.targetZoom>1.2)savedThirdZoom=Math.min(6,lens.targetZoom);}
    else if(visit){
      facing=lens.yaw=visit.yawRad;
      lens.pitch=clamp(visit.pitchRad,-1.2,1.35);
      lens.zoom=lens.targetZoom=clamp(visit.zoomM,CAMERA_RANGE.min,lens.maxZoom);
      viewMode=lens.targetZoom<=1.06?'first':'third';
      if(lens.targetZoom>1.2)savedThirdZoom=Math.min(6,lens.targetZoom);
    } else if(pose){
      facing=lens.yaw=Number.isFinite(pose.yawRad)?pose.yawRad:first.yaw;
      lens.pitch=clamp(pose.pitchRad??.035,-1.2,1.35);
      if(Number.isFinite(pose.zoomM)){savedThirdZoom=clamp(pose.zoomM,1.6,6);lens.zoom=lens.targetZoom=viewMode==='first'?.36:clamp(pose.zoomM,CAMERA_RANGE.min,lens.maxZoom);}
      else if(viewMode==='first'){lens.zoom=lens.targetZoom=.36;}
    } else {
      const ahead=routePoint(route,Math.min(isNewTrail(id)?7:18,length*.22));
      facing=first.yaw;lens.yaw=Math.atan2(ahead[0]-first.x,ahead[2]-first.z);if(isNewTrail(id))facing=lens.yaw;
      lens.pitch=isCity?.015:(id==='anacapa'||id==='anacapa-crossing')?-.045:.035;
      if(viewMode==='first')lens.zoom=lens.targetZoom=.36;
    }
    if(entryDolly)playEntryDolly();
    contact=await makeCwmContact(T,scene,field.patchMat,support,deck?support:(field.substrate||support),spawn);signal.throwIfAborted();
    // These field sites already draw the same indexed terrain used to sample
    // the physical soles. Keep the moving physics patch, but don't cut a square
    // out of the photographed surface and redraw a differently tessellated copy.
    if(deck||features.hideContact||isNewTrail(id)){contact.mesh.visible=false;contact.seal.visible=false;}else field.setContactBounds?.(contact.patch);
    renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'default'});const canvas=renderer.domElement;
    canvas.style.cssText='width:100%;height:100%;display:block';
    renderer.outputColorSpace=T.SRGBColorSpace;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',site.name+'的可行走三维场景');host.prepend(canvas);
    canvas.addEventListener('webglcontextlost',onLost);
    // The real PR7 walk cycle invokes this on a planted sole, including the switch onto the High Line's wood.
    walker=await loadTrailWalker(T,scene,contact.support,{signal,id,footfall:sole=>{
      const material=features.surfaceAt?.(sole.x,sole.z)||site.surface;
      if(isCity&&station>length-15)audio.step('timber');
      else if(id==='cygnes'&&material==='gravel')audio.step('scree');
      else audio.step();
      if(hasTracks)contacts.push({xM:sole.x,yM:contact.support(sole.x,sole.z),zM:sole.z,
        yawRad:Math.atan2(sole.forward.x,sole.forward.z),left:sole.side==='Left',material});
    }});signal.throwIfAborted();
    import('./assets/pinoc-avatar/pinoc-avatar-runtime.mjs').then(({createPinocSceneOverlay,isPinocAvatarPreferred})=>{
      if(disposed||!isPinocAvatarPreferred())return;
      pinocOverlay=createPinocSceneOverlay(host,{
        baseCanvas:canvas,
        zIndex:2,
        onReady:()=>{
          if(!disposed&&walker&&renderer&&!renderer.getContext().isContextLost()){
            setFieldView(contact.position,0,0);
            renderer.render(scene,camera);
          }
        },
        onFallback:()=>{
          pinocOverlay=null;
          walker?.setMeshHidden?.(false);
        },
      });
    }).catch(()=>{});
    sky=makeTrailSky(T,scene,id);
    function size(){const width=host.clientWidth||1,height=host.clientHeight||1,limit=wholeEarthDistance(width/height);
      const wasAtLimit=lens.targetZoom>=lens.maxZoom*.995;lens.maxZoom=limit;lens.targetZoom=wasAtLimit?limit:Math.min(lens.targetZoom,limit);
      metric.resize(width,height);renderer.setPixelRatio(metric.value());renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();}
    observer=new ResizeObserver(size);observer.observe(host);size();onUpdate(status());
    return {status,persist,pause,resume,dispose:release,actOnSite,
      endListen(id){if(playView.near?.id===id&&['listen','watch'].includes(playView.near.kind)&&playView.near.active)actOnSite(id);},
      move(x,y,run){if(paused)return;if(Math.hypot(x,y)>.08)viewTarget=null;input.x=x;input.y=y;input.run=run;},
      look(dx,dy){if(paused)return;viewTarget=null;lens.yaw-=dx*.0054;lens.pitch=clamp(lens.pitch+dy*.0044,-1.20,1.35);},
      zoomBy(k){
        if(!paused){
          viewTarget=null;
          if(optic)optic.manualZoom=true;
          adjustZoom(lens,k);
          viewMode=lens.targetZoom<=1.06?'first':'third';
          if(lens.targetZoom>1.25&&lens.targetZoom<8)savedThirdZoom=lens.targetZoom;
        }
      },
      getViewMode(){return lens.targetZoom<=1.06?'first':'third';},
      setViewMode(nextMode){
        const want=nextMode==='first'?'first':'third';
        lowerOptic(true);
        if(want==='first'){
          if(lens.targetZoom>1.25&&lens.targetZoom<8)savedThirdZoom=lens.targetZoom;
          viewMode='first';
          lens.targetZoom=.36;
          if(paused||reduced)lens.zoom=.36;
        }else{
          viewMode='third';
          lens.targetZoom=clamp(savedThirdZoom||3.35,1.8,6);
          if(paused||reduced)lens.zoom=lens.targetZoom;
        }
        if(paused&&walker&&renderer&&!renderer.getContext().isContextLost()){
          setFieldView(contact.position,0,0);
          renderer.render(scene,camera);
        }
        onUpdate(status());
        return viewMode;
      },
      toggleViewMode(){
        return this.setViewMode(lens.targetZoom<=1.06?'third':'first');
      },
      lookAtVista(){
        if(paused)return;
        lens.targetZoom=viewMode==='first'?.36:.82;
        viewTarget=vistaAt(contact.position);
        if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){lens.yaw=viewTarget.yaw;lens.pitch=viewTarget.pitch;lens.zoom=lens.targetZoom;viewTarget=null;}
      },
      lookAtTrail(){
        if(paused)return;
        const p=contact.position;
        rejoinWaypoint=overlookRecovery(p)??findReturnWaypoint(route,p[0],p[2],inside,leg==='back'?-1:1);
        if(!rejoinWaypoint)return;
        viewTarget={yaw:Math.atan2(rejoinWaypoint[0]-p[0],rejoinWaypoint[1]-p[2]),pitch:.015};
        if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){lens.yaw=viewTarget.yaw;lens.pitch=viewTarget.pitch;viewTarget=null;}
      },
      playEntryDolly,
      getCameraPose(){
        return {
          stationM:station,
          position:[...contact.position],
          yawRad:lens.yaw,
          pitchRad:lens.pitch,
          zoomM:lens.targetZoom,
          viewMode:lens.targetZoom<=1.06?'first':'third',
        };
      },
      setCameraPose(pose){
        if(!pose||typeof pose!=='object')return;
        viewTarget=null;
        if(Number.isFinite(pose.yawRad))lens.yaw=pose.yawRad;
        if(Number.isFinite(pose.pitchRad))lens.pitch=clamp(pose.pitchRad,-1.20,1.35);
        if(Number.isFinite(pose.zoomM)){
          lens.targetZoom=clamp(pose.zoomM,CAMERA_RANGE.min,lens.maxZoom);
          lens.zoom=lens.targetZoom;
          viewMode=lens.targetZoom<=1.06?'first':'third';
        }else if(pose.viewMode==='first'||pose.viewMode==='third'){
          this.setViewMode(pose.viewMode);
        }
        if(paused&&walker&&renderer&&!renderer.getContext().isContextLost()){
          setFieldView(contact.position,0,0);
          renderer.render(scene,camera);
        }
        onUpdate(status());
      },
    };
  }catch(e){release();throw e;}
}
