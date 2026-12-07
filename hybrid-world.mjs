import {mountOrbitalWorld} from './orbital-world.mjs';

// The orbital camera and terrain renderer exchange a nadir geodetic pose.
// Ground routes, surveyed views and terrain collision stay in the terrain controller.
export async function mountContinuousWorld(host,options){
 const terrainModule=()=>import('./continuous-world.mjs?build=field-trail-atlas-1');
 if(options.initialStage!=='world')return (await terrainModule()).mountContinuousWorld(host,options);
 let terrain=null,loading=null,orbit=null,destroyed=false,paused=false,active='orbit',intent=0,arrival=null,preparing=false;
 const showTerrain=value=>{
  const layer=host.querySelector('.continuous-world-surface:not(.orbital-world)');
  if(layer){layer.style.visibility=value?'':'hidden';layer.inert=!value;layer.setAttribute('aria-hidden',String(!value));}
 };
 let passport=options.hasPassport,season='summer',filter=null,terrainState=null,matched=null,stage='world';
 if(!host.dataset.stage)host.dataset.stage='world';
 const lease=()=>!destroyed&&!paused&&stage==='world'&&(!host.dataset.stage||host.dataset.stage==='world');
 function ensureTerrain(){
  if(terrain)return Promise.resolve(terrain);
  if(loading)return loading;
  const startingPose=orbit.getView();
  loading=terrainModule().then(module=>{
   if(destroyed)return null;
   return module.mountContinuousWorld(host,{...options,selectedId:startingPose.selectedId,initialStage:host.dataset.stage,
    trailReturn:false,initialOrbitPose:startingPose,
    onState(state){terrainState=state;if(active==='terrain'&&!destroyed)options.onState?.(state);},
    onView(info){if(destroyed)return;if(active==='terrain'){if(!returnFromTerrain(info))options.onView?.(info);}else if(lease()&&preparing)finishApproach();},
   });
  }).then(controller=>{
   if(!controller)return null;
   if(destroyed){controller.destroy();return null;}
   terrain=controller;showTerrain(active==='terrain');terrain.setPassport(passport);terrain.setSeason(season);terrain.setFilter(filter);
   if(paused||(!preparing&&active==='orbit'&&stage==='world'))terrain.pause();
   return terrain;
  }).finally(()=>{loading=null;});
  return loading;
 }
 function align(pose){
  const stamp=[pose.lon.toFixed(4),pose.lat.toFixed(4),Math.round(pose.range/250)*250,pose.selectedId].join('/');
  if(stamp===matched)return true;
  const hadMatch=Boolean(matched);
  matched=stamp;terrain.adoptOrbitalPose(pose,{preserveTexture:hadMatch});
  return hadMatch;
 }
 const orbitLayer=()=>host.querySelector('.orbital-world');
 let blend=null,returnPose=null,returnStamp='';
 function stopBlend(){
  if(blend){blend.onfinish=null;blend.cancel();blend=null;}
 }
 function styleOrbit(opacity,interactive){
  const el=orbitLayer();if(!el)return;
  el.style.opacity=String(opacity);el.style.pointerEvents=interactive?'':'none';
  el.inert=!interactive;el.setAttribute('aria-hidden',String(!interactive));
 }
 function dissolve(from,to,done){
  stopBlend();const el=orbitLayer();
  if(!el?.animate||matchMedia('(prefers-reduced-motion: reduce)').matches){done();return;}
  blend=el.animate([{opacity:from},{opacity:to}],{duration:210,easing:'ease-in-out'});
  blend.onfinish=()=>{blend=null;done();};
 }
 function finishApproach(){
  if(!preparing||active!=='orbit'||!terrain||!lease()||!orbit.canHandoff())return;
  const pose=orbit.getView();
  if(pose.range>460000){cancelApproach();return;}
  if(!align(pose)||!terrain.getPresentationProgress().openingTexturePresented)return;
  const required=orbit.getPresentationProgress().centerSourceWidth||8192;
  if(!terrain.getFoundationCoverage(required).ready)return;
  const visit=arrival;arrival=null;preparing=false;active='terrain';
  orbit.pause();showTerrain(true);styleOrbit(0,false);
  dissolve(1,0,()=>{if(active==='terrain'&&!returnPose)orbit.elementHidden(true);});
  options.onState?.(terrainState?.state==='ready'?terrainState:{state:'ready'});
  if(visit)terrain[visit.method](...visit.args);
 }
 function cancelReturn(){
  if(!returnPose)return;
  returnPose=null;returnStamp='';orbit.pause();orbit.elementHidden(true);styleOrbit(1,true);
 }
 function returnFromTerrain(info){
  if(!lease()||!terrain||active!=='terrain'||info.view.height<3400000||info.view.flight||info.view.presentationProgress?.camera?.moving||terrain.isInteracting()){
   cancelReturn();return false;
  }
  const pose=terrain.exportOrbitalPose();if(!pose)return false;
  const stamp=JSON.stringify(pose);
  if(stamp!==returnStamp){
   stopBlend();returnStamp=stamp;returnPose=pose;
   styleOrbit(0,false);orbit.elementHidden(false);orbit.adopt(pose);orbit.resume();orbit.drawNow();
  }
  return active==='orbit';
 }
 function finishReturn(){
  if(!returnPose||!lease()||terrain.isInteracting())return;
  const live=terrain.exportOrbitalPose();
  if(!live||JSON.stringify(live)!==returnStamp)return;
  const {centerSourceWidth,openingTexturePresented}=orbit.getPresentationProgress();
  if(!openingTexturePresented||centerSourceWidth<2048)return;
  returnPose=null;returnStamp='';active='orbit';terrain.pause();styleOrbit(1,true);
  dissolve(0,1,()=>{
   if(active==='orbit'){
    showTerrain(false);
    if(terrain&&!preparing){terrain.destroy();terrain=null;terrainState=null;matched=null;}
   }
  });
  options.onState?.({state:'ready'});
 }
 function cancelApproach(){
  ++intent;preparing=false;arrival=null;matched=null;cancelReturn();orbit?.retryApproach();
  if(active==='orbit'&&stage==='world')terrain?.pause();
 }
 async function approach(command){
  if(active!=='orbit'||!lease())return;
  const token=++intent;arrival=command||null;preparing=true;matched=null;
  try{
   const owner=await ensureTerrain();if(!owner||intent!==token||!lease())return;
   owner.resume();finishApproach();
  }catch{
   if(intent!==token||destroyed)return;
   preparing=false;arrival=null;orbit.retryApproach();
   options.onState?.({state:'degraded',message:'近地影像暂未载入，可继续转动地球或再次靠近'});
  }
 }
 let warmTimer=0;
 function warmTerrainIdle(){
  if(terrain||loading||warmTimer||destroyed||navigator.connection?.saveData)return;
  const schedule=globalThis.requestIdleCallback||((fn)=>setTimeout(fn,650));
  warmTimer=schedule(()=>{
   warmTimer=0;
   if(!destroyed&&!paused&&active==='orbit'&&stage==='world'){
    ensureTerrain().catch(()=>{});
   }
  },{timeout:1800});
 }
 orbit=mountOrbitalWorld(host,{...options,onApproach:approach,onWarmTerrain:warmTerrainIdle,onManual:cancelApproach,
  onError:message=>options.onState?.({state:'error',recoverable:true,message}),
  onContextLost:()=>options.onState?.({state:'error',recoverable:true,message:'地球画面暂时中断，可重试或浏览地点'}),
  onView(info){if(active==='terrain'&&returnPose&&!destroyed)finishReturn();else if(active==='orbit'&&!destroyed){options.onView?.(info);if(preparing)finishApproach();}},
 });
 async function prepareStage(value){
  stage=value;stopBlend();cancelReturn();if(active==='orbit'){styleOrbit(1,true);showTerrain(false);}else if(orbit){orbit.elementHidden(true);}
  if(value==='world'||active==='terrain')return true;
  cancelApproach();const token=intent;
  try{
   const next=await ensureTerrain();
   if(!next||token!==intent||destroyed||host.dataset.stage!==value)return false;
   active='terrain';orbit.pause();orbit.elementHidden(true);showTerrain(true);options.onState?.(terrainState||{state:'loading'});return true;
  }catch{if(!destroyed&&host.dataset.stage===value)options.onState?.({state:'error',message:'地形暂未载入，可重试或查看地点影像'});return false;}
 }
 const saved=options.worldBookmark;
 if(saved?.pose?.selectedId===options.selectedId){
  orbit.adopt(saved.pose);orbit.primeReturn(saved.returnFrame?.quality);
  if(saved.engine==='terrain'){
   try{
    const next=await ensureTerrain();
    if(next&&!destroyed){
     active='terrain';orbit.pause();orbit.elementHidden(true);showTerrain(true);next.resume();next.adoptOrbitalPose(saved.pose);
     if(terrainState)options.onState?.(terrainState);
    }
   }catch{if(!destroyed){active='orbit';orbit.elementHidden(false);orbit.resume();}}
  }
 }
 const current=()=>active==='terrain'?terrain:orbit;
 const controller={prepareStage,
  captureReturnCanvas(){return current()?.captureReturnCanvas();},
  matchesBookmark(saved){
   if(!saved||saved.engine!==active)return false;
   const a=saved.pose,b=active==='orbit'?orbit.getView():terrain.exportOrbitalPose();
   // Terrain's public range follows its ground target; the bookmark's range
   // is geodetic camera height. Compare the same quantity in both directions.
   if(!b||Math.abs((a.lon-b.lon+540)%360-180)>.001||Math.abs(a.lat-b.lat)>.001||Math.abs(a.range-b.range)>Math.max(2,a.range*.0002))return false;
   if(a.axes&&b.axes)for(const axis of ['right','top','back'])if(a.axes[axis].some((n,i)=>Math.abs(n-b.axes[axis][i])>.0003))return false;
   return true;
  },
  restoredPixels(quality){return !!quality&&current().restoredPixels(quality);},
  captureWorldBookmark(){
   if(active==='terrain'){terrain.stopWorldMotion();return {engine:'terrain',pose:terrain.exportOrbitalPose()};}
   cancelApproach();
   const {lon,lat,range,fov,axes,mode,selectedId}=orbit.getView();
   return {engine:'orbit',pose:{lon,lat,range,fov,axes,mode,selectedId}};
  },
  getView(opts){return current().getView(opts);},getPresentationProgress(){return current().getPresentationProgress();},
  select(id,opts){cancelApproach();return current().select(id,opts);},
  flyTo(coord,range){cancelApproach();return current().flyTo?.(coord,range)||false;},
  zoomIn(){return current().zoomIn();},zoomOut(){return current().zoomOut();},
  setMode(value){
   cancelApproach();return current().setMode(value);
  },
  reset(){cancelApproach();return current().reset();},
  setView(value){cancelApproach();return current().setView(value);},
  setPassport(value){passport=value;orbit.setPassport(value);terrain?.setPassport(value);},
  setSeason(value){season=value;orbit.setSeason(value);terrain?.setSeason(value);},
  setFilter(ids){filter=ids;orbit.setFilter(ids);terrain?.setFilter(ids);},
  setViewportOffset(off){orbit.setViewportOffset?.(off);terrain?.setViewportOffset?.(off);},
  hibernate(){
   paused=true;
   if(warmTimer){(globalThis.cancelIdleCallback||clearTimeout)(warmTimer);warmTimer=0;}
   cancelApproach();cancelReturn();stopBlend();
   if(terrain){
    if(active==='terrain'){
     const savedPose=terrain.exportOrbitalPose();
     if(savedPose){
      orbit.elementHidden(false);
      orbit.adopt({...savedPose,range:Math.max(920000,savedPose.range||920000)});
      styleOrbit(1,true);
      showTerrain(false);
      active='orbit';
     }
    }
    terrain.destroy();
    terrain=null;terrainState=null;matched=null;
   }
   orbit.hibernate?.();
  },
  wake(){paused=false;if(active==='terrain'&&terrain){terrain?.wake?.()??terrain?.resume?.();}else{active='orbit';orbit.elementHidden(false);styleOrbit(1,true);orbit.wake?.()??orbit.resume?.();}},
  pause(){paused=true;cancelReturn();stopBlend();if(active==='terrain')orbit.elementHidden(true);else showTerrain(false);orbit.pause();terrain?.pause();},resume(){paused=false;current().resume();if(preparing){terrain?.resume();finishApproach();}},
  presentMassifLook(...args){return terrain?.presentMassifLook(...args)||false;},
  focusLandmark(...args){return terrain?.focusLandmark(...args)||false;},
  focusRouteOverview(...args){return terrain?.focusRouteOverview(...args)||false;},
  focusPreview(...args){return terrain?.focusPreview(...args)||Promise.resolve({accepted:false,reason:'inactive'});},
  destroy(){destroyed=true;++intent;if(warmTimer){(globalThis.cancelIdleCallback||clearTimeout)(warmTimer);warmTimer=0;}stopBlend();returnPose=null;orbit.destroy();terrain?.destroy();}
 };
 return controller;
}
