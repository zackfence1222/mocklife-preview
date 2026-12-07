import {createSummitArrival} from './summit-arrival.mjs';
import {loadRegisteredBasecamp} from './basecamp-survey.mjs';
import {campWindExposure,createCampWindRibbons} from './basecamp-life.mjs';
import {createValleyLook} from './khumbu-valley-look.mjs?build=khumbu-field-30';
import {openSurvey,buildCwmTerrain,makeHimalaya,bitmapTexture} from './cwm-terrain.mjs?build=khumbu-camera-33';
import {fieldPixelBudget} from './field-pixel-budget.mjs?build=khumbu-field-30';
import {syncFieldHeadlamp} from './alpine-safety-kit.mjs?build=khumbu-field-30';
import {makeCwmAtmosphere} from './cwm-atmosphere.mjs?build=khumbu-field-30';
import {canFitAtCamp} from './traverse-camp-kit.mjs';
import {makeCwmContact} from './cwm-contact.mjs?build=khumbu-stride-31';
import {createCwmNearSurface} from './cwm-near/cwm-near.mjs';
import {createJourneyClimberLoader} from './alpine-expedition-climber.mjs?build=khumbu-stride-31';
import {createSnowFootprints} from './alpine-session-footprints.mjs?build=everest-interaction-20261109-f4';
import {dressCwm} from './cwm-landmarks.mjs';
import {placeCamera,CAMERA_RANGE,adjustZoom,invalidateCameraCache} from './cwm-camera.mjs?build=everest-ascent-116';
import {VERSION,SAVE_KEY,routeAt,createTraverse,parseSave,advanceTraverse,targetFor,localHour,clamp} from './cwm-walk-state.mjs';
import {createEverestDescentGear} from './everest-descent-gear.mjs?build=everest-ascent-116';
import {createEverestDescentFx} from './everest-descent-fx.mjs?build=everest-ascent-116';
import {createEverestSkiMode} from './everest-ski-mode.mjs?build=everest-ascent-116';
import {createEverestGlideMode} from './everest-glide-mode.mjs?build=everest-ascent-116';
import {createEverestMegaVista} from './everest-mega-vista.mjs?build=everest-ascent-116';
import {createEverestVistaLandmarks,EVEREST_SIGHTLINE_LANDMARKS,HIMALAYAN_PEAK_LANDMARKS} from './everest-vista-landmarks.mjs';
import {createEverestFreerideCourse,FREERIDE_LINES} from './everest-freeride-course.mjs';
import {createEverestAlpineGeology} from './everest-alpine-geology.mjs';
import {createEverestWeatherSystem} from './everest-weather-system.mjs';
import {createEverestCinemaPost} from './everest-cinema-post.mjs';
import {installBootFetchGuard} from './everest-net.mjs';
import {createAscentDirector,ASCENT_ACTS,PACK_ITEMS} from './everest-ascent-director.mjs?build=everest-ascent-116';
import {createAscentWorldFx} from './everest-ascent-world-fx.mjs?build=everest-ascent-116';
import {createLivingMountain} from './everest-living-mountain.mjs?build=everest-ascent-116';
const LIGHTING_MOODS=Object.freeze([
 {id:'morning',label:'金顶晨晖',date:'2026-05-18',hour:6.95,cloudCover:0.08,grade:{exposure:1.44,bloom:0.34,shafts:0.38,clarity:0.30,shadowBlue:1.00,warmth:1.28}},
 {id:'golden',label:'午后金脊',date:'2026-11-05',hour:15.85,cloudCover:0.12,grade:{exposure:1.40,bloom:0.30,shafts:0.32,clarity:0.28,shadowBlue:0.92,warmth:1.15}},
 {id:'alpenglow',label:'日落金山',date:'2026-05-18',hour:18.08,cloudCover:0.12,grade:{exposure:1.48,bloom:0.38,shafts:0.38,clarity:0.26,shadowBlue:1.05,warmth:1.38}},
 {id:'twilight',label:'蓝调暮光',date:'2026-05-18',hour:18.58,cloudCover:0.10,grade:{exposure:1.36,bloom:0.40,shafts:0.18,clarity:0.24,shadowBlue:1.32,warmth:0.84}},
]);
const SOLAR_GRADE_STOPS=Object.freeze([
 {h:0.0,grade:{exposure:1.18,bloom:0.50,shafts:0.08,clarity:0.28,shadowBlue:1.40,warmth:0.74}},
 {h:4.85,grade:{exposure:1.22,bloom:0.48,shafts:0.14,clarity:0.28,shadowBlue:1.36,warmth:0.84}},
 {h:5.65,grade:{exposure:1.38,bloom:0.38,shafts:0.28,clarity:0.26,shadowBlue:1.18,warmth:1.16}},
 {h:5.96,grade:{exposure:1.48,bloom:0.40,shafts:0.44,clarity:0.28,shadowBlue:1.06,warmth:1.38}},
 {h:6.95,grade:LIGHTING_MOODS[0].grade},
 {h:8.20,grade:{exposure:1.42,bloom:0.30,shafts:0.34,clarity:0.34,shadowBlue:0.98,warmth:1.16}},
 {h:15.85,grade:LIGHTING_MOODS[1].grade},
 {h:18.08,grade:LIGHTING_MOODS[2].grade},
 {h:18.58,grade:LIGHTING_MOODS[3].grade},
 {h:18.65,grade:{exposure:1.34,bloom:0.38,shafts:0.15,clarity:0.22,shadowBlue:1.32,warmth:0.82}},
]);
function gradeForSolarHour(hour){
 if(hour<=SOLAR_GRADE_STOPS[0].h)return SOLAR_GRADE_STOPS[0].grade;
 for(let i=1;i<SOLAR_GRADE_STOPS.length;i++){
  const a=SOLAR_GRADE_STOPS[i-1],b=SOLAR_GRADE_STOPS[i];
  if(hour<=b.h){
   const t=clamp((hour-a.h)/Math.max(0.001,b.h-a.h),0,1),s=t*t*(3-2*t);
   const ag=a.grade,bg=b.grade;
   return {
    exposure:ag.exposure+(bg.exposure-ag.exposure)*s,
    bloom:ag.bloom+(bg.bloom-ag.bloom)*s,
    shafts:ag.shafts+(bg.shafts-ag.shafts)*s,
    clarity:ag.clarity+(bg.clarity-ag.clarity)*s,
    shadowBlue:ag.shadowBlue+(bg.shadowBlue-ag.shadowBlue)*s,
    warmth:ag.warmth+(bg.warmth-ag.warmth)*s,
   };
  }
 }
 return SOLAR_GRADE_STOPS[SOLAR_GRADE_STOPS.length-1].grade;
}
const throwAbort=()=>{throw new DOMException('离开现场','AbortError');};
export async function loadCwmScene(host,{snapshot,signal,storage,onStatus=()=>{},onArrival=()=>{},onSaveProblem=()=>{},qa=false,full=false,stages=null,initialStop=null}){
 let stageText='1/3 正在载入三维引擎与地形数据…';
 const setStage=txt=>{stageText=txt;onStatus(txt);};
 const uninstallNet=installBootFetchGuard(signal,net=>{
  const mb=net.mb>=0.1?` · 已载入 ${net.mb.toFixed(1)}\u00a0MB`:'';
  const retryTag=net.retries?` · 重试 ${net.retries}`:'';
  onStatus(`${stageText}${mb}${retryTag}`);
 });
 setStage('1/3 正在载入三维引擎与地形数据…');
 // Wave 1: Load Three.js, survey metadata, Rapier WASM init, and ALL traverse sub-modules in ONE parallel HTTP/2 wave!
 const rapierWarm=import('./snow-field-physics.mjs?build=khumbu-stride-31').then(m=>m.loadPhysics()).catch(()=>null);
 let sceneDeps,fullMods;
 try{
  [sceneDeps,fullMods]=await Promise.all([
   Promise.all([import('./assets/snow-trek-pr7/vendor/three.module.js'),import('./assets/snow-trek-pr7/vendor/loaders/GLTFLoader.js'),
    import('./assets/snow-trek-pr7/photo-patch/climber-equipment.js'),import('./assets/snow-trek-pr7/photo-patch/climber-finish.js'),
    import('./assets/snow-trek-pr7/photo-patch/trekking-arm-rig.js'),openSurvey(signal)]),
   full?Promise.all([
    import('./traverse-runtime.mjs?build=everest-ascent-116'),
    import('./traverse-tether.mjs?build=khumbu-field-30'),
    import('./everest-peak-marker.mjs?build=khumbu-stride-31'),
    import('./everest-crown.mjs?build=khumbu-field-30'),
    import('./traverse-glacier-table.mjs?build=khumbu-field-30'),
    import('./traverse-field-rhythm.mjs?build=everest-ascent-116'),
    import('./traverse-material.mjs?build=khumbu-field-30'),
   ]):Promise.resolve(null),
  ]);
 }catch(e){uninstallNet();throw e;}
 void rapierWarm;
 if(signal.aborted){uninstallNet();throwAbort();}
 const [T,{GLTFLoader},{createClimberEquipment},{applyClimberFinish},{createTrekkingArmRig},survey]=sceneDeps;
 const low=matchMedia('(pointer:coarse)').matches||host.clientWidth<=700;
 const QUALITY_KEY='everest.quality.v1';
 let qualityMode='auto';
 try{const storedQ=storage?.getItem?.(QUALITY_KEY);if(storedQ==='auto'||storedQ==='fast'||storedQ==='cinema')qualityMode=storedQ;}catch{}
 const renderer=new T.WebGLRenderer({antialias:!low&&(devicePixelRatio||1)<1.5&&qualityMode==='fast',alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:qa,
  logarithmicDepthBuffer:false});
 let isSoftwareRenderer=false;
 try{
  const gl=renderer.getContext();
  const dbg=gl?.getExtension?.('WEBGL_debug_renderer_info');
  const unmasked=dbg?String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)||''):'';
  const rStr=unmasked+' '+String(gl?.getParameter?.(gl.RENDERER)||'');
  if(/llvmpipe|swiftshader|software|mesa/i.test(rStr))isSoftwareRenderer=true;
 }catch{}
 // Allow real mobile hardware GPUs (e.g., Apple GPU on iPhone 15) to run Cinema-Lite by default; keep software renderers on fast.
 let activeTier=qualityMode==='cinema'?'cinema':qualityMode==='fast'?'fast':(isSoftwareRenderer?'fast':'cinema');
 renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=(low||isSoftwareRenderer)?T.PCFShadowMap:T.PCFSoftShadowMap;
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.AgXToneMapping??T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.10;
 const pixels=fieldPixelBudget(devicePixelRatio||1,low);
 const cinemaPost=createEverestCinemaPost({T,renderer,low,initialTier:activeTier});
 activeTier=cinemaPost.getTier();
 pixels.setMode(qualityMode==='auto'?(activeTier==='fast'?'fast':'auto'):qualityMode);
 let hostW=host.clientWidth||0,hostH=host.clientHeight||0;
 if(hostW>0&&hostH>0)pixels.resize(hostW,hostH);
 renderer.setPixelRatio(pixels.value());
 const hostRO=typeof ResizeObserver!=='undefined'?new ResizeObserver(entries=>{
  const r=entries[entries.length-1]?.contentRect;
  if(r&&r.width>0&&r.height>0){hostW=Math.round(r.width);hostH=Math.round(r.height);}
  else{hostW=host.clientWidth||hostW;hostH=host.clientHeight||hostH;}
 }):null;
 hostRO?.observe(host);
 const canvas=renderer.domElement;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',stages?'珠峰南坡的三个实地现场':full?'大本营至珠峰顶峰的米制实地地形':'西冰斗至洛子壁脚的米制实地地形');host.prepend(canvas);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(66,1,.1,90000);camera.userData.traverseFrame=!!full;
 const sky=makeCwmAtmosphere({THREE:T,scene,sampleHeight:survey.sample});
 sky.terrainUniforms.uAlpFastMode={value:activeTier==='fast'?1:0};
 const shadowRes=low?1024:(activeTier==='fast'?1024:1536);
 sky.sun.castShadow=true;sky.sun.shadow.mapSize.set(shadowRes,shadowRes);Object.assign(sky.sun.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:40,far:300});sky.sun.shadow.camera.updateProjectionMatrix();sky.sun.shadow.bias=-.00016;sky.sun.shadow.normalBias=.024;
 let staticFrame=0,envMapDirty=true,envMapDelay=0,weatherSnap=false;
 let shadowFrameCounter=0,shadowDirty=true,lastTerrainCampCulled=false,surfaceDirty=true,lastSurfaceZoom=NaN,lastMidCacheRev=-1;
 const lastShadowPos=[NaN,NaN,NaN],lastShadowSun=[NaN,NaN,NaN];
 const paintIfPaused=()=>{if(!disposing&&still&&!document.hidden&&!staticFrame)staticFrame=requestAnimationFrame(()=>{staticFrame=0;if(still&&!disposing&&!document.hidden)draw(0);});};
 setStage(full?'2/3 正在展开昆布冰川、珠峰南坡与 3D 攀登者':'2/3 正在展开冰斗地形与 3D 攀登者');
 let terrain,contact,dressing,climber,wallParty,range,printOwner,campRibbons,disposing=false,done=false;
 let summitField=null,trip=null,mid=null,tether=null,valleyLook=null,peak=null,peakCrown=null,glacierTable=null,field=null,rhythm=null,megaVista=null,vistaLandmarks=null,freerideCourse=null,alpineGeology=null,weatherSys=null,lastWeather=null;
 let ascentDirector=null,ascentWorldFx=null,livingMountain=null,ascentSolarHour=null,userMoodOverridden=false,userWeatherOverridden=false,activeFlyoverCam=null,lastAscentState=null;
 let descentGear=null,descentFx=null,skiMode=null,glideMode=null,descentMode='walk',descentPos=null,camManualCooldown=0,shadowFrustumMode='walk',lightingMoodIdx=0;
 let activeLineId=null,lastDropOrigin=null,lastDropYaw=null,baseSlowMo=0,customSolarHour=null,gazeMode=false,gazeFov=52,gazeHideClimber=false;
 let climberGlbBuf=null,loadoutSwapping=false,pendingLoadout=null;
 class CachedClimberGLTFLoader extends GLTFLoader{
  async loadAsync(url,onProgress){
   if(typeof url==='string'&&url.includes('climber-web.glb')){
    if(!climberGlbBuf){
     const resp=await fetch(url,{cache:'force-cache',signal});
     if(!resp.ok)throw new Error('HTTP '+resp.status);
     climberGlbBuf=await resp.arrayBuffer();
    }
    const basePath=url.slice(0,url.lastIndexOf('/')+1);
    return this.parseAsync(climberGlbBuf.slice(0),basePath);
   }
   return super.loadAsync(url,onProgress);
  }
 }
 // Defer 5 MB Base Camp tents/sky when booting directly onto Summit / Ski / Paraglide / High Camps (streams lazily in background!)
 const deferCamp=Boolean(full&&initialStop&&initialStop!=='base'&&!stages);
 // Kick off 4 MB PR7 climber GLB download immediately in parallel with near surface, terrain, and traverse!
 const climberLoader=createJourneyClimberLoader(T,{GLTFLoader:CachedClimberGLTFLoader,createClimberEquipment,applyClimberFinish,createTrekkingArmRig,
  createSnowFootprints(scene,support,opt){return printOwner=createSnowFootprints(scene,support,{...opt,capacity:300,lightAt:()=>lastLight?.localSun??.6});}});
 const climberPromise=climberLoader(scene,(x,z)=>visibleSupport(x,z),{posture:'loaded-walk',loadout:snapshot?.loadout,snowAt:(x,z)=>{if(!trip)return true;const k=trip.surface.materialAt(x,z,ground(x,z),0)?.id;return k==='snow'||k==='ice';},isCancelled:()=>signal.aborted});
 const nearPromise=createCwmNearSurface({THREE:T,renderer,signal,baseUrl:new URL('./cwm-near/',import.meta.url),deferDetail:full});
 const zoneMatsPromise=full?import('./traverse-zone-material.mjs?build=khumbu-camera-33').then(m=>m.makeZoneMaterials(T,sky,signal)):null;
 climberPromise.catch(()=>{});nearPromise.catch(()=>{});zoneMatsPromise?.catch(()=>{});
 // Wave 2: Run near surface, zone materials, climber GLB, openTraverse AND buildCwmTerrain ALL IN PARALLEL!
 let near;
 try{
  const [nr,tr,terr]=await Promise.all([
   nearPromise,
   full?fullMods[0].openTraverse(survey,nearPromise,signal,deferCamp?null:(r,base)=>loadRegisteredBasecamp(T,GLTFLoader,r,base,signal),stages?.selectedGate):Promise.resolve(null),
   buildCwmTerrain({T,scene,survey,sky,near:nearPromise,signal,full}),
  ]);
  near=nr;trip=tr;terrain=terr;
 }catch(e){uninstallNet();hostRO?.disconnect();climberGlbBuf=null;climberPromise.then(c=>c?.destroy?.()).catch(()=>{});nearPromise.then(n=>n?.dispose?.()).catch(()=>{});zoneMatsPromise?.then(m=>m?.dispose?.()).catch(()=>{});cinemaPost?.dispose();sky.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();throw e;}
 const route=trip?.g.points||survey.route,valid=trip?.valid||((x,z)=>Number.isFinite(survey.sample(x,z))&&x>survey.levels[0].minX+70&&z>survey.levels[0].minZ+70&&x<survey.levels[0].maxX-70&&z<survey.levels[0].maxZ-70);
 function ground(x,z){if(trip)return trip.ground(x,z);const base=survey.sample(x,z);if(!Number.isFinite(base))return NaN;
  return near.sampleAbsoluteHeight(x,z,base);}
 // A field visit never reads or rewrites coordinates of the previous 1:50 journey.
 const stageRoute=stages?.createStageRoute(trip);
 const saveKey=stages?.stageSaveKey||trip?.key||SAVE_KEY;
 let plannedLeg=null;
 let saved,rawSave,backupFailed=false;
 try{rawSave=storage?.getItem(saveKey);saved=(trip?.parse||parseSave)(rawSave,valid);
  if(stageRoute&&saved.status==='ok'&&(!stageRoute.locations.some(loc=>loc.id===saved.session.stageId)||stageRoute.edge(saved.session,saved.position[0],saved.position[2]) < -1))saved={status:'invalid'};}
 catch{saved={status:rawSave?'invalid':'empty'};}
 if(saved.summitPositionAdjusted&&storage){
  try{const key=saveKey+'-before-'+trip.summit.version;if(storage.getItem(key)==null)storage.setItem(key,rawSave);}
  catch{backupFailed=true;}
 }
 const invalidSave=saved.status==='invalid'||backupFailed;if(invalidSave)onSaveProblem('原记录无法读取，已保留。本次可以临时步行。');
 let session=saved.status==='ok'?saved.session:(trip?.begin||createTraverse)(snapshot);
 if(stageRoute && saved.status!=='ok')session.stageId='camp';
 const start=route[0],end=route.at(-1);
 // Booting directly into summit/ski/glide spawns contact physics ONCE at the summit instead of building Base Camp first.
 const initialSummitStop=Boolean(trip&&!stages&&(initialStop==='summit'||initialStop==='ski'||initialStop==='glide'));
 const initialFreerideStop=Boolean(trip&&!stages&&initialStop&&FREERIDE_LINES?.some?.(l=>l.id===initialStop));
 if(full&&!stages&&(saved.status!=='ok'||initialSummitStop||initialFreerideStop)&&session.snapshot&&(Math.abs((session.snapshot.hour??0)-7.4167)<0.25||(session.snapshot.date==='2026-11-05'&&Math.abs((session.snapshot.hour??0)-9.15)<0.25))){
  const m0=LIGHTING_MOODS[0];
  session.snapshot={...session.snapshot,date:m0.date,hour:m0.hour,cloudCover:m0.cloudCover};
 }
 function baseCampExitYaw(origin){
  const o=origin||[start.x,0,start.z];
  if(trip?.camp?.guide){
   const ctx=trip.rules.context(session,[o[0],ground(o[0],o[2]),o[2]],true);
   if(Number.isFinite(ctx?.bearing))return ctx.bearing;
  }
  const nx=trip?trip.rules.at(Math.min(trip.g.lengthM,16)):end;
  const baseYaw=Math.atan2(nx.x-o[0],nx.z-o[2]);
  const preferred=baseYaw-0.20;
  const blocked=trip?.camp?.solidAt?((x,z)=>trip.camp.solidAt(x,z)):null;
  if(!blocked)return preferred;
  const isClear=yaw=>{
   const u=Math.sin(yaw),v=Math.cos(yaw);
   for(let d=0.8;d<=70;d+=0.6){
    const x=o[0]+u*d,z=o[2]+v*d;
    if(blocked(x,z)||blocked(x+v*0.42,z-u*0.42)||blocked(x-v*0.42,z+u*0.42))return false;
   }
   return true;
  };
  for(const off of [-0.20,-0.22,-0.24,-0.18,-0.26,0]){
   if(isClear(baseYaw+off))return baseYaw+off;
  }
  return preferred;
 }
 const p=initialSummitStop?[end.x,ground(end.x,end.z),end.z]:(saved.status==='ok'?(trip?.camp?.safeStart(saved.position)??saved.position):[start.x,ground(start.x,start.z),start.z]);
 const isFreshBaseSpawn=Boolean(full&&trip&&!stages&&(!initialStop||initialStop==='base')&&!initialSummitStop&&!initialFreerideStop&&saved.status!=='ok');
 const bearing=isFreshBaseSpawn?baseCampExitYaw(p):(trip?trip.rules.context(session,p).bearing:Math.atan2(end.x-start.x,end.z-start.z));
 const cam=saved.status==='ok'&&!initialSummitStop?{...saved.view}:{yaw:bearing,pitch:.085,zoom:CAMERA_RANGE.start};
 cam.pitch=clamp(cam.pitch,-1.23,1.42);cam.zoom=clamp(cam.zoom,CAMERA_RANGE.min,CAMERA_RANGE.max);cam.targetZoom=cam.zoom;cam.fpv=false;cam.panoramaMode=false;
 cam.inBaseCamp=Boolean(descentMode==='walk'&&p[1]<5420);
 if(!cam.panoramaMode&&cam.inBaseCamp&&cam.targetZoom>16){cam.zoom=cam.targetZoom=16;}
 // Before manual zoom intent was saved, the summit arrival alone could dolly out to 8.2 m.
 cam.hasPulledBack=typeof cam.hasPulledBack==='boolean'?cam.hasPulledBack:cam.zoom>(session.summit?8.2:CAMERA_RANGE.start)+.01;
 let summitPan=null;let testAnchor=null,testStop=0,scenicSeen=session.highestStationM>=1810,wallLook=null;
 let openingTitle=(isFreshBaseSpawn&&!matchMedia('(prefers-reduced-motion:reduce)').matches)
  ?{active:true,elapsed:0,duration:3.5,startYaw:bearing+0.34,endYaw:bearing,startPitch:0.19,endPitch:0.085,startZoom:11.5,endZoom:CAMERA_RANGE.start}
  :null;
 if(openingTitle){cam.yaw=openingTitle.startYaw;cam.pitch=openingTitle.startPitch;cam.zoom=cam.targetZoom=openingTitle.startZoom;}
 let trailTurn=null,autoCruise=false,moveVelU=0,moveVelV=0,stridePhase=0,strideAmp=0,pitonKickTimer=0,avalancheRumbleTimer=0,wonderFocusTimer=0,lastTempC=-17;
 let emptyTapTimer=0,lastEmptyTap={time:0,x:0,y:0},lastCruiseStopMs=-1000;
 function cancelOpeningTitle(){
  if(!openingTitle?.active)return;
  openingTitle.active=false;openingTitle=null;
  cam.targetZoom=Math.min(cam.targetZoom,CAMERA_RANGE.start);
  cam.hasPulledBack=false;
  ascentDirector?.setOpeningTitle?.(false,1);
  if(lastAscentState)lastAscentState={...lastAscentState,openingTitle:{active:false,progress:1}};
 }
 let faceYaw=saved.status==='ok'&&!initialSummitStop&&Number.isFinite(saved.view.faceYaw)?saved.view.faceYaw:bearing,still=false,lastSpeed=0,grade=0,gradeSmoothed=0,moving=false,poseClock=0,dirty=true,lastPoseTime=-1,lastSaveAt=-1,lastStatus=-1,lastLight=null,lastRenderSec=0;
 const avatarPos=new T.Vector3();let renderCount=0;
 const crossingFrames=trip?trip.rules.gates.filter(g=>g.kind==='bridge'||g.kind==='ridge'):[];
 const headLamp=new T.SpotLight(0xfff1dd,0,25,.64,.97,2);scene.add(headLamp,headLamp.target);
 function shutdown(){
  if(disposing)return;disposing=true;clearTimeout(emptyTapTimer);emptyTapTimer=0;hostRO?.disconnect();climberGlbBuf=null;pendingLoadout=null;cancelAnimationFrame(staticFrame);cinemaPost?.dispose();alpineGeology?.dispose();weatherSys?.dispose();livingMountain?.dispose?.();ascentWorldFx?.dispose?.();freerideCourse?.dispose?.();vistaLandmarks?.dispose();megaVista?.dispose();descentGear?.dispose();descentFx?.dispose();campRibbons?.dispose();document.removeEventListener('visibilitychange',paintIfPaused);summitField?.dispose();valleyLook?.dispose();rhythm?.dispose();field?.dispose();glacierTable?.dispose();peak?.dispose();peakCrown?.dispose();tether?.dispose();wallParty?.dispose();contact?.dispose();dressing?.dispose();mid?.dispose();trip?.dispose();range?.dispose();terrain?.dispose();sky.dispose();
  printOwner?.dispose();climber?.destroy();near.dispose();
  const gs=new Set(),ms=new Set(),ts=new Set(),sk=new Set();scene.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.skeleton)sk.add(o.skeleton);for(const m of o.material?[o.material].flat():[]){ms.add(m);for(const t of Object.values(m))if(t?.isTexture)ts.add(t);}});
  gs.forEach(v=>v.dispose());ts.forEach(v=>v.dispose());ms.forEach(v=>v.dispose());sk.forEach(v=>v.dispose());scene.clear();renderer.renderLists.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();
 }
 const abortHandle=()=>{if(done)shutdown();};signal.addEventListener('abort',abortHandle,{once:true});
 try{
  if(signal.aborted)throwAbort();setStage('3/3 正在初始化实地碰撞与速降装备');
  if(trip){
   trip.camp?.attach(scene,true);
   if(trip.camp?.horizon){for(const patch of terrain.mesh.children)trip.camp.maskGround(patch.material);trip.camp.maskGround(terrain.footMaterial);}
   mid=await trip.attachSurface({T,scene,sky,terrain,matsPromise:zoneMatsPromise});
   tether=fullMods[1].makeTraverseTether(T,scene);
  }
  // Await contact physics AND the already-in-flight climber GLB in parallel!
  const [ct,cl]=await Promise.all([
   makeCwmContact(T,scene,mid?.footMaterial||terrain.footMaterial,ground,mid?.substrate||terrain.substrate,[p[0],ground(p[0],p[2]),p[2]],mid?.prepare),
   climberPromise,
  ]);
  contact=ct;climber=cl;
  if(typeof climber?.setLoadout==='function')climberGlbBuf=null;
  if(signal.aborted)throwAbort();mid?.bindContact(contact);
  if(trip&&trip.rules.wallFooting)contact.installWallFooting(trip.rules.wallFooting,()=>trip.rules.usingWallFooting(session));
  syncSurface();
  if(trip){
    const {createEverestLandmark}=fullMods[2],{createEverestCrown}=fullMods[3];
    summitField=createSummitArrival({T,scene,registration:trip.summit,ground,signal,onTension:()=>onArrival('summit-rope'),invalidate:()=>{invalidateCameraCache();dirty=true;paintIfPaused();},mask(apply){
      for(const patch of terrain.mesh.children){if(patch.material?.userData.khumbuSurveyLevel)apply(patch.material);}
      apply(terrain.footMaterial);mid.maskGround(apply);range?.maskGround(apply);
    }});
    peakCrown=createEverestCrown({T,terrain,survey,signal});
    peak=createEverestLandmark({T,host,scene,survey,terrain,sampleHeight:trip.g.sample,sampleDrawn:(x,z)=>peakCrown.renderedHeight(x,z,mid?.substrate(x,z)??terrain.substrate(x,z)),summitWeather:()=>trip.summitWeather(session)});
  }
  dressing=trip?trip.dress({T,scene,visibleGround:stageRoute?drawnWallGround:undefined,entryRingAtFoot:!!stageRoute}):dressCwm(T,scene,route,ground);
  if(trip){
    const campDressing=dressing;
    const stageCamp=stageRoute?trip.camp:null;
    if(stageCamp)campRibbons=createCampWindRibbons({T,scene,camp:stageCamp,support:drawnWallGround});
    import('./traverse-approach-party.mjs?build=everest-ascent-116').then(({withApproachParty})=>{
      if(!disposing&&!signal.aborted&&dressing===campDressing)
        dressing=withApproachParty(campDressing,{T,scene,route:trip.g,sample:ground,signal,session:()=>session,camp:stageCamp,campGround:drawnWallGround,GLTFLoader});
    }).catch(e=>{if(!signal.aborted)console.warn('离营绳队暂未载入',e);});
  }
  if(trip)glacierTable=fullMods[4].makeGlacierTable({T,scene,trip});
  if(trip){
    const {createFieldRhythm}=fullMods[5],{sharedTrailAtlas}=fullMods[6];
    rhythm=createFieldRhythm({T,scene,trip,atlas:sharedTrailAtlas(T,trip.surface)});trip.rules.setExposureSampler(rhythm.exposureAt);
  }
  if(trip){field=trip.makeField({T,scene,camera,dressing,onSound:onArrival,footSurface:contact.support});
    rhythm?.ensure(contact.position);
    trip.rules.setCampObjects((x,z)=>!canOccupy(x,z),trip.camp?.guide);
    if(isFreshBaseSpawn){
     const aisleYaw=baseCampExitYaw(contact.position);
     if(Number.isFinite(aisleYaw)){
      faceYaw=aisleYaw;
      if(openingTitle){openingTitle.endYaw=aisleYaw;openingTitle.startYaw=aisleYaw+0.34;cam.yaw=openingTitle.startYaw;}
      else{cam.yaw=aisleYaw;}
     }
    }
  }
  if(full){valleyLook=createValleyLook({T,host,terrain,survey,signal,loadTexture:bitmapTexture,invalidate:paintIfPaused});valleyLook.prepareEntry(p,cam.zoom);document.addEventListener('visibilitychange',paintIfPaused);
    megaVista=createEverestMegaVista({T,scene,sky,signal,onReady:()=>{if(!disposing){dirty=true;paintIfPaused();}}});
  }
  // Rendered-surface height sampler synced with active 2m mid mesh & micro-relief landforms while excluding suppressed summitField height!
  const renderedGround=(x,z)=>{
    const ms=mid?.substrateIfActive?.(x,z);
    if(Number.isFinite(ms))return ms;
    if(trip?.surface?.microRelief?.hasNear?.(x,z,8)){
      const bg=trip?.baseGround?.(x,z)??ground(x,z);
      const campH=trip?.camp?.sample?.(x,z,bg);
      const post=trip.surface.microRelief.postCampHeight?.(x,z)||0;
      const h=(Number.isFinite(campH)?campH:bg)+post;
      if(Number.isFinite(h))return h;
    }
    const ts=terrain.substrate(x,z);
    return Number.isFinite(ts)?ts:(trip?.baseGround?.(x,z)??ground(x,z));
  };
  if(full&&trip){
    vistaLandmarks=createEverestVistaLandmarks({T,scene,ground:renderedGround,sky});
    freerideCourse=createEverestFreerideCourse(T,scene,{ground:renderedGround,sky,storage});
    alpineGeology=createEverestAlpineGeology({T,scene,ground:renderedGround,sky});
    weatherSys=createEverestWeatherSystem({T,scene,sky,survey,low});
    descentGear=createEverestDescentGear(T,scene);
    descentFx=createEverestDescentFx(T,scene,{ground:renderedGround,sky});
    if(!stages){
     ascentDirector=createAscentDirector({
      trip,ground,storage,
      prepareTerrain:(x,z)=>mid?.prepare?.(x,z),
      onEvent(type,payload){
       if(type==='scan'&&payload?.pos){
        const stM=Number.isFinite(payload.stationM)?payload.stationM:(lastAscentState?.stationM??trip?.rules?.nearest?.(payload.pos[0],payload.pos[2])?.stationM??0);
        ascentWorldFx?.triggerScanWave(payload.pos,cam.yaw,stM);
       }else if(type==='piton'&&payload?.pos){
        const stM=Number.isFinite(payload.stationM)?payload.stationM:(payload.piton?.stationM??lastAscentState?.stationM??trip?.rules?.nearest?.(payload.pos[0],payload.pos[2])?.stationM??0);
        pitonKickTimer=0.25;
        ascentWorldFx?.addPlacedPiton(payload.pos,cam.yaw,stM);
       }else if(type==='cairn-like'&&payload?.cairn?.id)ascentWorldFx?.setCairnLiked(payload.cairn.id);
       else if(type==='cairn-placed'&&payload?.pos){
        const flagPos=payload.isSummit&&payload.auto?computeSummitFlagPos(activePos()):payload.pos;
        if(payload.isSummit&&payload.auto){
         payload.pos=flagPos.slice();
         if(payload.cairn){
          payload.cairn.pos=flagPos.slice();
          payload.cairn.x=flagPos[0];payload.cairn.y=flagPos[1];payload.cairn.z=flagPos[2];
         }
        }
        const customFlagMsg=payload?.cairn?.text||payload?.message||'';
        ascentWorldFx?.addCustomFlag(flagPos,Boolean(payload.isSummit),cam.yaw,customFlagMsg);
        if(payload.isSummit&&still)paintIfPaused();
       }else if(type==='flyover-start'){
        clearTimeout(emptyTapTimer);emptyTapTimer=0;
        ascentWorldFx?.clearScan?.();
        if(gazeMode)toggleGazeMode(false);
        autoCruise=false;trailTurn=null;moveVelU=moveVelV=0;strideAmp=0;
        wallLook=summitPan=null;field?.reset?.();trip?.rules?.clearMovement?.();cam.panoramaMode=false;
        userMoodOverridden=false;userWeatherOverridden=false;customSolarHour=null;
        mid?.setSuspended?.(true);
        const dirV=new T.Vector3();camera.getWorldDirection(dirV);
        const startPos=[camera.position.x,camera.position.y,camera.position.z];
        const startLook=[camera.position.x+dirV.x*24,camera.position.y+dirV.y*24,camera.position.z+dirV.z*24];
        ascentDirector?.seedFlyoverOrigin?.(startPos,startLook,camera.fov);
       }else if(type==='avalanche'&&payload?.pos){
        avalancheRumbleTimer=2.8;
        ascentWorldFx?.triggerAvalanche(payload.pos);
       }
       onArrival({type:'ascent-'+type,...(payload&&typeof payload==='object'?payload:{})},session.seconds);
       dirty=true;
      },
     });
     trip.rules.setObjectiveOverride?.((s,_pos)=>{
      if(!ascentDirector||ascentDirector.getMode()!=='curated'||s.leg!=='out')return null;
      const wf=(lastAscentState||ascentDirector.getState())?.wayfinding;
      if(!wf||!Number.isFinite(wf.stationM))return null;
      return {stationM:wf.stationM,label:wf.goalLabel,distM:wf.goalDistM,pos:wf.goalPos};
     });
     const propGround=(x,z)=>{
      const g=ground(x,z);
      const ts=terrain?.substrate?.(x,z);
      if(Number.isFinite(g)&&Number.isFinite(ts)&&g>5500&&g-ts>0.25&&g-ts<6.5){
       return ts;
      }
      return Number.isFinite(g)?g:renderedGround(x,z);
     };
     const fxGround=(x,z)=>{
      const base=propGround(x,z);
      if(summitField?.weight>0.05&&base>8780){
       const sh=summitField.heightAt(x,z,base);
       const vs=visibleSupport(x,z);
       const top=Math.max(
        Number.isFinite(base)?base:-Infinity,
        Number.isFinite(sh)?sh:-Infinity,
        Number.isFinite(vs)?vs:-Infinity
       );
       if(Number.isFinite(top))return top;
      }
      return base;
     };
     ascentWorldFx=createAscentWorldFx({T,scene,trip,ground:fxGround,signal});
     livingMountain=createLivingMountain({
      T,scene,trip,ground:propGround,sky,GLTFLoader,signal,
      onAmbientCue(cue,pl){onArrival({type:'ascent-ambient-cue',cue,...(pl&&typeof pl==='object'?pl:{})},session.seconds);},
     });
     const wm=ascentDirector.getWorldMarkers();
     const milestones=ASCENT_ACTS.map(a=>{const stM=a.isFinal?Math.max(0,a.goalM-4.5):a.goalM;const pt=trip.g.at(stM);return {id:a.id,stationM:stM,x:pt.x,y:pt.y,z:pt.z,yaw:pt.yaw,title:a.shortTitle};});
     ascentWorldFx.syncMarkers({...wm,milestones});
     ascentDirector.applyPackToSession(session);
     if(isFreshBaseSpawn){
      ascentSolarHour=ASCENT_ACTS[0].solarHour;
      ascentDirector.setOpeningTitle(Boolean(openingTitle?.active),0);
     }
     lastAscentState=ascentDirector.getState();
    }
    const emitCourseEvent=(t,pl)=>{onArrival(pl&&typeof pl==='object'?{type:t,...pl}:{type:t},session.seconds);dirty=true;};
    const skiObstacleAt=(x,y,z)=>{
      const geoHit=alpineGeology?.queryObstacle?.(x,y,z,0.48);
      if(geoHit)return geoHit;
      const gY=ground(x,z);
      if(Number.isFinite(gY)&&y>gY+2.2)return null;
      const isSolid=(px,pz)=>Boolean(dressing?.solidAt?.(px,pz)||field?.solidAt?.(px,pz)||glacierTable?.solidAt?.(px,pz)||rhythm?.solidAt?.(px,pz)||livingMountain?.solidAt?.(px,pz));
      if(!isSolid(x,z))return null;
      let nx=0,nz=0;
      const d=1.15;
      if(!isSolid(x+d,z))nx+=1;if(!isSolid(x-d,z))nx-=1;
      if(!isSolid(x,z+d))nz+=1;if(!isSolid(x,z-d))nz-=1;
      const len=Math.hypot(nx,nz);
      if(len>1e-3){nx/=len;nz/=len;}else{const s=Math.sin(skiMode?.yaw||0),c=Math.cos(skiMode?.yaw||0);nx=-s;nz=-c;}
      const kind=dressing?.solidAt?.(x,z)?'tent':'rock';
      return {kind,x,z,radius:0.85,topY:(Number.isFinite(gY)?gY:y)+2.2,nx,nz,pen:0.42};
    };
    skiMode=createEverestSkiMode({ground,valid,obstacleAt:skiObstacleAt,onEvent(ev,st){
      if(ev==='ski-land'){
        const impact=st?.normalImpact??st?.impactVy??st?.speed??8;
        const burst=st?.heavy?clamp(impact/7.5,0.9,1.55):clamp(impact/10,0.35,1.35);
        if(descentFx?.triggerLandingBurst)descentFx.triggerLandingBurst([st.x,st.y,st.z],burst);
        else descentFx?.burstLanding?.(st.x,st.y,st.z,st.speed||8);
      }else if(ev==='ski-tumble'){
        if(descentFx?.triggerLandingBurst)descentFx.triggerLandingBurst([st.x,st.y,st.z],1.65);
        else descentFx?.burstLanding?.(st.x,st.y,st.z,18);
      }else if(ev==='ski-scrape'){
        if(descentFx?.triggerLandingBurst)descentFx.triggerLandingBurst([st.x,st.y,st.z],0.85);
      }
      if(ev==='ski-finish-base'){
        session.summit=true;session.visits.push('滑雪返抵大本营');
        if(ascentDirector){
         const summary=ascentDirector.getExpeditionSummary(session,{mode:'ski',maxSpeedKmh:st?.maxSpeedKmh??st?.speedKmh??0,verticalDropM:st?.verticalDropM??session.descentM});
         onArrival({type:'ascent-expedition-complete',summary},session.seconds);
        }
      }
      if(activeLineId&&(ev==='ski-land'||ev==='ski-carve-boost'||ev==='ski-finish-base'||ev==='ski-jump'||ev==='ski-tumble')){
        freerideCourse?.notifyEvent?.(ev,{...st,onEvent:emitCourseEvent});
      }
      onArrival(st&&typeof st==='object'?{type:ev,...st}:ev,session.seconds);dirty=true;
    }});
    glideMode=createEverestGlideMode({ground,valid,onEvent(ev,st){
      if(ev==='glide-landed'){
        const impact=Math.abs(st?.sinkMps??st?.airspeed??6);
        if(descentFx?.triggerLandingBurst)descentFx.triggerLandingBurst([st.x,st.y,st.z],clamp(impact/6,0.35,1.2));
        else descentFx?.burstLanding?.(st.x,st.y,st.z,st.airspeed||6);
        if(activeLineId)freerideCourse?.notifyEvent?.(ev,{...st,onEvent:emitCourseEvent});
        // Seamlessly step back onto foot traversal at landing site!
        const lx=st.x,lz=st.z;
        baseSlowMo=0;
        descentMode='walk';descentPos=null;descentGear?.setMode('walk');
        cam.descentMode=null;cam.fpv=false;cam.panoramaMode=false;cam.targetZoom=CAMERA_RANGE.start;cam.pitch=0.06;
        contact.standAt(lx,lz);syncSurface();
        session.lastMeasured=contact.position.slice();
        if(st.atBase){
         session.summit=true;session.visits.push('滑翔伞降落大本营');
         if(ascentDirector){
          const summary=ascentDirector.getExpeditionSummary(session,{mode:'glide',maxSpeedKmh:st?.maxSpeedKmh??st?.airspeedKmh??0,verticalDropM:session.descentM});
          onArrival({type:'ascent-expedition-complete',summary},session.seconds);
         }
        }
        shadowDirty=true;dirty=true;save();
      }else if(activeLineId&&(ev==='glide-proximity'||ev==='glide-launch'||ev==='glide-airborne')){
        freerideCourse?.notifyEvent?.(ev,{...st,onEvent:emitCourseEvent});
      }
      onArrival(st&&typeof st==='object'?{type:ev,...st}:ev,session.seconds);
    }});
  }
  if(!trip&&survey.wallTrail?.length){
   try{const {createWallParty}=await import('./cwm-near/cwm-wall-party.mjs?build=everest-ascent-116');
    wallParty=createWallParty({THREE:T,scene,ground,visibleGround:(x,z)=>x>=contact.patch.minX&&x<contact.patch.maxX&&z>=contact.patch.minZ&&z<contact.patch.maxZ?contact.support(x,z):terrain.substrate(x,z),signal,wallTrail:survey.wallTrail.map(q=>({...q,y:ground(q.x,q.z)})),person:climber.root,GLTFLoader});if(Math.hypot(p[0]-end.x,p[2]-end.z)<180)await wallParty.ready;}
   catch(e){if(signal.aborted)throw e;console.warn('冰壁近区绳队尚未展开',e);}
  }
  // Stream distant valley backdrop NON-BLOCKING in background so first frame renders immediately!
  valleyLook?.finishEntry(p,cam.zoom)?.then(()=>{if(!disposing){dirty=true;paintIfPaused();}}).catch(()=>{});
  if(!initialStop)summitField?.prepare(p);
  if(signal.aborted)throwAbort();
  uninstallNet();
  done=true;
 }catch(error){uninstallNet();climberPromise.then(c=>c?.destroy?.()).catch(()=>{});shutdown();throw error;}
 let campLoadPromise=null;
 function ensureBaseCamp(){
  if(!trip||trip.camp||campLoadPromise||disposing||signal.aborted)return campLoadPromise;
  campLoadPromise=loadRegisteredBasecamp(T,GLTFLoader,trip.g,trip.baseGround,signal).then(c=>{
   if(disposing||signal.aborted||!c){c?.dispose?.();return null;}
   trip.setCamp(c);c.attach(scene);
   mid?.maskGround(m=>c.applyMaterial(m));
   if(c.horizon){for(const patch of terrain.mesh.children){if(patch.material?.userData.khumbuSurveyLevel)c.maskGround(patch.material);}c.maskGround(terrain.footMaterial);}
   trip.rules.setCampObjects((x,z)=>!canOccupy(x,z),c.guide);
   const q=activePos();
   if(descentMode==='walk'&&Math.hypot(q[0]-route[0].x,q[2]-route[0].z)<280){
    const safe=c.safeStart(contact.position);contact.standAt(safe[0],safe[2]);mid?.prepare?.(safe[0],safe[2]);syncSurface();invalidateCameraCache();
   }
   livingMountain?.resnapBaseCamp?.();
   shadowDirty=true;dirty=true;paintIfPaused();return c;
  }).catch(()=>{campLoadPromise=null;return null;});
  return campLoadPromise;
 }
 let lastSurfaceRevision=-1,sizeW=0,sizeH=0;
 const solarClock=()=>customSolarHour!==null?customSolarHour:activeFlyoverCam?.active?activeFlyoverCam.solarHour:(!userMoodOverridden&&ascentSolarHour!==null?ascentSolarHour:localHour(session));
 const solarDate=()=>(customSolarHour!==null||activeFlyoverCam?.active||(!userMoodOverridden&&ascentSolarHour!==null))?'2026-05-18':session.snapshot.date;
 let viewZ=Infinity,viewX=Infinity,viewLeg=null,bodyHiddenByWall=false,lastDescentPrepare=[NaN,NaN];
 const leftToggleV=new T.Vector3(),rightToggleV=new T.Vector3(),tmpTipL=new T.Vector3(),tmpTipR=new T.Vector3();
 function activePos(){return descentMode!=='walk'&&descentPos?descentPos:contact.position;}
 function computeSummitFlagPos(basePos){
  const p0=Array.isArray(basePos)&&Number.isFinite(basePos[0])&&Number.isFinite(basePos[2])?basePos:activePos();
  const sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw);
  const fx=p0[0]-cy*1.15+sy*0.20;
  const fz=p0[2]+sy*1.15+cy*0.20;
  const climberY=summitField?.weight>0?visibleSupport(p0[0],p0[2]):p0[1];
  const baseY=Number.isFinite(climberY)?climberY:p0[1];
  const vs=visibleSupport(fx,fz);
  const fy=Math.max(Number.isFinite(vs)?vs:baseY,baseY-0.08);
  return [fx,fy,fz];
 }
 function resetCameraFraming(){
  cam.bridgeFrame=cam.bridgeFrameTarget=0;
  cam.ridgeFrame=cam.ridgeFrameTarget=0;
  cam.wallFrame=cam.wallFrameTarget=0;
  cam.ridgeSide=undefined;
  cam.ridgeSideTarget=0;
  cam.shoulder=0;
  cam.crestWeight=cam.crestZoomBoost=cam.crestShoulderBoost=cam.crestFovBoost=cam.crestPitchBoost=0;
  cam.flowFov=cam.pitonKickY=cam.pitonKickFov=cam.pitonKickRoll=cam.strideBob=cam.strideSway=cam.windRoll=cam.rumbleX=cam.rumbleY=cam.bracingFrac=cam.summitHeroic=cam.wonderFocus=0;
  trailTurn=null;moveVelU=0;moveVelV=0;strideAmp=0;
  viewX=Infinity;
  viewZ=Infinity;
  viewLeg=null;
 }
 function syncSurface(){
  if(!contact)return;
  const q=activePos();
  const walking=descentMode==='walk';
  let recentered=false;
  if(mid){
   if(!walking&&(!Number.isFinite(lastDescentPrepare[0])||Math.hypot(q[0]-lastDescentPrepare[0],q[2]-lastDescentPrepare[1])>20)){
    mid.prepare(q[0],q[2]);lastDescentPrepare=[q[0],q[2]];recentered=true;
   }
   mid.update(contact.patch,q[0],q[2],cam.zoom,walking);
   if(walking)contact.setMaterial(mid.walkingMaterial(q[0],q[2]));
  }else terrain.updateClip(walking?contact.patch:{minX:0,minZ:0,maxX:0,maxZ:0},walking?1.6:0);
  const rev=contact.stats?.recenters??0;
  if(recentered||rev!==lastMidCacheRev){lastMidCacheRev=rev;invalidateCameraCache();}
  surfaceDirty=false;lastSurfaceZoom=cam.zoom;
 }
 function visibleSupport(x,z){const base=contact.support(x,z);return summitField?.heightAt(x,z,base)??base;}
 function drawnWallGround(x,z){
   const patch=contact.patch;
   return x>=patch.minX&&x<patch.maxX&&z>=patch.minZ&&z<patch.maxZ
     ? contact.support(x,z) : (mid?.substrate(x,z)??terrain.substrate(x,z));
 }
 function cameraGround(x,z){
  const base=ground(x,z);
  let top=Number.isFinite(base)?base:-Infinity;
  const ms=mid?.substrate(x,z);
  if(Number.isFinite(ms)&&ms>top)top=ms;
  const ts=terrain.substrate(x,z);
  if(Number.isFinite(ts)&&ts>top)top=ts;
  const cr=peakCrown?.renderedHeight(x,z,Number.isFinite(ms)?ms:ts);
  if(Number.isFinite(cr)&&cr>top)top=cr;
  const sm=summitField?.heightAt(x,z,Number.isFinite(top)?top:base);
  if(Number.isFinite(sm)&&sm>top)top=sm;
  return Number.isFinite(top)?top:base;
 }
 const geographic=(px,pz)=>({lat:28-pz/111195.08,lon:86.89+px/98180.7});
 function updatePose(dt){
  const pos=activePos(),isFpv=Boolean(cam.fpv&&!cam.panoramaMode&&!gazeMode);
  const hideForGaze=Boolean(gazeMode&&gazeHideClimber);
  const hideForFieldObs=Boolean(descentMode==='walk'&&field?.isActive?.());
  climber.setVisible(!hideForGaze&&!hideForFieldObs&&!isFpv&&cam.zoom>1.03&&cam.zoom<1700&&!bodyHiddenByWall);
  if(hideForGaze||cam.zoom>=1700){descentGear?.update({position:pos,facing:faceYaw,visible:false});return;}
  avatarPos.fromArray(pos);
  if(descentMode==='walk'&&summitField?.weight>0){avatarPos.y=visibleSupport(pos[0],pos[2]);}

  if(descentMode==='glide'&&glideMode?.active){
   const gl=glideMode.telemetry();
   const fpvEyeLift=isFpv?Math.max(0,camera.position.y-(pos[1]+1.56)):0;
   descentGear?.update({position:pos,facing:gl.yaw,glideState:gl,sky,time:session.seconds,visible:cam.zoom>1.03&&cam.zoom<1700,isFpv,fpvEyeLift});
   descentGear?.getBrakeToggleWorldPositions(leftToggleV,rightToggleV);
   climber.update({
    position:avatarPos,facing:gl.yaw,speed:0,grade:0,grounded:false,
    windMs:session.snapshot.windMps,packKg:session.snapshot.packKg??10,resetSerial:1,settled:true,
    movementMode:'glide',posture:'upright',contactLight:lastLight?.localSun??.7,
    glidePose:{roll:gl.roll,pitch:gl.pitch,leftBrake:gl.leftBrake,rightBrake:gl.rightBrake,leftToggle:leftToggleV.toArray(),rightToggle:rightToggleV.toArray()},
   },Math.max(0,Math.min(.1,dt)));
   return;
  }

  if(descentMode==='ski'&&skiMode?.active){
   const sk=skiMode.telemetry();
   const skiGround=(x,z)=>{const ms=mid?.substrate(x,z);return Number.isFinite(ms)?ms:(terrain.substrate(x,z)??ground(x,z));};
   if(sk.grounded){
    const drawnY=skiGround(pos[0],pos[2]);
    if(Number.isFinite(drawnY)&&drawnY>avatarPos.y-0.04)avatarPos.y=Math.max(avatarPos.y,drawnY)+0.045;
   }
   const skiPos=[avatarPos.x,avatarPos.y,avatarPos.z];
   climber.update({
    position:avatarPos,facing:sk.yaw,speed:0,grade:0,grounded:sk.grounded,
    windMs:session.snapshot.windMps,packKg:session.snapshot.packKg??10,resetSerial:1,settled:true,
    movementMode:'ski',posture:'upright',contactLight:lastLight?.localSun??.7,
    skiPose:{edge:sk.edge,tuck:sk.tuck,grounded:sk.grounded,speed:sk.speedMps,airGrab:sk.airGrab,airSpinDeg:sk.airSpinDeg,stompRecoil:sk.stompRecoil,tumbleFrac:sk.tumbleFrac,tumbleRoll:sk.tumbleRoll,vy:sk.vy,groundAt:skiGround},
   },Math.max(0,Math.min(.1,dt)));
   descentGear?.update({position:skiPos,facing:sk.yaw,skiState:sk,bones:climber.getBones?.(),sky,time:session.seconds,visible:cam.zoom>1.03&&cam.zoom<1700,isFpv,groundAt:skiGround});
   return;
  }

  const secured=session.line&&!session.line.approach&&trip?.rules.gates.find(q=>q.id===session.line.id)?.kind==='rope';
  const grip=summitField?.hand;
  const toward=secured?trip.rules.at(session.line.at).yaw:grip?Math.atan2(grip.x-pos[0],grip.z-pos[2]):faceYaw;
  const isBracing=Boolean(session.low||lastAscentState?.supplies?.bracing);
  climber.update({position:avatarPos,facing:toward,snowRopeGrip:grip,workingLine:secured?{stationM:session.line.at,footing:trip?.rules.footPose?.(session)}:null,speed:lastSpeed,grade:gradeSmoothed,grounded:contact.stats.grounded,
   windMs:session.snapshot.windMps,packKg:session.snapshot.packKg??10,resetSerial:1,settled:!moving,
   movementMode:secured?'climb':trip?.rules.gait.active?'run':'walk',posture:isBracing?'low':'upright',climbDistanceM:session.line?.at??0,bridgeBalance:bridgePose(),contactLight:lastLight?.localSun??.6},Math.max(0,Math.min(.1,dt)));
 }
 function bridgePose(){
   if(!trip||!session.line)return null;const q=trip.rules.gates.find(a=>a.id===session.line.id);if(q?.kind!=='bridge')return null;
   const p=contact.position,step=trip.rules.at(session.line.at),f=[Math.sin(step.yaw),0,Math.cos(step.yaw)];
   return {windMps:session.snapshot.windMps,bracing:!!session.line.arrest||!moving,offsetM:session.line.side,forward:f,handTarget:[p[0]+f[2]*.27,p[1]+1.04,p[2]-f[0]*.27],loadRatio:session.line.side/.25,reserveRatio:1-Math.abs(session.line.side)/.25};
 }
 // At the rope, a voluntary gaze traces two physically visible directions. It never moves the body or fakes an unobstructed summit.
 function startWallLook(){
   const v=contact.position;const at=trip?trip.g.stations.find(a=>a.id==='wall-foot'||a.id==='face-foot'):end;if(!at||Math.hypot(v[0]-at.x,v[2]-at.z)>(trip?42:18)||cam.zoom>11)return false;
   const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
   const yaw=10*Math.PI/180; // Geographic 170 degrees, on the visible side of the face.
   if(reduced){cam.yaw=yaw;cam.pitch=.395;dirty=true;return true;}
   wallLook={t:0,startYaw:cam.yaw,startPitch:cam.pitch};return true;
 }
 function guideView(dt){
   if(!wallLook)return;const q=wallLook;q.t+=Math.min(.10,dt);
   const blend=(a,b,v)=>{const x=clamp((v-a)/(b-a),0,1);return x*x*(3-2*x);};
   const mixAngle=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
   const a=blend(0,1.4,q.t),b=blend(1.55,3.15,q.t),c=blend(3.30,6.9,q.t);
   const rope=54*Math.PI/180,upper=59*Math.PI/180,side=4*Math.PI/180;
   cam.yaw=mixAngle(mixAngle(mixAngle(q.startYaw,rope,a),upper,b),side,c);
   cam.pitch=((q.startPitch*(1-a)+.20*a)*(1-b)+.51*b)*(1-c)+.405*c;
   if(q.t>=7)wallLook=null;
 }
 let windSampleTime=-10,lastWind=0;
 function draw(dt=0){
  if(disposing)return;
  const w=hostRO?(hostW||(hostW=host.clientWidth)):host.clientWidth;
  const h=hostRO?(hostH||(hostH=host.clientHeight)):host.clientHeight;
  if(!w||!h)return;
  if(w!==sizeW||h!==sizeH){pixels.resize(w,h);if(renderer.getPixelRatio()!==pixels.value())renderer.setPixelRatio(pixels.value());renderer.setSize(w,h,false);camera.userData.compactGround=w<=355&&h<=640;camera.aspect=w/h;camera.updateProjectionMatrix();sizeW=w;sizeH=h;}
  const safeDt=Math.min(.1,Math.max(0,dt));
  if(openingTitle?.active&&descentMode==='walk'){
   if(renderCount>=1&&safeDt>0){
    const nowMs=performance.now();
    if(!openingTitle.startMs)openingTitle.startMs=nowMs;
    openingTitle.elapsed=Math.max(openingTitle.elapsed+safeDt,(nowMs-openingTitle.startMs)*0.001);
   }
   const prog=clamp(openingTitle.elapsed/openingTitle.duration,0,1);
   const ease=prog*prog*prog*(prog*(prog*6-15)+10);
   cam.yaw=openingTitle.startYaw+Math.atan2(Math.sin(openingTitle.endYaw-openingTitle.startYaw),Math.cos(openingTitle.endYaw-openingTitle.startYaw))*ease;
   cam.pitch=openingTitle.startPitch+(openingTitle.endPitch-openingTitle.startPitch)*ease;
   cam.zoom=cam.targetZoom=openingTitle.startZoom+(openingTitle.endZoom-openingTitle.startZoom)*ease;
   cam.hasPulledBack=false;
   ascentDirector?.setOpeningTitle?.(prog<1,prog);
   if(lastAscentState)lastAscentState={...lastAscentState,openingTitle:{active:prog<1,progress:prog}};
   if(prog>=1){
    cam.yaw=faceYaw=openingTitle.endYaw;
    cam.pitch=openingTitle.endPitch;
    cam.zoom=cam.targetZoom=openingTitle.endZoom;
    openingTitle=null;
    ascentDirector?.setOpeningTitle?.(false,1);
    if(lastAscentState)lastAscentState={...lastAscentState,openingTitle:{active:false,progress:1}};
   }
  }
  if(trailTurn&&descentMode==='walk'){
   trailTurn.t+=safeDt;
   const u=clamp(trailTurn.t/trailTurn.dur,0,1),ease=u*u*(3-2*u);
   cam.yaw=trailTurn.startYaw+Math.atan2(Math.sin(trailTurn.targetYaw-trailTurn.startYaw),Math.cos(trailTurn.targetYaw-trailTurn.startYaw))*ease;
   if(Number.isFinite(trailTurn.targetPitch)&&Number.isFinite(trailTurn.startPitch)){
    cam.pitch=trailTurn.startPitch+(trailTurn.targetPitch-trailTurn.startPitch)*ease;
   }
   if(u>=1)trailTurn=null;
  }
  if(summitPan&&descentMode==='walk'){
   summitPan.t+=safeDt;
   const dur=Number.isFinite(summitPan.dur)?summitPan.dur:9.0;
   const t=clamp(summitPan.t/dur,0,1),ease=t*t*(3-2*t);
   const baseYaw=Number.isFinite(summitPan.startYaw)?summitPan.startYaw:(summitPan.yaw||cam.yaw);
   const basePitch=Number.isFinite(summitPan.startPitch)?summitPan.startPitch:0.042;
   const sweep=Number.isFinite(summitPan.sweepRad)?summitPan.sweepRad:1.02;
   cam.yaw=baseYaw+sweep*ease;
   cam.pitch=basePitch+(0.062-basePitch)*ease;
   cam.targetZoom=4.6+(5.4-4.6)*ease;
   if(t>=1)summitPan=null;
  }
  guideView(dt);const visibleZoom=range?cam.targetZoom:Math.min(cam.targetZoom,4300);cam.zoom=Math.exp(Math.log(visibleZoom)+(Math.log(cam.zoom)-Math.log(visibleZoom))*Math.exp(-safeDt*14));
  if(cam.zoom<=CAMERA_RANGE.start+.005&&cam.targetZoom<=CAMERA_RANGE.start+.005)cam.hasPulledBack=false;
  if(cam.targetZoom>4300&&!range)requestRange();
  let pos=activePos();
  cam.inBaseCamp=Boolean(descentMode==='walk'&&pos[1]<5420);

  // Dynamic shadow camera frustum sizing (wider during ski/glide so boulders, seracs & canopy cast crisp real shadows!)
  if(shadowFrustumMode!==descentMode){
   shadowFrustumMode=descentMode;
   const r=descentMode==='glide'?44:descentMode==='ski'?38:26;
   Object.assign(sky.sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r});
   sky.sun.shadow.camera.updateProjectionMatrix();
   shadowDirty=true;
  }

  // Smooth chase camera alignment during Skiing & Paragliding (yields immediately to manual drag & gazeMode!)
  if(camManualCooldown>0&&!gazeMode)camManualCooldown=Math.max(0,camManualCooldown-safeDt);
  cam.clock=session.seconds;
  let activeSkiTel=null,activeGlideTel=null;
  if(descentMode==='ski'&&skiMode?.active){
   const sk=activeSkiTel=skiMode.telemetry();
   cam.descentMode='ski';cam.descentSpeed=sk.speedMps;cam.descentEdge=sk.edge;cam.descentTuck=sk.tuck??0;cam.grounded=sk.grounded;
   cam.descentBoost=sk.boostFrac??0;cam.stompRecoil=sk.stompRecoil??0;cam.impactShake=sk.impactShake??0;cam.descentProximity=0;
   if(camManualCooldown<=0&&!gazeMode){
    const diff=Math.atan2(Math.sin(sk.yaw-cam.yaw),Math.cos(sk.yaw-cam.yaw));
    const yawRate=cam.fpv?7.6:6.4;
    const targetPitch=cam.fpv?-0.14:-0.15;
    cam.yaw+=diff*(1-Math.exp(-safeDt*yawRate));
    cam.pitch+=(targetPitch-cam.pitch)*(1-Math.exp(-safeDt*2.6));
   }
   if(cam.fpv&&!gazeMode){
    const off=Math.atan2(Math.sin(cam.yaw-sk.yaw),Math.cos(cam.yaw-sk.yaw));
    cam.yaw=sk.yaw+clamp(off,-0.46,0.46);
    cam.pitch=clamp(cam.pitch,-0.62,0.48);
   }
  }else if(descentMode==='glide'&&glideMode?.active){
   const gl=activeGlideTel=glideMode.telemetry();
   cam.descentMode='glide';cam.descentSpeed=gl.airspeedMps;cam.descentEdge=gl.roll;cam.grounded=false;
   cam.descentBoost=gl.boostFrac??0;cam.stompRecoil=0;cam.impactShake=0;cam.descentProximity=gl.proximityFrac??0;
   if(camManualCooldown<=0&&!gazeMode){
    const diff=Math.atan2(Math.sin(gl.yaw-cam.yaw),Math.cos(gl.yaw-cam.yaw));
    const yawRate=cam.fpv?6.8:3.6;
    const targetPitch=cam.fpv?-0.05:-0.17;
    cam.yaw+=diff*(1-Math.exp(-safeDt*yawRate));
    cam.pitch+=(targetPitch-cam.pitch)*(1-Math.exp(-safeDt*2.4));
   }
   if(cam.fpv&&!gazeMode){
    // Clamp GoPro harness gaze within ±26° (±0.46 rad) of flight heading so twin black risers never cross center-screen
    const off=Math.atan2(Math.sin(cam.yaw-gl.yaw),Math.cos(cam.yaw-gl.yaw));
    cam.yaw=gl.yaw+clamp(off,-0.46,0.46);
    cam.pitch=clamp(cam.pitch,-0.60,0.45);
   }
  }else{
   cam.descentMode=null;cam.descentSpeed=0;cam.descentEdge=0;cam.grounded=true;
   cam.descentBoost=0;cam.stompRecoil=0;cam.impactShake=0;cam.descentProximity=0;
  }
  cam.gazeMode=gazeMode;
  cam.gazeFov=gazeFov;

  if(trip&&descentMode==='walk'){
   const moved=Math.hypot(pos[0]-viewX,pos[2]-viewZ),fresh=moved>40;
   if(moved>1.5||viewLeg!==session.leg){viewX=pos[0];viewZ=pos[2];viewLeg=session.leg;const where=trip.rules.nearest(viewX,viewZ),st=where.stationM;
     camera.userData.openGroundM=trip.rules.gates.reduce((gap,g)=>Math.min(gap,Math.max(0,g.startM-st,st-g.endM)),100);
     const pockets=trip.rules.wallFooting;
     if(pockets){const gap=Math.max(0,pockets.startM-st,st-pockets.endM);
      const near=clamp(1-gap/8,0,1)*clamp(1-where.acrossM/13,0,1);
      cam.wallFrameTarget=near*near*(3-2*near);if(fresh||!Number.isFinite(cam.wallFrame))cam.wallFrame=cam.wallFrameTarget;}
     for(const gate of crossingFrames){
       const ridge=gate.kind==='ridge',gap=Math.max(0,gate.startM-st,st-gate.endM);
       const a=clamp(1-gap/(ridge?22:13),0,1),side=clamp(1-Math.max(0,where.acrossM-3)/(ridge?18:9),0,1);
       const key=gate.kind+'Frame',weight=a*a*(3-2*a)*side*side*(3-2*side);
       cam[key+'Target']=weight;if(fresh||!Number.isFinite(cam[key]))cam[key]=weight;
       if(ridge&&a>0){
        const before=trip.g.at(st-7),after=trip.g.at(st+7),dir=session.leg==='back'?-1:1;
        const span=Math.max(.01,Math.hypot(after.x-before.x,after.z-before.z)),fx=(after.x-before.x)*dir/span,fz=(after.z-before.z)*dir/span;
        const obstruction=Math.max((ground(pos[0]+fx*9,pos[2]+fz*9)-pos[1]-1.65)/9,(ground(pos[0]+fx*19,pos[2]+fz*19)-pos[1]-1.65)/19);
        const rise=clamp((obstruction-.09)/.40,0,1);
        cam.ridgeSideTarget=dir*(2.55+4.6*rise*rise*(3-2*rise));if(fresh)cam.ridgeSide=cam.ridgeSideTarget;
       }
     }
   }
   const follow=1-Math.exp(-5*safeDt);
   cam.wallFrame=(cam.wallFrame||0)+((cam.wallFrameTarget||0)-(cam.wallFrame||0))*follow;
   cam.bridgeFrame+=(cam.bridgeFrameTarget-cam.bridgeFrame)*follow;
   cam.ridgeFrame+=(cam.ridgeFrameTarget-cam.ridgeFrame)*follow;
   if(cam.ridgeFrame>.0001){const aim=cam.ridgeSideTarget||0;
    cam.ridgeSide=Number.isFinite(cam.ridgeSide)?cam.ridgeSide+(aim-cam.ridgeSide)*(1-Math.exp(-4*safeDt)):aim;
   }else cam.ridgeSide=undefined;

   // Tactile walk cinematography: Crest crane, Cadence Flow FOV surge, Piton kick, Stride bob, Crosswind roll, Brace dip, Summit heroic, Wonder focus
   const cr=lastAscentState?.crest;
   const allowJuice=!gazeMode&&!openingTitle?.active;
   const crActive=Boolean(allowJuice&&(cr?.active||(cr?.weight||0)>0.004));
   cam.crestWeight=crActive?(cr.weight||0):0;
   cam.crestZoomBoost=crActive?(cr.zoomBoost||0):0;
   cam.crestShoulderBoost=crActive?(cr.shoulderBoost||0):0;
   cam.crestFovBoost=crActive?(cr.fovBoost||0):0;
   cam.crestPitchBoost=crActive?(cr.pitchBoost||0):0;

   const flowTierNow=lastAscentState?.cadence?.flowTier||0;
   const targetFlowFov=allowJuice?(flowTierNow>=3?4.4:flowTierNow>=2?2.2:0):0;
   cam.flowFov=(cam.flowFov||0)+(targetFlowFov-(cam.flowFov||0))*(1-Math.exp(-5.5*safeDt));

   if(pitonKickTimer>0){
    pitonKickTimer=Math.max(0,pitonKickTimer-safeDt);
    const ku=pitonKickTimer/0.25;
    cam.pitonKickY=-Math.sin(ku*Math.PI)*0.085;
    cam.pitonKickFov=Math.sin(ku*Math.PI)*2.6;
    cam.pitonKickRoll=Math.sin(ku*Math.PI*2)*0.018*ku;
   }else{
    cam.pitonKickY=cam.pitonKickFov=cam.pitonKickRoll=0;
   }

   if(wonderFocusTimer>0)wonderFocusTimer=Math.max(0,wonderFocusTimer-safeDt);
   const targetWonder=allowJuice&&wonderFocusTimer>0?Math.sin(clamp(wonderFocusTimer/3.2,0,1)*Math.PI):0;
   cam.wonderFocus=(cam.wonderFocus||0)+(targetWonder-(cam.wonderFocus||0))*(1-Math.exp(-5.0*safeDt));

   const isBraced=Boolean(session.low||lastAscentState?.supplies?.bracing);
   cam.bracingFrac=(cam.bracingFrac||0)+((isBraced?1:0)-(cam.bracingFrac||0))*(1-Math.exp(-7.5*safeDt));

   const isSummitWalk=Boolean(session.leg==='summit'||session.summit||pos[1]>=8820);
   cam.summitHeroic=(cam.summitHeroic||0)+((isSummitWalk&&!gazeMode?1:0)-(cam.summitHeroic||0))*(1-Math.exp(-3.5*safeDt));

   cam.strideBob=allowJuice?Math.sin(stridePhase)*0.045*strideAmp:0;
   cam.strideSway=allowJuice?Math.cos(stridePhase*0.5)*0.018*strideAmp:0;

   const gSt=lastAscentState?.gust;
   const gustOn=allowJuice&&(gSt?.state==='active'||gSt?.state==='warning');
   const gInt=gustOn?clamp(gSt.intensity||0,0,1):0;
   const gAtten=gSt?.sheltered||isBraced?0.28:1.0;
   const windOsc=0.72+0.28*Math.sin(session.seconds*5.6+Math.sin(session.seconds*2.1));
   const targetRoll=gustOn?0.035*gInt*windOsc*gAtten:0;
   cam.windRoll=(cam.windRoll||0)+(targetRoll-(cam.windRoll||0))*(1-Math.exp(-5.0*safeDt));

   let rAmp=gustOn?0.012*gInt*gAtten:0;
   if(avalancheRumbleTimer>0){
    avalancheRumbleTimer=Math.max(0,avalancheRumbleTimer-safeDt);
    rAmp+=0.022*Math.sin(clamp(avalancheRumbleTimer/2.8,0,1)*Math.PI);
   }
   cam.rumbleX=rAmp>0?(Math.sin(session.seconds*31)*0.6+Math.cos(session.seconds*47)*0.4)*rAmp:0;
   cam.rumbleY=rAmp>0?(Math.cos(session.seconds*37)*0.6+Math.sin(session.seconds*53)*0.4)*rAmp:0;
  }else{
   cam.crestWeight=cam.crestZoomBoost=cam.crestShoulderBoost=cam.crestFovBoost=cam.crestPitchBoost=0;
   cam.flowFov=cam.pitonKickY=cam.pitonKickFov=cam.pitonKickRoll=cam.strideBob=cam.strideSway=cam.windRoll=cam.rumbleX=cam.rumbleY=cam.bracingFrac=cam.summitHeroic=cam.wonderFocus=0;
  }
  activeFlyoverCam=ascentDirector&&descentMode==='walk'?ascentDirector.getFlyoverCamera(null,safeDt):null;
  if(activeFlyoverCam?.completed){
   mid?.setSuspended?.(false);
   const lp=activeFlyoverCam.landingPos;
   if(lp&&Number.isFinite(lp[0])&&Number.isFinite(lp[2])){
    const isAct5=activeFlyoverCam.targetAct?.id==='act5';
    const isPortrait=w<h;
    resetCameraFraming();
    cam.yaw=faceYaw=activeFlyoverCam.targetAct?.id==='act1a'?baseCampExitYaw(lp):activeFlyoverCam.landingYaw;
    cam.pitch=isAct5?Math.max(activeFlyoverCam.landingPitch??0.04,isPortrait?0.08:0.04):activeFlyoverCam.landingPitch;
    cam.zoom=cam.targetZoom=isAct5?(isPortrait?5.2:4.8):CAMERA_RANGE.start;
    cam.hasPulledBack=false;cam.fpv=false;cam.panoramaMode=false;
    mid?.prepare?.(lp[0],lp[2]);
    contact.standAt(lp[0],lp[2]);
    if(isAct5)summitField?.prepare(contact.position);
    syncSurface();
    invalidateCameraCache();
    pos=activePos();
    session.lastMeasured=contact.position.slice();
    cam.inBaseCamp=Boolean(contact.position[1]<5420);
    if(Number.isFinite(activeFlyoverCam.solarHour)){ascentSolarHour=activeFlyoverCam.solarHour;userMoodOverridden=false;customSolarHour=null;envMapDirty=true;envMapDelay=2;}
    if(activeFlyoverCam.weatherPreset&&!userWeatherOverridden&&weatherSys){const wPreset=weatherSys.setPreset(activeFlyoverCam.weatherPreset);if(wPreset)lastWeather={...(lastWeather||{}),...wPreset};weatherSnap=true;}
    if(contact.position[1]<6600)ensureBaseCamp();
    lastAscentState=ascentDirector.getState();
    gradeSmoothed=0;lastSpeed=0;moving=false;shadowDirty=true;dirty=true;lastPoseTime=-1;updatePose(1/60);
    lastSaveAt=session.seconds-10.5; // Persist cleanly ~1.5s after arrival instead of stalling the landing frame
   }
   activeFlyoverCam=null;
  }
  const flyActive=Boolean(activeFlyoverCam?.active);
  if(flyActive){
   const cp=activeFlyoverCam.camPos,cl=activeFlyoverCam.camLookAt;
   const flyFov=Number.isFinite(activeFlyoverCam.fov)?activeFlyoverCam.fov:62;
   camera.position.set(cp[0],cp[1],cp[2]);
   camera.up.set(0,1,0);
   camera.lookAt(cl[0],cl[1],cl[2]);
   let projDirty=false;
   if(Math.abs(camera.fov-flyFov)>0.03){camera.fov=flyFov;projDirty=true;}
   if(Math.abs(camera.near-0.65)>0.05||Math.abs(camera.far-520000)>1000){camera.near=0.65;camera.far=520000;projDirty=true;}
   if(projDirty)camera.updateProjectionMatrix();
   camera.updateMatrixWorld();
  }else{
   placeCamera(camera,pos,cam,trip?cameraGround:survey.sample);
  }
  if(gazeMode&&Math.abs(camera.fov-gazeFov)>0.01){camera.fov=gazeFov;camera.updateProjectionMatrix();}
  const renderPos=flyActive?activeFlyoverCam.camPos:pos;
  if(deferCamp&&trip&&!trip.camp&&!campLoadPromise&&!flyActive&&renderPos[1]<6600)ensureBaseCamp();
  if(trip?.camp&&!flyActive){trip.camp.update(pos,cam.zoom);const clearance=trip.camp.clearCamera(camera,pos,cam)??Infinity;
   const hide=descentMode==='walk'&&clearance<(bodyHiddenByWall?1.36:1.16);
   if(hide!==bodyHiddenByWall){bodyHiddenByWall=hide;dirty=true;}}
  if(!flyActive&&trip&&(session.seconds<windSampleTime||Math.abs(session.seconds-windSampleTime)>.22)){
   const envNow=trip.rules.context(session,pos).env;
   lastWind=envNow.wind;
   if(Number.isFinite(envNow.temperature))lastTempC=envNow.temperature;
   windSampleTime=session.seconds;
  }
  const tempC=Number.isFinite(lastTempC)?lastTempC:(-14-Math.max(0,(pos[1]-5000)*0.0065));
  if(!flyActive){
   campRibbons?.update(pos,session.seconds,cam.zoom,lastWind);
   field?.update(session,pos,cam.zoom,()=>lastWind,still);
  }
  const preCampCover=flyActive?0:(trip?.camp?.horizon?.weight??0);
  if(weatherSys){lastWeather=weatherSys.update({dt:still?0:dt,camera,pixelRatio:renderer.getPixelRatio(),snapImmediate:weatherSnap,campCover:preCampCover});weatherSnap=false;}
  const effCover=Math.max(session.snapshot.cloudCover??0,lastWeather?.cloudCover??0);
  const effWind=Math.max(lastWind||0,lastWeather?.windMps??session.snapshot.windMps??10);
  const liveSolarH=solarClock();
  lastLight=sky.update({date:solarDate(),hour:liveSolarH,position:renderPos,camera,cloudCover:effCover,windMps:effWind,fogMult:lastWeather?.fogMult??1.0});
  if(envMapDirty&&!flyActive){
   if(envMapDelay>0){envMapDelay--;}
   else{envMapDirty=false;sky.refreshEnvMap?.(renderer);}
  }
  const frameNow=performance.now();
  near.updateFade?.(frameNow);
  terrain.updateFade?.(frameNow);
  if(trip?.camp?.horizon){
   trip.camp.horizon.update(renderPos,flyActive?180:cam.zoom,camera,lastLight,sky);
   if(!flyActive)trip.camp.matchLight(sky,lastLight,trip.camp.horizon.weight);
  }
  const campCover=flyActive?0:(trip?.camp?.horizon?.weight??0);
  const shouldCullTerrainForCamp=campCover>0.96&&cam.zoom<42&&descentMode==='walk'&&!flyActive;
  if(shouldCullTerrainForCamp!==lastTerrainCampCulled){
   lastTerrainCampCulled=shouldCullTerrainForCamp;
   terrain.mesh.visible=!shouldCullTerrainForCamp;
  }
  summitField?.update({position:pos,camera,zoom:cam.zoom,light:lastLight,wind:effWind,seconds:session.seconds,sky,suppress:descentMode!=='walk'||flyActive});
  peakCrown?.update({camera,zoom:flyActive?180:cam.zoom,height:h,position:renderPos,now:frameNow,covered:summitField?.weight>.5,summitCover:summitField?.weight??0});
  peak?.update({camera,position:renderPos,zoom:flyActive?180:cam.zoom,targetZoom:flyActive?180:cam.targetZoom,hasPulledBack:cam.hasPulledBack,width:w,height:h,solar:lastLight,active:!still,seconds:session.seconds,pixelRatio:renderer.getPixelRatio()});
  if(flyActive){climber.setVisible(false);}
  else if(descentMode!=='walk'||lastPoseTime<0||dirty||poseClock-lastPoseTime>(moving?1/27:1/10)){updatePose(lastPoseTime<0?1/60:Math.max(dt,poseClock-lastPoseTime));lastPoseTime=poseClock;dirty=false;}
  let wingtips=null;
  if(descentMode==='glide'&&descentGear?.getWingtipWorldPositions){
   const hasTips=descentGear.getWingtipWorldPositions(tmpTipL,tmpTipR);
   if(hasTips!==false)wingtips=[tmpTipL,tmpTipR];
  }
  if(!flyActive){
   descentFx?.update({dt:still?0:dt,mode:descentMode,position:pos,facing:faceYaw,skiState:activeSkiTel,glideState:activeGlideTel,camera,light:lastLight,skipStep:descentMode!=='walk',wingtips});
  }
  vistaLandmarks?.update({dt:still?0:dt,camera,mode:descentMode,hasDetailedCamp:Boolean(trip?.camp),campCover});
  alpineGeology?.update({dt:still?0:dt,windMps:effWind,camera,campCover});
  const nightBoost=(liveSolarH<5.5||liveSolarH>19.0)?0.96:0;
  const lampStrength=(flyActive||(gazeMode&&gazeHideClimber))?0:Math.max(lastLight.headlampDemand,nightBoost)*clamp((36-cam.zoom)/15,0,1);
  if(!flyActive){
   syncFieldHeadlamp(headLamp,climber,lampStrength,pos,faceYaw);
   wallParty?.update?.(session.seconds,camera,contact.stats.recenters);
   const camZoomChanged=Math.abs(cam.zoom-(lastSurfaceZoom||0))>0.01;
   if(surfaceDirty||descentMode!=='walk'||moving||camZoomChanged){syncSurface();}
   dressing?.update?.(renderPos,session.seconds,camera,contact.stats.recenters,effWind);const working=dressing?.setWorkingHold?.(session.line,cam.zoom<135?climber.getWorkingHands():null);if(tether)tether.update(climber,session.line,trip.rules,ground,trip.surface,cam.zoom,working?.lower);
   rhythm?.update(pos,cam.zoom,descentMode);
   glacierTable?.update(pos,cam.zoom);
  }
  printOwner?.setVisible(cam.zoom<200&&descentMode==='walk'&&!flyActive);
  range?.update(Math.max(flyActive?2400:cam.zoom,2200),summitField?.weight??0,campCover);
  megaVista?.update({camera,summitCover:summitField?.weight??0,campCover});
  valleyLook?.update({camera,position:renderPos,zoom:flyActive?180:cam.zoom,still,campCover,now:frameNow});
  ascentWorldFx?.update({dt:still?0:dt,pos,yaw:faceYaw,camera,zoom:flyActive?180:cam.zoom,solarHour:liveSolarH,ascentState:lastAscentState,flyoverActive:flyActive,descentMode,wallFooting:trip?.rules?.wallFooting,windMps:effWind,speedMps:lastSpeed,tempC,moving});
  livingMountain?.update({dt:still?0:dt,pos,windMps:effWind,flyoverActive:flyActive,descentMode,solarHour:liveSolarH,camera});
  const activeMood=LIGHTING_MOODS[lightingMoodIdx]||LIGHTING_MOODS[0];
  const useSolarGrade=customSolarHour!==null||flyActive||(!userMoodOverridden&&ascentSolarHour!==null);
  const activeGrade=useSolarGrade?gradeForSolarHour(liveSolarH):activeMood.grade;
  const stormDamp=clamp(1-(lastWeather?.stormAudio??0)*0.45,0.45,1);
  const speedKmhNow=descentMode==='ski'?(activeSkiTel?.speedKmh??0):descentMode==='glide'?(activeGlideTel?.airspeedKmh??activeGlideTel?.speedKmh??0):0;
  const speedBlur=gazeMode?0:clamp((speedKmhNow-85)/70,0,1);
  const coldFrac=clamp((session.body?.cold||0)/100,0,1);
  const altCold=clamp((pos[1]-7200)/1650,0,1)*0.26;
  const gustFrost=lastAscentState?.gust?.state==='active'&&!lastAscentState?.gust?.sheltered?0.34:0;
  const warmPulse=(gazeMode||flyActive)?0:(lastAscentState?.supplies?.warmGlow?0.72:0);
  const frost=(gazeMode||flyActive)?0:clamp(Math.max(lastWeather?.frostVignette??0,coldFrac*0.85+altCold+gustFrost)*(1-warmPulse*0.65),0,1);
  if(activeGrade){
   cinemaPost.setGrade({
    exposure:activeGrade.exposure,
    bloom:activeGrade.bloom*(0.85+0.25*stormDamp),
    shafts:activeGrade.shafts*stormDamp,
    clarity:activeGrade.clarity*stormDamp,
    shadowBlue:activeGrade.shadowBlue,
    warmth:activeGrade.warmth*stormDamp,
    frost,
    speedBlur,
    warmPulse,
   });
  }
  const speedJuice=gazeMode?0:clamp(Math.max((speedKmhNow-85)/65,(cam.descentProximity||0)*0.55,(cam.descentBoost||0)*0.45),0,1);
  cinemaPost.setSpeedJuice?.(speedJuice);
  shadowFrameCounter++;
  const glideHigh=flyActive||(descentMode==='glide'&&(activeGlideTel?.aglM??0)>32);
  let shouldUpdateShadow=false;
  if(!glideHigh){
   const sd=sky.uniforms.sunDir.value;
   const posMoved=!Number.isFinite(lastShadowPos[0])||Math.hypot(pos[0]-lastShadowPos[0],pos[1]-lastShadowPos[1],pos[2]-lastShadowPos[2])>0.04;
   const sunMoved=!Number.isFinite(lastShadowSun[0])||Math.hypot(sd.x-lastShadowSun[0],sd.y-lastShadowSun[1],sd.z-lastShadowSun[2])>0.002;
   if(shadowDirty||renderCount<4||sunMoved){
    shouldUpdateShadow=true;
   }else if(posMoved||moving){
    shouldUpdateShadow=(low||activeTier==='fast')?(shadowFrameCounter%2===0):true;
   }
   if(shouldUpdateShadow){
    lastShadowPos[0]=pos[0];lastShadowPos[1]=pos[1];lastShadowPos[2]=pos[2];
    lastShadowSun[0]=sd.x;lastShadowSun[1]=sd.y;lastShadowSun[2]=sd.z;
    shadowDirty=false;
   }
  }
  renderer.shadowMap.needsUpdate=shouldUpdateShadow;
  cinemaPost.render(scene,camera,sky);renderCount++;lastRenderSec=session.seconds;return cam.zoom;
 }
 function canOccupy(x,z){
  return (!stageRoute||stageRoute.edge(session,x,z)>=0)&&valid(x,z)&&!dressing?.solidAt?.(x,z)&&!field?.solidAt(x,z)&&!glacierTable?.solidAt(x,z)&&!rhythm?.solidAt(x,z)&&!alpineGeology?.solidAt?.(x,z)&&!livingMountain?.solidAt?.(x,z);
 }
 function allowSurveyStep(fromX,fromZ,toX,toZ){
  if(canOccupy(toX,toZ))return true;
  // Unstuck escape: if climber ever nudged inside a tent/crag collider, allow stepping out onto valid ground
  if(!canOccupy(fromX,fromZ)&&(!stageRoute||stageRoute.edge(session,toX,toZ)>=0)&&valid(toX,toZ))return true;
  return false;
 }
 function move(input,dt){
  if(disposing||still||dt<=0||dt>.1001)return;
  if(gazeMode){
   session.seconds+=dt;
   moving=false;lastSpeed=0;strideAmp=0;moveVelU=moveVelV=0;
   freerideCourse?.update?.(dt,{mode:'walk',pos:activePos(),telemetry:null,campCover:trip?.camp?.horizon?.weight??0,applyBoost:()=>{},onEvent:()=>{}});
   return;
  }
  let simDt=dt;
  if(baseSlowMo>0){
   baseSlowMo=Math.max(0,baseSlowMo-dt);
   simDt=dt*0.38;
  }
  const courseEvent=(type,payload)=>{
   onArrival(payload&&typeof payload==='object'?{type,...payload}:{type},session.seconds);
   dirty=true;
  };
  summitField?.advance(simDt);
  if(descentMode==='ski'&&skiMode?.active){
   autoCruise=false;
   if(cam.panoramaMode){moving=false;return;}
   const before=descentPos||skiMode.position;
   const after=skiMode.step(input,simDt);
   descentPos=after;
   faceYaw=skiMode.yaw;
   const dist=Math.hypot(after[0]-before[0],after[2]-before[2]);
   session.seconds+=simDt;
   session.distanceM+=Math.hypot(dist,after[1]-before[1]);
   if(before[1]>after[1])session.descentM+=before[1]-after[1];
   const skiTel=skiMode.telemetry();
   moving=dist>.005;lastSpeed=skiTel.speedMps;poseClock+=simDt;
   descentFx?.stepFx({dt:simDt,mode:'ski',position:after,facing:faceYaw,skiState:skiTel,glideState:null});
   // Keep Free Ski 100% pure & pause FLOW course scoring during Aerial Panorama mode!
   const runSkiCourse=Boolean(activeLineId&&!cam.panoramaMode);
   freerideCourse?.update?.(simDt,{
    mode:runSkiCourse?'ski':'walk',pos:after,telemetry:runSkiCourse?skiTel:null,campCover:trip?.camp?.horizon?.weight??0,
    applyBoost:(dvFwd,dvUp,reason)=>skiMode?.applyExternalBoost?.(dvFwd,dvUp,reason),
    onEvent:runSkiCourse?courseEvent:()=>{},
   });
   if(ascentDirector){lastAscentState=ascentDirector.update(simDt,{pos:after,moving:true,grade:0,session,exposure:1,descentMode:'ski',speedKmh:skiTel.speedKmh||0});}
   surfaceDirty=true;
   return;
  }
  if(descentMode==='glide'&&glideMode?.active){
   autoCruise=false;
   if(cam.panoramaMode){moving=false;return;}
   const before=descentPos||glideMode.position;
   const after=glideMode.step(input,simDt,Math.max(lastWind||0,lastWeather?.windMps??session.snapshot.windMps??10));
   if(glideMode.active){
    descentPos=after;
    faceYaw=glideMode.yaw;
    const dist=Math.hypot(after[0]-before[0],after[2]-before[2]);
    session.seconds+=simDt;
    session.distanceM+=Math.hypot(dist,after[1]-before[1]);
    if(before[1]>after[1])session.descentM+=before[1]-after[1];
    const gTel=glideMode.telemetry();
    moving=true;lastSpeed=gTel.airspeedMps;poseClock+=simDt;
    descentFx?.stepFx({dt:simDt,mode:'glide',position:after,facing:faceYaw,skiState:null,glideState:gTel});
    // Keep Free Paraglide 100% pure & pause FLOW course scoring during Aerial Panorama mode!
    const runGlideCourse=Boolean(activeLineId&&!cam.panoramaMode);
    freerideCourse?.update?.(simDt,{
     mode:runGlideCourse?'glide':'walk',pos:after,telemetry:runGlideCourse?gTel:null,campCover:trip?.camp?.horizon?.weight??0,
     applyBoost:(dvFwd,dvUp,reason)=>glideMode?.applyExternalBoost?.(dvFwd,dvUp,reason),
     onEvent:runGlideCourse?courseEvent:()=>{},
    });
    if(ascentDirector){lastAscentState=ascentDirector.update(simDt,{pos:after,moving:true,grade:0,session,exposure:1,descentMode:'glide',speedKmh:gTel.airspeedKmh||0});}
    surfaceDirty=true;
   }
   return;
  }
  if(ascentDirector?.getState?.().flyover?.active){
   autoCruise=false;moveVelU=moveVelV=0;strideAmp=0;
   session.seconds+=dt;
   lastAscentState=ascentDirector.update(dt,{pos:contact.position,moving:false,grade:0,session,exposure:1,descentMode:'walk',speedKmh:0});
   moving=false;lastSpeed=0;
   return;
  }
  const before=contact.position,rawMag=Math.min(1,Math.hypot(input.x,input.y));
  if(rawMag>.10||input.run){cancelOpeningTitle();ascentDirector?.cancelCrestCinema?.();wallLook=null;summitPan=null;trailTurn=null;field?.releaseAim();summitField?.release();}
  if(autoCruise&&(input.y<-0.15||input.jump||session.line)){autoCruise=false;}
  const effIn=autoCruise&&!session.line?{...input,y:rawMag>.12?Math.max(input.y,0.85):0.92}:input;
  const effInputMag=Math.min(1,Math.hypot(effIn.x,effIn.y)),hasTarget=effInputMag>.10;
  // Subtle auto-follow camera drift when strafing laterally (yields immediately to manual drag)
  if(!session.line&&!gazeMode&&!openingTitle?.active&&!trailTurn&&!wallLook&&!summitPan&&camManualCooldown<=0&&rawMag>.15&&Math.abs(input.x)>.15){
   cam.yaw-=input.x*0.45*dt;
  }
  // Gentle player-yielding ridge-follow camera along the curving knife-edge SE Ridge (14,300m -> 8,848.86m)
  if(trip&&!session.line&&!gazeMode&&!openingTitle?.active&&!trailTurn&&!wallLook&&!summitPan&&camManualCooldown<=0&&effInputMag>.15&&Math.abs(effIn.x)<.18&&effIn.y>.35){
   const locNow=trip.rules.nearest(before[0],before[2]);
   if(locNow.stationM>=14300&&locNow.stationM<trip.g.lengthM-3&&locNow.acrossM<18){
    const ahead=trip.rules.at(Math.min(trip.g.lengthM,locNow.stationM+14));
    const ridgeYaw=Math.atan2(ahead.x-before[0],ahead.z-before[2]);
    const diffYaw=Math.atan2(Math.sin(ridgeYaw-cam.yaw),Math.cos(ridgeYaw-cam.yaw));
    if(Math.abs(diffYaw)<1.36){
     cam.yaw+=diffYaw*(1-Math.exp(-2.3*dt));
    }
   }
  }
  const sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw);
  let targetU=hasTarget?(-cy*effIn.x+sy*effIn.y):0,targetV=hasTarget?(sy*effIn.x+cy*effIn.y):0;
  const tn=Math.hypot(targetU,targetV);if(tn>1){targetU/=tn;targetV/=tn;}
  let u=targetU,v=targetV,mag=effInputMag;
  if(!session.line){
   const packW=clamp(((session.snapshot.packKg??10)-8)/14,0,1);
   const accelRate=7.8-packW*1.4-Math.max(0,gradeSmoothed)*1.6;
   const decelRate=8.6-packW*1.2+Math.max(0,gradeSmoothed)*2.0-Math.max(0,-gradeSmoothed)*1.4;
   const k=1-Math.exp(-Math.max(2.5,hasTarget?accelRate:decelRate)*dt);
   moveVelU+=(targetU-moveVelU)*k;
   moveVelV+=(targetV-moveVelV)*k;
   mag=Math.hypot(moveVelU,moveVelV);
   if(!hasTarget&&mag<0.035){moveVelU=moveVelV=mag=0;}
   u=moveVelU;v=moveVelV;
  }else{
   moveVelU=moveVelV=0;
  }
  const ascPaceMult=lastAscentState?.cadence?.paceMult??1;
  const reserve=trip?(.74+.26*clamp(session.body.stamina/40,0,1)):1;const pace=reserve*clamp((session.snapshot.paceMps||1.30)*(1-Math.max(0,gradeSmoothed)*.54)*ascPaceMult,.50,3.65);
  if(mag>.06){rhythm?.ensure(before);dressing?.syncBodies?.(before,session.seconds);}
  const gSt=lastAscentState?.gust;
  const isBracedNow=Boolean(session.low||lastAscentState?.supplies?.bracing);
  const gustUnprotected=Boolean(!session.line&&gSt?.state==='active'&&!gSt?.sheltered&&!isBracedNow);
  const gpx=gustUnprotected&&Number.isFinite(gSt?.pushX)?gSt.pushX:0;
  const gpz=gustUnprotected&&Number.isFinite(gSt?.pushZ)?gSt.pushZ:0;
  const motionInput=ascentDirector?{...effIn,paceMult:ascPaceMult,gustPushX:gpx,gustPushZ:gpz}:effIn;
  const result=trip?trip.rules.motion(session,before,u,v,mag,pace,dt,contact,ground,motionInput,canOccupy):null;
  let after=result?.after||contact.move((u*pace+gpx)*dt,(v*pace+gpz)*dt,dt,allowSurveyStep);
  // Smooth tangential slide around tents/boulders so head-on walking glides gracefully instead of snagging
  if(!session.line&&!result?.after&&mag>.16){
   const stepDist=Math.hypot(after[0]-before[0],after[2]-before[2]);
   if(stepDist<0.0025){
    const dx=(u*pace+gpx)*dt,dz=(v*pace+gpz)*dt;
    for(const ang of [0.88,-0.88,1.22,-1.22]){
     const ca=Math.cos(ang),sa=Math.sin(ang);
     const sx=dx*ca-dz*sa,sz=dx*sa+dz*ca;
     if(allowSurveyStep(before[0],before[2],before[0]+sx*1.3,before[2]+sz*1.3)){
      after=contact.move(sx*0.82,sz*0.82,dt,allowSurveyStep);
      break;
     }
    }
   }
  }
  const physics=contact.stats;
  if(mid&&lastSurfaceRevision!==physics.recenters){syncSurface();lastSurfaceRevision=physics.recenters;}
  const dist=Math.hypot(after[0]-before[0],after[2]-before[2]);
  if(physics.simulated||mag<=.035){moving=dist>.0008&&mag>.06;lastSpeed=moving?dist/(physics.simulatedSeconds||dt):0;}
  if(moving&&dist>.0008&&hasTarget){
   const targetFace=Math.atan2(after[0]-before[0],after[2]-before[2]);
   const diffFace=Math.atan2(Math.sin(targetFace-faceYaw),Math.cos(targetFace-faceYaw));
   faceYaw+=diffFace*(1-Math.exp(-10.5*dt));
   grade=(after[1]-before[1])/Math.max(.001,dist);
   gradeSmoothed+=.08*(clamp(grade,-1,1)-gradeSmoothed);
  }
  const targetStrideAmp=moving&&!session.line?clamp(lastSpeed/1.75,0,1):0;
  strideAmp+=(targetStrideAmp-strideAmp)*(1-Math.exp(-8.5*dt));
  if(strideAmp>0.01)stridePhase=(stridePhase+dt*(2.6+lastSpeed*2.2))%(Math.PI*4);
  const wasSummitBefore=Boolean(session.summit);
  const event=trip?trip.rules.state(session,before,after,dt,result?.kind):advanceTraverse(session,route,before,after,dt);poseClock+=dt;
  if(ascentDirector){
   const rawExp=rhythm?.exposureAt?.(after[0],after[2])??1;
   const mrExp=trip?.surface?.microRelief?.shelterExposure?.(after[0],after[2])??1;
   const exp=Math.min(rawExp,mrExp);
   lastAscentState=ascentDirector.update(dt,{pos:after,moving,grade:gradeSmoothed,session,exposure:exp,descentMode:'walk',speedKmh:lastSpeed*3.6});
   if(lastAscentState?.flyover?.active){
    autoCruise=false;moveVelU=moveVelV=0;strideAmp=0;moving=false;lastSpeed=0;
   }
  }
  freerideCourse?.update?.(dt,{mode:'walk',pos:after,telemetry:null,campCover:trip?.camp?.horizon?.weight??0,applyBoost:()=>{},onEvent:()=>{}});
  if(result?.msg){
   if(result.msg==='crossed:bridge')trip.rememberBridge(session);
   onArrival(result.msg,session.seconds);dirty=true;
  }
  const finalEvent=event||(!wasSummitBefore&&session.summit?'summit':null);
  if(finalEvent==='summit'){
   autoCruise=false;
   if(!userMoodOverridden){ascentSolarHour=5.96;customSolarHour=null;envMapDirty=true;}
   if(!userWeatherOverridden&&weatherSys){const w=weatherSys.setPreset?.('cloudsea');if(w)lastWeather={...(lastWeather||{}),...w};}
   if(!cam.hasPulledBack&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
    summitPan={t:0,startYaw:cam.yaw,startPitch:Math.max(cam.pitch,0.042),sweepRad:1.02};
   }
  }
  if(!trip&&!scenicSeen&&!testAnchor&&session.leg==='out'&&session.highestStationM>=1810){scenicSeen=true;onArrival('vista');}if(finalEvent){trip?.rules.clearMovement();dirty=true;save();onArrival(finalEvent);}
 }
 function startDescent(mode){
  if(!trip||!skiMode||!glideMode)return false;
  mid?.setSuspended?.(false);
  cancelOpeningTitle();ascentDirector?.cancelCrestCinema?.();autoCruise=false;trailTurn=null;moveVelU=moveVelV=0;strideAmp=0;
  if(gazeMode)toggleGazeMode(false);
  wallLook=summitPan=null;field?.reset();trip.rules.clearMovement();session.line=null;session.low=false;cam.panoramaMode=false;
  if(mode==='walk'){
   if(descentMode==='walk')return true;
   const wasGlide=descentMode==='glide';
   const p0=activePos();
   baseSlowMo=0;
   freerideCourse?.stopLine?.();activeLineId=null;
   skiMode.stop();glideMode.stop();descentMode='walk';descentPos=null;descentGear?.setMode('walk');
   descentFx?.resetTracks?.();
   // Snap to nearest safe traversable route spot when dismounting high mid-air or above a sheer cliff/abyss
   let sx=p0[0],sz=p0[2];
   const gy=ground(sx,sz);
   const agl=Number.isFinite(gy)?(p0[1]-gy):999;
   const gxP=ground(sx+2.5,sz),gxM=ground(sx-2.5,sz),gzP=ground(sx,sz+2.5),gzM=ground(sx,sz-2.5);
   const localSlope=(Number.isFinite(gxP)&&Number.isFinite(gxM)&&Number.isFinite(gzP)&&Number.isFinite(gzM))
    ?Math.hypot((gxP-gxM)/5,(gzP-gzM)/5):99;
   const loc=trip.rules.nearest(sx,sz);
   if(!valid(sx,sz)||!Number.isFinite(gy)||localSlope>0.82||(wasGlide&&agl>10)||loc.acrossM>260){
    const safePt=trip.rules.at(loc.stationM);
    if(safePt&&Number.isFinite(safePt.x)&&Number.isFinite(safePt.z)){sx=safePt.x;sz=safePt.z;}
   }
   const landedLoc=trip.rules.nearest(sx,sz);
   const aheadPt=trip.rules.at(Math.min(trip.g.lengthM,landedLoc.stationM+12));
   const safeYaw=(aheadPt&&Math.hypot(aheadPt.x-sx,aheadPt.z-sz)>0.5)?Math.atan2(aheadPt.x-sx,aheadPt.z-sz):faceYaw;
   resetCameraFraming();
   cam.descentMode=null;cam.fpv=false;cam.panoramaMode=false;cam.hasPulledBack=false;camManualCooldown=0;
   cam.zoom=cam.targetZoom=CAMERA_RANGE.start;cam.pitch=0.06;cam.yaw=faceYaw=safeYaw;
   mid?.prepare?.(sx,sz);
   contact.standAt(sx,sz);
   syncSurface();
   invalidateCameraCache();
   session.lastMeasured=contact.position.slice();
   cam.inBaseCamp=Boolean(contact.position[1]<5420);
   if(contact.position[1]<6600)ensureBaseCamp();
   if(ascentDirector){
    if(typeof ascentDirector.syncToStation==='function'){
     lastAscentState=ascentDirector.syncToStation(landedLoc.stationM,session);
    }else{
     lastAscentState=ascentDirector.update(0,{pos:contact.position,moving:false,grade:0,session,exposure:1,descentMode:'walk',speedKmh:0});
    }
    ascentDirector.cancelCrestCinema?.();
    lastAscentState=ascentDirector.getState?.()||lastAscentState;
   }
   cam.crestWeight=cam.crestZoomBoost=cam.crestShoulderBoost=cam.crestFovBoost=cam.crestPitchBoost=cam.summitHeroic=0;
   bodyHiddenByWall=false;
   climber.setVisible(true);
   gradeSmoothed=0;lastSpeed=0;moving=false;
   lastPoseTime=-1;updatePose(1/60);
   shadowDirty=true;dirty=true;save();draw(0);onArrival('descent-dismount',session.seconds);return true;
  }
  const origin=activePos();
  lastDescentPrepare=[NaN,NaN];
  // Carry Act 5 / Summit blazing golden sunrise & cloud sea cleanly into Post-Summit Free Ski / Paraglide!
  if(!userMoodOverridden&&(ascentSolarHour===null||origin[1]>8400)){
   ascentSolarHour=5.96;customSolarHour=null;envMapDirty=true;
  }
  if(!userWeatherOverridden&&origin[1]>8400&&weatherSys){
   const w=weatherSys.setPreset?.('cloudsea');if(w)lastWeather={...(lastWeather||{}),...w};weatherSnap=true;
  }
  if(mode==='ski'||mode==='glide'){ascentDirector?.resetDescentEchoes?.();}
  if(session.leg==='summit')session.leg='back';
  if(mode==='ski'){
   baseSlowMo=0;
   freerideCourse?.stopLine?.();activeLineId=null;
   glideMode.stop();
   descentPos=skiMode.start(origin,faceYaw);
   lastDropOrigin=descentPos.slice();lastDropYaw=skiMode.yaw;
   descentMode='ski';descentGear?.setMode('ski');descentFx?.resetTracks();
   freerideCourse?.update?.(0,{mode:'walk',pos:descentPos,telemetry:null,campCover:0});
   faceYaw=skiMode.yaw;cam.yaw=skiMode.yaw;cam.pitch=-0.14;cam.targetZoom=6.0;cam.zoom=6.0;cam.hasPulledBack=false;camManualCooldown=0;
   syncSurface();shadowDirty=true;dirty=true;return true;
  }
  if(mode==='glide'){
   const wasSki=descentMode==='ski'&&skiMode?.active;
   const skiTel=wasSki?skiMode.telemetry():null;
   const isBasePop=Boolean(wasSki&&(!skiTel?.grounded||(skiTel?.airTime||0)>0.1));
   if(!isBasePop){freerideCourse?.stopLine?.();activeLineId=null;baseSlowMo=0;}
   skiMode.stop();
   const launchOrigin=isBasePop?[origin[0],Math.max(origin[1]+2.2,(ground(origin[0],origin[2])||origin[1])+3.5),origin[2]]:origin;
   const launchYaw=wasSki&&Number.isFinite(skiTel?.yaw)?skiTel.yaw:faceYaw;
   descentPos=glideMode.start(launchOrigin,launchYaw,{exactPos:isBasePop,midAir:isBasePop,initialSpeedMps:skiTel?.speedMps});
   if(!isBasePop){lastDropOrigin=descentPos.slice();lastDropYaw=glideMode.yaw;}
   descentMode='glide';descentGear?.setMode('glide');
   if(!activeLineId)freerideCourse?.update?.(0,{mode:'walk',pos:descentPos,telemetry:null,campCover:0});
   faceYaw=glideMode.yaw;cam.yaw=glideMode.yaw;cam.pitch=-0.16;cam.targetZoom=11.4;cam.zoom=11.4;cam.hasPulledBack=false;camManualCooldown=0;
   if(isBasePop){
    baseSlowMo=0.45;
    if(activeLineId)freerideCourse?.notifyEvent?.('base-pop',{pos:descentPos,altM:descentPos[1],speedKmh:skiTel?.speedKmh||0});
    onArrival({type:'base-ski-pop',pos:descentPos,altM:Math.round(descentPos[1]),speedKmh:skiTel?.speedKmh||0,airTime:skiTel?.airTime||0},session.seconds);
   }
   syncSurface();shadowDirty=true;dirty=true;return true;
  }
  return false;
 }
 function startFreerideLine(lineId){
  if(!trip||!skiMode||!glideMode||!freerideCourse)return false;
  const line=FREERIDE_LINES?.find?.(l=>l.id===lineId);
  if(!line)return false;
  cancelOpeningTitle();ascentDirector?.cancelCrestCinema?.();autoCruise=false;trailTurn=null;moveVelU=moveVelV=0;strideAmp=0;
  if(gazeMode)toggleGazeMode(false);
  wallLook=summitPan=null;field?.reset();trip.rules.clearMovement();session.line=null;session.low=false;cam.panoramaMode=false;
  baseSlowMo=0;
  activeLineId=line.id;
  const started=freerideCourse.startLine(line.id);
  const sx=line.startX,sz=line.startZ;
  const gy=ground(sx,sz);
  const sy=Number.isFinite(gy)?gy:(started?.startY??line.startAlt??7800);
  const origin=[sx,sy,sz];
  const yaw=Number.isFinite(started?.startYaw)?started.startYaw:(Number.isFinite(line.startYaw)?line.startYaw:Math.atan2(-3954-sx,66-sz));
  lastDropOrigin=origin.slice();
  lastDropYaw=yaw;
  lastDescentPrepare=[NaN,NaN];
  if(!userMoodOverridden&&ascentSolarHour===null){ascentSolarHour=6.35;envMapDirty=true;}
  ascentDirector?.resetDescentEchoes?.();
  if(session.leg==='summit')session.leg='back';
  if(line.mode==='glide'){
   skiMode.stop();
   descentPos=glideMode.start(origin,yaw,{exactPos:true});
   descentMode='glide';descentGear?.setMode('glide');
   faceYaw=glideMode.yaw;cam.yaw=glideMode.yaw;cam.pitch=-0.16;cam.targetZoom=11.4;cam.zoom=11.4;cam.hasPulledBack=false;camManualCooldown=0;
  }else{
   glideMode.stop();
   descentPos=skiMode.start(origin,yaw,{exactPos:true});
   descentMode='ski';descentGear?.setMode('ski');descentFx?.resetTracks?.();
   faceYaw=skiMode.yaw;cam.yaw=skiMode.yaw;cam.pitch=-0.14;cam.targetZoom=6.0;cam.zoom=6.0;cam.hasPulledBack=false;camManualCooldown=0;
  }
  syncSurface();shadowDirty=true;dirty=true;
  onArrival({type:'course-start',lineId:line.id,label:line.name||line.label||line.title||line.id,mode:line.mode},session.seconds);
  return true;
 }
 function restartDescent(){
  if(!trip||!skiMode||!glideMode)return false;
  if(gazeMode)toggleGazeMode(false);
  baseSlowMo=0;
  if(activeLineId&&freerideCourse){
   return startFreerideLine(activeLineId);
  }
  if(descentMode==='ski'||descentMode==='glide'){
   const m=descentMode;
   const origin=lastDropOrigin?lastDropOrigin.slice():activePos();
   const yaw=Number.isFinite(lastDropYaw)?lastDropYaw:faceYaw;
   wallLook=summitPan=null;cam.panoramaMode=false;lastDescentPrepare=[NaN,NaN];ascentDirector?.resetDescentEchoes?.();
   if(m==='ski'){
    glideMode.stop();
    descentPos=skiMode.start(origin,yaw,{exactPos:Boolean(lastDropOrigin)});
    descentMode='ski';descentGear?.setMode('ski');descentFx?.resetTracks?.();
    freerideCourse?.update?.(0,{mode:'walk',pos:descentPos,telemetry:null,campCover:0});
    faceYaw=skiMode.yaw;cam.yaw=skiMode.yaw;cam.pitch=-0.14;cam.targetZoom=6.0;cam.zoom=6.0;cam.hasPulledBack=false;camManualCooldown=0;
   }else{
    skiMode.stop();
    descentPos=glideMode.start(origin,yaw,{exactPos:Boolean(lastDropOrigin)});
    descentMode='glide';descentGear?.setMode('glide');
    freerideCourse?.update?.(0,{mode:'walk',pos:descentPos,telemetry:null,campCover:0});
    faceYaw=glideMode.yaw;cam.yaw=glideMode.yaw;cam.pitch=-0.16;cam.targetZoom=11.4;cam.zoom=11.4;cam.hasPulledBack=false;camManualCooldown=0;
   }
   syncSurface();shadowDirty=true;dirty=true;
   onArrival({type:'descent-restart',mode:m},session.seconds);
   return true;
  }
  return false;
 }
 function toggleGazeMode(force){
  const next=typeof force==='boolean'?force:!gazeMode;
  if(next===gazeMode)return gazeMode;
  gazeMode=next;
  if(gazeMode){
   cancelOpeningTitle();ascentDirector?.cancelCrestCinema?.();autoCruise=false;trailTurn=null;
   cam.gazeMode=true;cam.gazeFov=gazeFov;
   camManualCooldown=999;
   wallLook=summitPan=null;
  }else{
   cam.gazeMode=false;cam.gazeFov=undefined;
   camManualCooldown=0;
  }
  lastPoseTime=-1;shadowDirty=true;dirty=true;paintIfPaused();
  return gazeMode;
 }
 function toggleGazeClimber(force){
  const next=typeof force==='boolean'?force:!gazeHideClimber;
  if(next===gazeHideClimber)return gazeHideClimber;
  gazeHideClimber=next;
  lastPoseTime=-1;shadowDirty=true;dirty=true;paintIfPaused();
  return gazeHideClimber;
 }
 function setGazeFov(fov){
  if(!Number.isFinite(fov))return gazeFov;
  gazeFov=clamp(fov,18,68);
  if(gazeMode){
   cam.gazeFov=gazeFov;
   dirty=true;paintIfPaused();
  }
  return gazeFov;
 }
 function setSolarHour(h){
  if(!Number.isFinite(h))return solarClock();
  customSolarHour=clamp(h,5.75,18.65);
  envMapDirty=true;shadowDirty=true;dirty=true;paintIfPaused();
  return customSolarHour;
 }
 function toggleFpv(){
  const wasPanorama=Boolean(cam.panoramaMode);
  cam.fpv=!cam.fpv;
  if(cam.fpv){
   if(wasPanorama){
    cam.panoramaMode=false;
    const fallback=descentMode==='glide'?11.4:descentMode==='ski'?6.0:CAMERA_RANGE.start;
    cam.zoom=cam.targetZoom=fallback;
   }
   if(descentMode==='walk'){
    cam.zoom=cam.targetZoom=CAMERA_RANGE.start;
    cam.pitch=clamp(cam.pitch,-0.38,0.48);
   }else{
    const heading=descentMode==='glide'?(glideMode?.yaw??faceYaw):(skiMode?.yaw??faceYaw);
    if(Number.isFinite(heading))cam.yaw=heading;
    cam.pitch=descentMode==='glide'?-0.05:-0.14;
   }
   camManualCooldown=0;
  }
  lastPoseTime=-1;updatePose(1/60);
  dirty=true;paintIfPaused();
  return cam.fpv;
 }
 let selfieBackup=null;
 function setSelfieFraming(on){
  if(on){
   if(!selfieBackup){
    selfieBackup={yaw:cam.yaw,pitch:cam.pitch,zoom:cam.zoom,targetZoom:cam.targetZoom,fpv:cam.fpv,panoramaMode:cam.panoramaMode};
   }
   cancelOpeningTitle();ascentDirector?.cancelCrestCinema?.();trailTurn=null;wallLook=summitPan=null;
   cam.fpv=false;cam.panoramaMode=false;
   cam.yaw=faceYaw+Math.PI-0.22;
   cam.pitch=0.14;
   cam.zoom=cam.targetZoom=3.25;
   camManualCooldown=2.0;
   lastPoseTime=-1;updatePose(1/60);dirty=true;draw(0);
   return true;
  }
  if(selfieBackup){
   const b=selfieBackup;selfieBackup=null;
   cam.yaw=b.yaw;cam.pitch=b.pitch;cam.zoom=b.zoom;cam.targetZoom=b.targetZoom;cam.fpv=b.fpv;cam.panoramaMode=b.panoramaMode;
   camManualCooldown=0;
   lastPoseTime=-1;updatePose(1/60);dirty=true;draw(0);
   return true;
  }
  return false;
 }
 function cancelCrestCinema(){
  const ok=Boolean(ascentDirector?.cancelCrestCinema?.());
  if(ok){
   lastAscentState=ascentDirector.getState();
   cam.crestWeight=cam.crestZoomBoost=cam.crestShoulderBoost=cam.crestFovBoost=cam.crestPitchBoost=0;
   dirty=true;
  }
  return ok;
 }
 function togglePanorama(force){
  const next=typeof force==='boolean'?force:!cam.panoramaMode;
  if(next===cam.panoramaMode)return cam.panoramaMode;
  cam.panoramaMode=next;
  if(cam.panoramaMode){
   cancelOpeningTitle();ascentDirector?.cancelCrestCinema?.();trailTurn=null;
   const pos=activePos();
   cam.prevZoom=cam.targetZoom;
   cam.prevPitch=cam.pitch;
   cam.fpv=false;
   const distSummit=Math.hypot(3457-pos[0],1328-pos[2]);
   cam.yaw=distSummit>150?Math.atan2(3457-pos[0],1328-pos[2]):Math.atan2(-3954-pos[0],66-pos[2]);
   cam.pitch=-0.16;
   cam.targetZoom=1280;
   cam.hasPulledBack=true;
   camManualCooldown=4.0;
   requestRange();
  }else{
   const fallback=descentMode==='glide'?11.4:descentMode==='ski'?6.0:CAMERA_RANGE.start;
   const minZ=descentMode==='glide'?10.5:descentMode==='ski'?3.5:1.8;
   const maxZ=descentMode==='glide'?28:descentMode==='ski'?11.5:cam.inBaseCamp?16:34;
   cam.targetZoom=clamp(cam.prevZoom||fallback,minZ,maxZ);
   if(Number.isFinite(cam.prevPitch))cam.pitch=cam.prevPitch;
   camManualCooldown=0;
  }
  dirty=true;paintIfPaused();
  return cam.panoramaMode;
 }
 function triggerDescentAction(act,pressed=true){
  if(act==='jump'||act==='jump-hold')autoCruise=false;
  if(act==='restart'){return restartDescent();}
  if(act==='tuck'){skiMode?.setTuck?.(Boolean(pressed));return true;}
  if(descentMode==='ski'&&act==='jump'){return skiMode?.requestJump()||false;}
  if(descentMode==='ski'&&act==='jump-hold'){return skiMode?.setJumpHold(pressed)||false;}
  if(descentMode==='glide'&&act==='dive'){glideMode?.setDive?.(pressed);return true;}
  if(descentMode==='glide'&&act==='flare'){glideMode?.setFlare?.(pressed);return true;}
  if(act==='toggle-fpv'){return toggleFpv();}
  if(act==='dismount'){return startDescent('walk');}
  return false;
 }
 const projV=new T.Vector3(),eyeV=new T.Vector3();
 function projectLandmarks(width=sizeW||hostW||host.clientWidth,height=sizeH||hostH||host.clientHeight){
  if(!trip||!width||!height)return [];
  const pos=activePos(),out=[];
  const inDescent=descentMode==='ski'||descentMode==='glide';
  const padLeft=width>680?44:16,padRight=width>680?204:18;
  const padTop=width>680?136:(inDescent?224:164),padBottom=width>680?148:140;
  const cx=(padLeft+(width-padRight))*0.5,cy=(padTop+(height-padBottom))*0.5;
  const rx=Math.max(40,(width-padRight-padLeft)*0.5),ry=Math.max(40,(height-padBottom)-cy);
  const projectPoint=(x,wy,z,deltaAltM)=>{
   projV.set(x,wy,z);
   eyeV.copy(projV).applyMatrix4(camera.matrixWorldInverse);
   const inFront=eyeV.z<-0.5;
   projV.project(camera);
   const sx=(projV.x*0.5+0.5)*width;
   const sy=(-projV.y*0.5+0.5)*height;
   const onScreen=inFront&&sx>=padLeft+8&&sx<=width-padRight-8&&sy>=padTop&&sy<=height-padBottom;
   let ex=eyeV.x,ey=-eyeV.y;
   if(!inFront){
    ex=-eyeV.x;
    if(deltaAltM<-120)ey=Math.max(0.18,-eyeV.y);
    else ey=-ey;
   }
   const ang=Math.atan2(ey,ex);
   const ca=Math.cos(ang),sa=Math.sin(ang);
   const scale=Math.min(rx/Math.max(0.001,Math.abs(ca)),ry/Math.max(0.001,Math.abs(sa)));
   return {sx,sy,inFront,onScreen,edgeX:clamp(cx+ca*scale,padLeft,width-padRight),edgeY:clamp(cy+sa*scale,padTop,height-padBottom),edgeAngleDeg:ang*180/Math.PI};
  };
  // Always project the active Act Goal pin (never suppressed when < 260m!)
  const wf=descentMode==='walk'&&!gazeMode&&!lastAscentState?.summitReached&&!lastAscentState?.stageReady?lastAscentState?.wayfinding:null;
  if(wf&&Array.isArray(wf.goalPos)&&Number.isFinite(wf.goalPos[0])&&Number.isFinite(wf.goalPos[2])&&(wf.goalDistM??0)>6){
   const gx=wf.goalPos[0],gz=wf.goalPos[2];
   const gy=Number.isFinite(wf.goalPos[1])?wf.goalPos[1]:(ground(gx,gz)||pos[1]);
   const deltaAltM=Math.round(gy-pos[1]);
   const pr=projectPoint(gx,gy+5.2,gz,deltaAltM);
   out.push({
    id:'act-goal',label:wf.goalLabel,short:wf.goalLabel,elev:Math.round(gy),kind:'destination',priority:1,
    distM:Math.max(0,Math.round(wf.goalDistM)),deltaAltM,
    allowClose:true,isActGoal:true,
    ...pr,
   });
  }
  const flowGuardHalfW=Math.min(260,width*0.36);
  if(inDescent||cam.panoramaMode){
   for(const lm of EVEREST_SIGHTLINE_LANDMARKS){
    const gy=ground(lm.x,lm.z);
    const wy=(Number.isFinite(gy)?gy:lm.elev)+(lm.id==='base'?58:lm.id==='summit'?14:32);
    const dx=lm.x-pos[0],dz=lm.z-pos[2];
    const distM=Math.hypot(dx,dz);
    const deltaAltM=Math.round((Number.isFinite(gy)?gy:lm.elev)-pos[1]);
    const pr=projectPoint(lm.x,wy,lm.z,deltaAltM);
    const hitsFlowPill=inDescent&&!gazeMode&&pr.onScreen&&(width>680?(Math.abs(pr.sx-width*0.5)<flowGuardHalfW&&pr.sy<155):(pr.sx<235&&pr.sy<224));
    out.push({
     id:lm.id,label:lm.label,short:lm.short,elev:lm.elev,kind:lm.kind,priority:lm.priority,
     distM:Math.round(distM),deltaAltM,
     allowClose:lm.id==='summit',
     ...pr,
     onScreen:pr.onScreen&&!hitsFlowPill,
    });
   }
  }
  const showPeaks=Boolean(cam.panoramaMode||gazeMode||inDescent||session.leg==='summit'||pos[1]>7800);
  if(showPeaks&&Array.isArray(HIMALAYAN_PEAK_LANDMARKS)){
   const peaks=[];
   const peakLeft=Math.max(gazeMode?48:padLeft,56);
   const peakRight=Math.min(gazeMode?width-58:width-padRight,width-64);
   const peakTop=gazeMode?26:Math.min(padTop,88);
   const peakBot=gazeMode?height-96:height-padBottom;
   for(const pk of HIMALAYAN_PEAK_LANDMARKS){
    const dx=pk.x-pos[0],dz=pk.z-pos[2];
    const distM=Math.hypot(dx,dz);
    if(distM<=1200)continue;
    const wy=(pk.elev??pk.y??7500)+28;
    projV.set(pk.x,wy,pk.z);
    eyeV.copy(projV).applyMatrix4(camera.matrixWorldInverse);
    if(eyeV.z>=-0.5)continue;
    projV.project(camera);
    if(projV.z<-1||projV.z>1)continue;
    const sx=(projV.x*0.5+0.5)*width;
    const sy=(-projV.y*0.5+0.5)*height;
    if(sx<peakLeft||sx>peakRight||sy<peakTop||sy>peakBot)continue;
    // Exclude top-center peak pins from colliding with the ×5 FLOW pill during Ski/Glide
    if(inDescent&&!gazeMode&&Math.abs(sx-width*0.5)<flowGuardHalfW&&sy<155)continue;
    peaks.push({
     id:pk.id,label:pk.label||pk.short,short:pk.short||pk.label,elev:pk.elev,kind:'peak',priority:20+(pk.priority??10),
     distM:Math.round(distM),deltaAltM:Math.round((pk.elev??7500)-pos[1]),
     sx,sy,inFront:true,onScreen:true,
     edgeX:sx,edgeY:sy,edgeAngleDeg:0,
    });
   }
   peaks.sort((a,b)=>(a.priority-b.priority)||(a.distM-b.distM));
   const kept=[];
   for(const pk of peaks){
    if(kept.length>=5)break;
    if(kept.some(k=>Math.abs(k.sx-pk.sx)<116&&Math.abs(k.sy-pk.sy)<30))continue;
    kept.push(pk);
    out.push(pk);
   }
  }
  return out;
 }
 function jumpToExpeditionPoint(id){
  if(!trip)return null;
  mid?.setSuspended?.(false);
  ascentWorldFx?.clearScan?.();
  cancelOpeningTitle();autoCruise=false;trailTurn=null;moveVelU=moveVelV=0;strideAmp=0;
  if(descentMode!=='walk')startDescent('walk');
  if(gazeMode)toggleGazeMode(false);
  freerideCourse?.stopLine?.();activeLineId=null;baseSlowMo=0;activeFlyoverCam=null;bodyHiddenByWall=false;
  field?.reset();trip.rules.clearMovement();wallLook=summitPan=null;cam.panoramaMode=false;
  const stops={
   base:{stationId:'base',name:'珠峰大本营'},
   bridge:{gateKind:'bridge',name:'昆布冰瀑 · 梯桥'},
   c2:{stationId:'c2',name:'西冰斗 · 二号营地'},
   wall:{gateKind:'rope',name:'洛子壁脚'},
   'south-col':{stationId:'south-col',name:'南坳 · 四号营地'},
   ridge:{gateKind:'ridge',name:'东南脊风口'},
   summit:{summit:true,name:'珠峰顶峰 8,848.86m'},
   ski:{summit:true,launch:'ski',name:'顶峰滑雪速降'},
   glide:{summit:true,launch:'glide',name:'顶峰滑翔伞飞降'},
  };
  const STOP_TO_ACT={base:'act1a',bridge:'act1b',c2:'act2',wall:'act3','south-col':'act4',ridge:'act5'};
  const def=stops[id];if(!def)return null;
  let s=0,yaw=0,pitch=.055,px,pz;
  if(def.summit){
   s=trip.g.lengthM;const p=trip.rules.at(s),prev=trip.rules.at(s-12);
   px=p.x;pz=p.z;yaw=Math.atan2(prev.x-p.x,prev.z-p.z);pitch=def.launch?-.13:0.055;
   session.leg='summit';session.summit=true;session.outcome=null;session.line=null;session.low=false;
   session.body.stamina=92;session.body.cold=14;session.body.arms=4;session.body.onOxygen=true;
   session.body.oxygenL=Math.max(session.body.oxygenL,session.body.capacityL*.75);
   session.passed={out:trip.rules.gates.map(k=>k.key),back:[]};
  }else if(def.gateKind){
   const g=trip.rules.gates.find(k=>k.kind===def.gateKind&&!k.aux)||trip.rules.gates.find(k=>k.kind===def.gateKind);
   s=Math.max(0,(g?.startM??0)-1.6);
   if(def.gateKind==='bridge'&&g){
    const a=trip.rules.at(g.startM),b=trip.rules.at(g.endM),len=Math.hypot(b.x-a.x,b.z-a.z);
    px=a.x-2.65*(b.x-a.x)/len;pz=a.z-2.65*(b.z-a.z)/len;yaw=Math.atan2(b.x-a.x,b.z-a.z);pitch=-.16;
   }else{
    const p=trip.rules.at(s),nx=trip.rules.at(s+4);
    px=p.x;pz=p.z;yaw=Math.atan2(nx.x-p.x,nx.z-p.z);pitch=def.gateKind==='rope'?.20:.06;
   }
   session.leg='out';session.summit=false;session.outcome=null;session.line=null;session.low=false;
   session.body.stamina=88;session.body.cold=12;session.body.arms=4;session.body.onOxygen=s>(trip.g.stations.find(k=>k.id==='south-col')?.stationM??Infinity);
   session.passed={out:trip.rules.gates.filter(k=>k.endM<s).map(k=>k.key),back:[]};
  }else{
   const st=trip.g.stations.find(k=>k.id===def.stationId)||trip.g.stations[0];
   s=st.stationM;const p=trip.rules.at(s),nx=trip.rules.at(Math.min(trip.g.lengthM,s+16));
   px=p.x;pz=p.z;
   if(def.stationId==='south-col'){
    const ridgeTarget=trip.rules.at(Math.min(trip.g.lengthM,13220));
    yaw=Math.atan2(ridgeTarget.x-p.x,ridgeTarget.z-p.z);
    pitch=0.14;
   }else if(def.stationId==='base'){
    yaw=baseCampExitYaw([px,0,pz]);
    pitch=.06;
   }else{
    yaw=Math.atan2(nx.x-p.x,nx.z-p.z);
    pitch=.06;
   }
   session.leg='out';session.summit=false;session.outcome=null;session.line=null;session.low=false;
   session.body.stamina=95;session.body.cold=8;session.body.arms=2;session.body.onOxygen=def.stationId==='south-col';
   session.passed={out:trip.rules.gates.filter(k=>k.endM<s).map(k=>k.key),back:[]};
  }
  const vw=sizeW||hostW||host.clientWidth||(typeof window!=='undefined'?window.innerWidth:1)||1;
  const vh=sizeH||hostH||host.clientHeight||(typeof window!=='undefined'?window.innerHeight:1)||1;
  const isPortrait=vw<vh;
  const targetZoom=(id==='ridge')?(isPortrait?5.2:4.8):(id==='summit')?(isPortrait?5.6:5.4):(id==='south-col'&&isPortrait)?5.4:CAMERA_RANGE.start;
  if(id==='ridge')pitch=Math.max(pitch,isPortrait?0.08:0.04);
  if(id==='south-col'&&isPortrait){yaw-=0.06;pitch=0.14;}
  if(id==='summit'&&isPortrait){pitch=-0.02;}
  resetCameraFraming();
  cam.yaw=faceYaw=yaw;cam.pitch=pitch;cam.zoom=cam.targetZoom=targetZoom;cam.hasPulledBack=false;cam.fpv=false;
  mid?.prepare?.(px,pz);
  contact.standAt(px,pz);
  if(id==='summit'||id==='ridge')summitField?.prepare(contact.position);
  if(!def.launch){syncSurface();invalidateCameraCache();}
  session.lastMeasured=contact.position.slice();
  cam.inBaseCamp=Boolean(contact.position[1]<5420);
  gradeSmoothed=0;lastSpeed=0;moving=false;shadowDirty=true;dirty=true;
  ascentSolarHour=null;
  if(id==='base')ensureBaseCamp();
  if(id==='summit'||id==='ski'||id==='glide'){
   // Keep Act 5's blazing pink-gold sunrise & sea of clouds onto Summit and into Post-Summit Free Descent!
   ascentSolarHour=5.96;userMoodOverridden=false;customSolarHour=null;envMapDirty=true;
   if(weatherSys){const w=weatherSys.setPreset?.('cloudsea');if(w)lastWeather={...(lastWeather||{}),...w};weatherSnap=true;}
   if(id==='summit'&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
    summitPan={t:0,startYaw:yaw,startPitch:isPortrait?-0.02:0.042,sweepRad:0.92};
   }
   if(ascentDirector){
    if(typeof ascentDirector.markSummitReached==='function'){
     ascentDirector.markSummitReached(session,{teleported:true,skipCrest:Boolean(def.launch)});
    }else{
     ascentDirector.jumpToAct('act5',session);
     session.leg='summit';session.summit=true;session.outcome=null;session.line=null;session.low=false;
     session.passed={out:trip.rules.gates.map(k=>k.key),back:[]};
     ascentDirector.update(0,{pos:contact.position,yaw,moving:false,grade:0,speedMps:0,session,descentMode:'walk'});
    }
    lastAscentState=ascentDirector.getState();
   }
   if(!def.launch){
    lastPoseTime=-1;updatePose(1/60);
    if(renderCount>0)draw(0);
   }
  }else if(STOP_TO_ACT[id]){
   if(ascentDirector){
    let syncRes=null;
    if(typeof ascentDirector.syncToStop==='function'){
     syncRes=ascentDirector.syncToStop(id,session);
    }else{
     const savedPassed=session.passed;
     const savedOnO2=session.body?.onOxygen;
     syncRes=ascentDirector.jumpToAct(STOP_TO_ACT[id],session);
     session.passed=savedPassed;
     if(session.body&&typeof savedOnO2==='boolean')session.body.onOxygen=savedOnO2;
     ascentDirector.update(0,{pos:contact.position,yaw,moving:false,grade:0,speedMps:0,session,descentMode:'walk'});
    }
    lastAscentState=ascentDirector.getState();
    const targetSolar=Number.isFinite(syncRes?.solarHour)?syncRes.solarHour:lastAscentState?.recommendedSolarHour;
    if(Number.isFinite(targetSolar)){ascentSolarHour=targetSolar;userMoodOverridden=false;customSolarHour=null;envMapDirty=true;}
    const targetWeather=syncRes?.weatherPreset||lastAscentState?.recommendedWeatherPreset;
    if(targetWeather&&!userWeatherOverridden&&weatherSys){const w=weatherSys.setPreset?.(targetWeather);if(w)lastWeather={...(lastWeather||{}),...w};weatherSnap=true;}
   }
   lastPoseTime=-1;updatePose(1/60);
   if(renderCount>0)draw(0);
  }
  if(def.launch){invalidateCameraCache();startDescent(def.launch);}
  return def.name;
 }
 function applyAscentActPose(res){
  if(!res?.pos)return false;
  mid?.setSuspended?.(false);
  ascentWorldFx?.clearScan?.();
  cancelOpeningTitle();autoCruise=false;trailTurn=null;moveVelU=moveVelV=0;strideAmp=0;
  if(descentMode!=='walk')startDescent('walk');
  if(gazeMode)toggleGazeMode(false);
  freerideCourse?.stopLine?.();activeLineId=null;baseSlowMo=0;
  field?.reset();trip?.rules.clearMovement();wallLook=summitPan=null;cam.panoramaMode=false;
  const vw=sizeW||hostW||host.clientWidth||(typeof window!=='undefined'?window.innerWidth:1)||1;
  const vh=sizeH||hostH||host.clientHeight||(typeof window!=='undefined'?window.innerHeight:1)||1;
  const isPortrait=vw<vh;
  const isAct5=res.act?.id==='act5';
  const isAct4=res.act?.id==='act4';
  const actYaw=res.act?.id==='act1a'?baseCampExitYaw(res.pos):(isAct4&&isPortrait?(res.yaw-0.06):res.yaw);
  resetCameraFraming();
  cam.yaw=faceYaw=actYaw;
  cam.pitch=isAct5?Math.max(res.pitch??0.04,isPortrait?0.08:0.04):(isAct4&&isPortrait?0.25:(res.pitch??0.08));
  cam.zoom=cam.targetZoom=isAct5?(isPortrait?5.2:4.8):CAMERA_RANGE.start;
  cam.hasPulledBack=false;cam.fpv=false;
  mid?.prepare?.(res.pos[0],res.pos[2]);
  contact.standAt(res.pos[0],res.pos[2]);
  if(isAct5)summitField?.prepare(contact.position);
  syncSurface();
  invalidateCameraCache();
  session.lastMeasured=contact.position.slice();
  cam.inBaseCamp=Boolean(contact.position[1]<5420);
  userMoodOverridden=false;userWeatherOverridden=false;customSolarHour=null;
  if(Number.isFinite(res.solarHour)){ascentSolarHour=res.solarHour;envMapDirty=true;}
  if(res.weatherPreset&&weatherSys){const w=weatherSys.setPreset(res.weatherPreset);if(w)lastWeather={...(lastWeather||{}),...w};weatherSnap=true;}
  if(res.act?.id==='act1a')ensureBaseCamp();
  gradeSmoothed=0;lastSpeed=0;moving=false;shadowDirty=true;dirty=true;
  lastPoseTime=-1;updatePose(1/60);
  lastAscentState=ascentDirector.getState();
  save();draw(0);
  return true;
 }
 function ascentCommand(cmd,payload={}){
  if(!ascentDirector)return null;
  if(!(cmd==='ascent-brace'&&payload?.active===false))cancelOpeningTitle();
  const pos=activePos();
  const normMode=m=>(String(m||'').toLowerCase()==='full'||String(m||'').toLowerCase()==='realistic')?'realistic':'curated';
  switch(cmd){
   case 'ascent-scan':{const r=ascentDirector.triggerScan(pos,cam.yaw);lastAscentState=ascentDirector.getState();dirty=true;return r;}
   case 'ascent-cadence':{const r=ascentDirector.pulseCadence(moving,gradeSmoothed);lastAscentState=ascentDirector.getState();dirty=true;return r;}
   case 'ascent-piton':{
    const pitonPos=[pos[0]+Math.sin(cam.yaw)*0.65,pos[1],pos[2]+Math.cos(cam.yaw)*0.65];
    const r=ascentDirector.placePiton(pitonPos,session);lastAscentState=ascentDirector.getState();dirty=true;save();return r;
   }
   case 'ascent-thermos':{const r=ascentDirector.useThermos(session);lastAscentState=ascentDirector.getState();dirty=true;save();return r;}
   case 'ascent-o2':{const r=ascentDirector.toggleOxygenFlow(session);lastAscentState=ascentDirector.getState();dirty=true;save();return r;}
   case 'ascent-brace':{
    const cur=Boolean(ascentDirector.getState()?.supplies?.bracing);
    const next=typeof payload?.active==='boolean'?payload.active:!cur;
    if(next)autoCruise=false;
    const r=ascentDirector.setBrace(next);lastAscentState=ascentDirector.getState();lastPoseTime=-1;dirty=true;return r;
   }
   case 'ascent-cairn-like':{
    const cid=payload?.cairnId||payload?.id||lastAscentState?.nearbyCairn?.id;
    const r=ascentDirector.likeCairn(cid,session);lastAscentState=ascentDirector.getState();dirty=true;save();return r;
   }
   case 'ascent-flag-submit':{
    const msg=String(payload?.message||payload?.text||'').trim();
    const isSummitFlag=Boolean(payload?.isSummit||session.leg==='summit'||session.summit||pos[1]>=8820);
    const flagPos=isSummitFlag?computeSummitFlagPos(pos):pos;
    const r=ascentDirector.leaveCairn(flagPos,msg,session,{author:payload?.author,isSummit:isSummitFlag});
    if(isSummitFlag&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
     summitPan={t:0,dur:3.8,startYaw:cam.yaw,startPitch:Math.max(cam.pitch,0.045),sweepRad:1.18};
    }
    lastAscentState=ascentDirector.getState();dirty=true;save();
    if(still)paintIfPaused();else draw(0);
    return r;
   }
   case 'ascent-radio-reply':{
    const idx=Number(payload?.choice??0);
    const r=ascentDirector.replyRadio(idx,session);lastAscentState=ascentDirector.getState();dirty=true;save();return r;
   }
   case 'ascent-next-act':{
    if(gazeMode)toggleGazeMode(false);
    autoCruise=false;trailTurn=null;
    wallLook=summitPan=null;field?.reset();trip?.rules.clearMovement();cam.panoramaMode=false;
    const r=ascentDirector.advanceToNextAct(session,pos);
    lastAscentState=ascentDirector.getState();
    if(r?.started){userMoodOverridden=false;userWeatherOverridden=false;customSolarHour=null;dirty=true;draw(0);}
    return r;
   }
   case 'ascent-skip-flyover':{
    const r=ascentDirector.skipFlyover();
    if(r?.skipped){draw(0);lastAscentState=ascentDirector.getState();dirty=true;}
    return r;
   }
   case 'ascent-jump-act':{
    const target=payload?.actId??payload?.act??payload?.actIndex??0;
    if(descentMode!=='walk')startDescent('walk');
    const r=ascentDirector.jumpToAct(target,session);
    applyAscentActPose(r);
    return r;
   }
   case 'ascent-pack-confirm':{
    if(payload?.mode)ascentDirector.setMode(normMode(payload.mode));
    if(Array.isArray(payload?.selectedIds))ascentDirector.setPackSelection(payload.selectedIds,session);
    lastAscentState=ascentDirector.getState();dirty=true;save();return lastAscentState;
   }
   case 'ascent-toggle-mode':{
    const cur=ascentDirector.getMode();
    const next=payload?.mode?normMode(payload.mode):(cur==='curated'?'realistic':'curated');
    const r=ascentDirector.setMode(next);lastAscentState=ascentDirector.getState();dirty=true;return r;
   }
   case 'ascent-inspect-wonder':
   case 'ascent-inspect-relic':{
    const focusWonder=target=>{
     if(!target)return;
     const wx=Number.isFinite(target.x)?target.x:target.pos?.[0];
     const wy=Number.isFinite(target.y)?target.y:target.pos?.[1];
     const wz=Number.isFinite(target.z)?target.z:target.pos?.[2];
     if(Number.isFinite(wx)&&Number.isFinite(wz)){
      const dx=wx-pos[0],dz=wz-pos[2],horiz=Math.hypot(dx,dz);
      if(horiz>0.8){
       const dy=(Number.isFinite(wy)?wy:pos[1])+1.1-(pos[1]+1.5);
       const targetYaw=Math.atan2(dx,dz);
       const targetPitch=clamp(Math.atan2(dy,horiz),-0.22,0.42);
       trailTurn={t:0,dur:0.95,startYaw:cam.yaw,targetYaw,startPitch:cam.pitch,targetPitch};
      }
     }
    };
    const r=ascentDirector.inspectWonder?.(payload?.relicId||payload?.id||null,pos,session);
    if(r?.ok){wonderFocusTimer=3.2;focusWonder(r.wonder);lastAscentState=ascentDirector.getState();dirty=true;return r.wonder;}
    const w=lastAscentState?.nearbyWonder||lastAscentState?.activeWonder||null;
    if(w){wonderFocusTimer=3.2;focusWonder(w);onArrival({type:'ascent-wonder-inspect',wonder:w},session.seconds);dirty=true;}
    return w;
   }
   case 'ascent-expedition-replay':{
    if(descentMode!=='walk')startDescent('walk');
    ascentDirector.resetDescentEchoes();
    const r=ascentDirector.jumpToAct('act1a',session);
    applyAscentActPose(r);
    return r;
   }
   default:return null;
  }
 }
 function getExpeditionSummary(){
  if(!ascentDirector)return null;
  const d=descentMode==='ski'?skiMode?.telemetry():descentMode==='glide'?glideMode?.telemetry():null;
  return ascentDirector.getExpeditionSummary(session,{mode:descentMode!=='walk'?descentMode:'none',maxSpeedKmh:d?.maxSpeedKmh??d?.speedKmh??d?.airspeedKmh??0,verticalDropM:d?.verticalDropM??session.descentM});
 }
 function getQualityInfo(){
  const label=qualityMode==='auto'?(activeTier==='fast'?'自动·流畅':'自动·影院'):(qualityMode==='fast'?'流畅':'影院');
  return {mode:qualityMode,activeTier,label};
 }
 function applyQualityTier(nextTier,force=false){
  const resolved=cinemaPost.setTier(nextTier);
  const changed=resolved!==activeTier;
  activeTier=resolved;
  if(sky?.terrainUniforms?.uAlpFastMode)sky.terrainUniforms.uAlpFastMode.value=activeTier==='fast'?1:0;
  if(changed||force){
   pixels.setMode(qualityMode==='auto'?(activeTier==='fast'?'fast':'auto'):qualityMode);
   const rw=sizeW||hostW||host.clientWidth||1,rh=sizeH||hostH||host.clientHeight||1;
   pixels.resize(rw,rh);
   if(Math.abs(renderer.getPixelRatio()-pixels.value())>.004)renderer.setPixelRatio(pixels.value());
   shadowDirty=true;dirty=true;paintIfPaused();
  }
  return activeTier;
 }
 function setQualityMode(mode){
  if(mode!=='auto'&&mode!=='fast'&&mode!=='cinema')return getQualityInfo();
  qualityMode=mode;
  try{storage?.setItem?.(QUALITY_KEY,qualityMode);}catch{}
  // Keep software renderers on 'fast', while allowing real mobile GPUs (e.g., Apple GPU on iPhone 15) to run Cinema-Lite!
  const targetTier=qualityMode==='cinema'?'cinema':qualityMode==='fast'?'fast':(isSoftwareRenderer?'fast':'cinema');
  applyQualityTier(targetTier,true);
  return getQualityInfo();
 }
 function cycleQualityMode(){
  const order=['auto','fast','cinema'];
  return setQualityMode(order[(order.indexOf(qualityMode)+1)%order.length]);
 }
 function setAutoCruise(on){
  const next=Boolean(on)&&descentMode==='walk'&&!still&&!gazeMode&&!session.line;
  if(next)cancelOpeningTitle();
  autoCruise=next;
  dirty=true;
  return autoCruise;
 }
 function capturePosterPhoto(){
  if(disposing||!canvas)return null;
  try{
   draw(0);
   return canvas.toDataURL('image/jpeg',0.88);
  }catch{
   return null;
  }
 }
 function sightlineState(){
  const pos=activePos();
  const d=descentMode==='ski'?skiMode?.telemetry():descentMode==='glide'?glideMode?.telemetry():null;
  const opening={active:Boolean(openingTitle?.active),progress:openingTitle?clamp(openingTitle.elapsed/openingTitle.duration,0,1):1};
  const freeride=(descentMode!=='walk'&&!activeLineId)?null:(freerideCourse?.state?.()||null);
  const slAsc=lastAscentState||ascentDirector?.getState?.()||null;
  return {descentMode,fpv:Boolean(cam.fpv&&!cam.panoramaMode),panoramaMode:Boolean(cam.panoramaMode),zoom:cam.zoom,phase:session.leg,altM:pos[1],speedKmh:d?.speedKmh||0,airspeedKmh:d?.airspeedKmh||0,proximityFrac:d?.proximityFrac||0,boostFrac:d?.boostFrac||0,freeride,freerideLines:FREERIDE_LINES,gazeMode,gazeHideClimber,gazeFov,solarHour:solarClock(),flyoverActive:Boolean(activeFlyoverCam?.active),openingTitle:opening,autoCruise,ascent:slAsc?{...slAsc,openingTitle:opening}:null};
 }
 function surfaceDiag(pos,angle){
   if(!qa)return;const x=pos[0],z=pos[2],u=Math.sin(angle),v=Math.cos(angle);const a=x+u*.025,b=z+v*.025;
   return {dressing:!!dressing?.solidAt?.(a,b),field:!!field?.solidAt(a,b),rhythm:!!rhythm?.solidAt(a,b),table:!!glacierTable?.solidAt(a,b),gi:contact.stats.contacts,
    height:[-.4,-.1,0,.1,.4,1,2].map(q=>+contact.support(x+q*u,z+q*v).toFixed(4)),y:pos[1],bounds:[contact.patch.minX,contact.patch.minZ]};
 }
 function status(){
  const pos=activePos(),sc=trip?.view(session,pos),loc=sc||targetFor(route,session,pos);
  const ascState=lastAscentState||ascentDirector?.getState?.()||null;
  const descent=descentMode==='ski'?skiMode?.telemetry():descentMode==='glide'?glideMode?.telemetry():null;
  if(sc&&descentMode==='walk'&&session.leg==='out'&&ascState?.mode==='curated'&&ascState?.wayfinding){
   sc.goal=ascState.wayfinding.goalLabel||sc.goal;
   sc.leftM=ascState.wayfinding.goalDistM;
   if(sc.campPath&&sc.campPath.complete===false)sc.campPath={...sc.campPath,complete:true};
  }
  if(sc&&descentMode==='walk'&&!sc.primary&&!testAnchor&&!invalidSave&&canFitAtCamp(session,pos,route[0]))sc.primary={key:'camp-kit',label:'整理装备'};
  if(stageRoute)stageRoute.view(session,pos,sc);
  const campAcoustics=campRibbons&&session.stageId==='camp'?campWindExposure(trip.camp,pos[0],pos[2]):undefined;
  let wallPlant;
  if(qa&&session.line?.foothold){
   const stance=session.line.foothold,sole=climber.stats().planted,wall=trip.rules.wallFooting;
   const seat=wall?.rows[stance.row]?.[stance.phase];
   if(sole?.contact&&seat){
    const [x,y,z]=sole.contact,hit=contact.wallSupport(x,z);
    wallPlant={...sole,inSeat:wall.inSeat(seat,x,z),colliderGap:hit===null?null:y-hit};
   }
  }
  const canLaunchDescent=Boolean(trip&&!stageRoute&&descentMode==='walk'&&!session.line&&(session.leg==='summit'||session.summit||(ascentDirector?.getMode?.()==='realistic'&&pos[1]>6200)));
  const frState=(descentMode!=='walk'&&!activeLineId)?null:(freerideCourse?.state?.()||null);
  const freeride=frState?{...frState,personalBests:freerideCourse?.getPersonalBests?.()||null}:null;
  const opening={active:Boolean(openingTitle?.active),progress:openingTitle?clamp(openingTitle.elapsed/openingTitle.duration,0,1):1};
  const syncedAsc=ascState?{...ascState,openingTitle:opening}:null;
  return {journey:sc,descentMode,descent,canLaunchDescent,ascent:syncedAsc,openingTitle:opening,autoCruise,flyoverActive:Boolean(activeFlyoverCam?.active),fpv:Boolean(cam.fpv&&!cam.panoramaMode),panoramaMode:Boolean(cam.panoramaMode),gazeMode,gazeHideClimber,gazeFov,solarHour:solarClock(),freeride,freerideLines:FREERIDE_LINES,quality:getQualityInfo(),qualityTier:activeTier,lightingMood:LIGHTING_MOODS[lightingMoodIdx],weather:lastWeather||weatherSys?.currentPreset?.()||null,geologyStats:qa?alpineGeology?.stats?.():undefined,cinemaPost:qa?cinemaPost?.stats?.():undefined,campAcoustics,campWindRibbons:qa?campRibbons?.stats():undefined,stageFinished:session.stageFinished,stageTravelM:session.stageTravelM??0,sessionId:session.id,dressing:qa?dressing?.stats?.():undefined,fieldOffer:descentMode==='walk'?(field?.view(session,pos,cam.yaw,cam.zoom,sc)??null):null,fieldDetail:qa?field?.diagnostics():undefined,surfaceDiag:surfaceDiag(pos,cam.yaw),phase:session.leg,testVisit:!!testAnchor,position:pos,stationM:loc.stationM,acrossM:loc.acrossM,leftM:descent?descent.waypointDistM:loc.leftM,
   distanceM:session.distanceM,seconds:session.seconds,ascentM:session.ascentM,descentM:session.descentM,heading:cam.yaw,look:cam.pitch,zoom:cam.zoom,bearing:descent?descent.bearing:loc.bearing,gait:trip?.rules.gait??{active:false,reason:null},
   wallPlant,
   summitField:qa?summitField?.stats():undefined,ropePose:qa&&summitField?.hand?climber.stats().ropePose:undefined,campAsset:qa&&trip?.camp?'v05':undefined,campPanorama:qa?trip?.camp?.horizon?.weight:undefined,geo:geographic(pos[0],pos[2]),time:solarClock(),altM:pos[1],steps:contact.stats.steps,grounded:descent?(descent.grounded??false):contact.stats.grounded,recenters:contact.stats.recenters,
   clip:renderCount,solar:lastLight,peak:qa?peak?.stats():undefined,crown:qa?peakCrown?.stats():undefined,valley:qa?valleyLook?.stats():undefined,pixels:qa?pixels.stats():undefined,viewCamera:qa?{eye:camera.position.toArray(),dir:camera.getWorldDirection(new T.Vector3()).toArray(),vfov:camera.fov}:undefined,paceCurrent:qa?trip?.rules.commandedMps:undefined,iceTable:qa?glacierTable?.site:undefined,rhythm:qa?rhythm?.sites():undefined,windbreaks:qa?rhythm?.windbreaks():undefined,drawCalls:cinemaPost?.stats?.().sceneDrawCalls||renderer.info.render.calls,triangles:cinemaPost?.stats?.().sceneTriangles||renderer.info.render.triangles,rangeReady:!!range,vistaPhotoReady:!!megaVista?.photoReady,rangeIssue:qa?rangeIssue:undefined,atWall:trip?Math.abs(loc.stationM-(trip.g.stations.find(x=>x.id==='face-foot')?.stationM??-1000))<38&&loc.acrossM<15:Math.hypot(pos[0]-end.x,pos[2]-end.z)<17,looking:!!wallLook,westReady:qa?terrain.westReady:undefined,partyReady:qa?!!wallParty?.stats?.().peopleReady:undefined,scan:near.describe?.(pos[0],pos[2])??null};
 }
 function save(){if(invalidSave||disposing||testAnchor||descentMode!=='walk')return false;
  try{storage?.setItem(saveKey,JSON.stringify({version:trip?.version||VERSION,position:contact.position,session,view:{yaw:cam.yaw,pitch:cam.pitch,zoom:cam.zoom,hasPulledBack:cam.hasPulledBack,faceYaw,paused:still}}));lastSaveAt=session.seconds;return true;}
  catch{onSaveProblem('这个浏览器未能保存，请保留页面。');return false;}
 }
 // The explicit pause-menu test command is a temporary visit. An ordinary walk has no position shortcut.
 function visitTestStop(){
  cancelOpeningTitle();autoCruise=false;trailTurn=null;moveVelU=moveVelV=0;strideAmp=0;
  if(descentMode!=='walk')startDescent('walk');
  field?.reset();
  if(!testAnchor){save();testAnchor={position:contact.position,session,view:{...cam},faceYaw};session=typeof structuredClone==='function'?structuredClone(session):JSON.parse(JSON.stringify(session));testStop=trip?0:(session.highestStationM>1840?1:0);}
  trip?.rules.clearMovement();wallLook=summitPan=null;
  // Jump only the test avatar. A player who pulled back keeps the same lens and bearing.
  const frameStop=(yaw,pitch)=>{if(!cam.hasPulledBack){cam.yaw=yaw;cam.pitch=pitch;}faceYaw=yaw;gradeSmoothed=0;lastSpeed=0;moving=false;shadowDirty=true;dirty=true;};
  if(trip){const st=trip.beginTest(session,testStop++);contact.setTestPosition(st.p.x,st.p.z);syncSurface();frameStop(st.yaw,st.pitch);if(session.leg==='summit'&&!cam.hasPulledBack&&!matchMedia('(prefers-reduced-motion:reduce)').matches)summitPan={t:0,startYaw:cam.yaw,startPitch:0.042,sweepRad:0.92};return st.name;}
  const wall=testStop%2===1;testStop++;const pt=wall?route.at(-1):routeAt(route,1812.264);contact.setTestPosition(pt.x,pt.z);
  session.leg=wall?'back':'out';frameStop((wall?54:60)*Math.PI/180,wall?.23:.14);return wall?'洛子壁脚':'冰壁全景';
 }
 function returnFromTest(){cancelOpeningTitle();autoCruise=false;trailTurn=null;moveVelU=moveVelV=0;strideAmp=0;if(descentMode!=='walk')startDescent('walk');field?.reset();wallLook=summitPan=null;if(!testAnchor)return false;trip?.rules.clearMovement();const {position,session:real,view,faceYaw:oldFacing}=testAnchor;testAnchor=null;session=real;contact.setTestPosition(position[0],position[2]);Object.assign(cam,view);faceYaw=oldFacing;gradeSmoothed=0;lastSpeed=0;moving=false;surfaceDirty=true;shadowDirty=true;dirty=true;return true;}
 function observe(x,y){
  cancelOpeningTitle();ascentDirector?.cancelCrestCinema?.();trailTurn=null;
  field?.releaseAim();wallLook=summitPan=null;
  const minPitch=(descentMode==='walk'&&!gazeMode)?-0.36:-1.18;
  const maxPitch=(descentMode==='walk'&&!gazeMode)?0.88:1.36;
  cam.yaw-=x*.0054;cam.pitch=clamp(cam.pitch+y*.0044,minPitch,maxPitch);
  if(!gazeMode){
   camManualCooldown=descentMode!=='walk'?2.2:1.8;
   if(descentMode!=='walk'&&cam.fpv){
    const heading=descentMode==='glide'?(glideMode?.yaw??faceYaw):(skiMode?.yaw??faceYaw);
    if(Number.isFinite(heading)){
     const off=Math.atan2(Math.sin(cam.yaw-heading),Math.cos(cam.yaw-heading));
     cam.yaw=heading+clamp(off,-0.46,0.46);
    }
    cam.pitch=clamp(cam.pitch,-0.60,0.45);
   }
  }
  dirty=true;
 }
 function setLightingMood(idOrIdx){
  const idx=typeof idOrIdx==='number'?((idOrIdx%LIGHTING_MOODS.length)+LIGHTING_MOODS.length)%LIGHTING_MOODS.length:LIGHTING_MOODS.findIndex(m=>m.id===idOrIdx);
  if(idx<0)return LIGHTING_MOODS[lightingMoodIdx];
  lightingMoodIdx=idx;
  userMoodOverridden=true;
  customSolarHour=null;
  const mood=LIGHTING_MOODS[idx];
  session.snapshot={...session.snapshot,date:mood.date,hour:mood.hour-session.seconds/3600,cloudCover:mood.cloudCover};
  envMapDirty=true;envMapDelay=isSoftwareRenderer?9999:1;shadowDirty=true;dirty=true;paintIfPaused();
  return mood;
 }
 function cycleLightingMood(){return setLightingMood(lightingMoodIdx+1);}
 function setWeatherPreset(idOrIdx){
  if(!weatherSys)return null;
  userWeatherOverridden=true;
  const w=weatherSys.setPreset(idOrIdx);
  if(w)lastWeather={...(lastWeather||{}),...w};
  weatherSnap=true;envMapDirty=true;envMapDelay=isSoftwareRenderer?9999:1;shadowDirty=true;dirty=true;paintIfPaused();
  return w;
 }
 function cycleWeatherPreset(){
  if(!weatherSys)return null;
  userWeatherOverridden=true;
  const w=weatherSys.cyclePreset();
  if(w)lastWeather={...(lastWeather||{}),...w};
  weatherSnap=true;envMapDirty=true;envMapDelay=isSoftwareRenderer?9999:1;shadowDirty=true;dirty=true;paintIfPaused();
  return w;
 }
 function disposeClimberRoot(oldRoot,keepRoot){
  if(!oldRoot)return;
  oldRoot.removeFromParent();
  const keepTex=new Set();
  keepRoot?.traverse(o=>{for(const m of o.material?[o.material].flat():[])for(const t of Object.values(m))if(t?.isTexture)keepTex.add(t);});
  const gs=new Set(),ms=new Set(),ts=new Set(),sk=new Set();
  oldRoot.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.skeleton)sk.add(o.skeleton);for(const m of o.material?[o.material].flat():[]){ms.add(m);for(const t of Object.values(m))if(t?.isTexture&&!keepTex.has(t))ts.add(t);}});
  gs.forEach(v=>v.dispose());ts.forEach(v=>v.dispose());ms.forEach(v=>v.dispose());sk.forEach(v=>v.dispose());
 }
 function setLoadout(nextLoadout){
  if(disposing||!climber||!nextLoadout)return false;
  const nextEq=nextLoadout?.slots?nextLoadout:null;
  if(!nextEq)return false;
  const prevKey=JSON.stringify(session.snapshot?.loadout?.slots||null);
  const nextKey=JSON.stringify(nextEq.slots||null);
  const pos=activePos();
  session.snapshot={
   ...session.snapshot,
   loadout:nextEq,
   ...(Number.isFinite(nextEq.totals?.weightKg)?{packKg:nextEq.totals.weightKg}:{}),
  };
  if(nextEq.totals?.oxygenSeconds&&pos[1]<5420&&session.distanceM<200&&session.body){
   const litres=nextEq.totals.oxygenSeconds===230?700:nextEq.totals.oxygenSeconds===125?300:450;
   session.body.capacityL=litres;session.body.oxygenL=litres;
  }
  if(prevKey===nextKey){save();shadowDirty=true;dirty=true;paintIfPaused();return true;}
  if(typeof climber.setLoadout==='function'){
   const res=climber.setLoadout(nextEq);
   if(res){shadowDirty=true;dirty=true;lastPoseTime=-1;updatePose(1/60);save();if(still)paintIfPaused();else draw(0);return true;}
  }
  if(typeof climber.appearance?.setLoadout==='function'){
   const res=climber.appearance.setLoadout(nextEq);
   if(res){shadowDirty=true;dirty=true;lastPoseTime=-1;updatePose(1/60);save();if(still)paintIfPaused();else draw(0);return true;}
  }
  if(loadoutSwapping){pendingLoadout=nextEq;return true;}
  loadoutSwapping=true;
  const oldClimber=climber;
  const oldPrintOwner=printOwner;
  const oldShadows=scene.children.filter(o=>o.userData?.base&&o.geometry?.type==='PlaneGeometry');
  oldShadows.forEach(sh=>sh.removeFromParent());
  climberLoader(scene,(x,z)=>visibleSupport(x,z),{
   posture:'loaded-walk',
   loadout:nextEq,
   snowAt:(x,z)=>{if(!trip)return true;const k=trip.surface.materialAt(x,z,ground(x,z),0)?.id;return k==='snow'||k==='ice';},
   isCancelled:()=>disposing||signal.aborted,
  }).then(nextClimber=>{
   if(disposing||signal.aborted){
    nextClimber?.destroy?.();disposeClimberRoot(nextClimber?.root,climber?.root);return;
   }
   climber=nextClimber;
   oldClimber?.destroy?.();
   disposeClimberRoot(oldClimber?.root,climber?.root);
   oldShadows.forEach(sh=>{sh.geometry?.dispose?.();sh.material?.dispose?.();});
   if(oldPrintOwner&&oldPrintOwner!==printOwner)oldPrintOwner.dispose?.();
   shadowDirty=true;dirty=true;lastPoseTime=-1;updatePose(1/60);save();
   if(still)paintIfPaused();else draw(0);
  }).catch(err=>{
   if(!disposing&&!signal.aborted){
    console.warn('原地换装失败，保留原装备外观',err);
    oldShadows.forEach(sh=>{if(!sh.parent)scene.add(sh);});
   }
  }).finally(()=>{
   loadoutSwapping=false;
   if(pendingLoadout&&!disposing&&!signal.aborted){
    const queued=pendingLoadout;pendingLoadout=null;setLoadout(queued);
   }
  });
  save();
  return true;
 }
 let rangePromise=null,rangeErrorAt=-60000,rangeFailures=0,rangeIssue=null;
 if(initialStop&&trip&&!(initialStop==='base'&&isFreshBaseSpawn)){if(!jumpToExpeditionPoint(initialStop)&&FREERIDE_LINES?.some?.(l=>l.id===initialStop))startFreerideLine(initialStop);}
 draw(1/60);
 function requestRange(){if(range||rangePromise||performance.now()-rangeErrorAt<Math.min(30000,1200*2**Math.min(rangeFailures,5)))return;
  rangePromise=makeHimalaya({T,scene,signal,sky,survey}).then(r=>{if(disposing||signal.aborted){r.dispose();return;}range=r;rangeFailures=0;rangeIssue=null;range.maskGround(m=>summitField?.maskGround(m));range.update(Math.max(cam.zoom,2200),summitField?.weight??0,trip?.camp?.horizon?.weight??0);dirty=true;}).catch(e=>{rangeErrorAt=performance.now();rangeFailures++;rangeIssue=String(e?.message||e);if(!signal.aborted&&cam.targetZoom>4300&&rangeFailures===1)onArrival('range-wait');}).finally(()=>{rangePromise=null;});}
 // Start fetching regional imagery, 360 mega-vista panorama & optional high-res micro-details only after first frame.
 requestRange();
 megaVista?.startLoad();
 near.loadDetail?.(()=>{if(!disposing){dirty=true;paintIfPaused();}});
 terrain.startWestward?.();
 const mapData=trip?Object.freeze({points:route,stations:trip.g.stations,peak:survey.meta.landmarks.find(q=>q.id==='everest'),reliefBounds:survey.meta.levels.find(q=>q.id==='fine')}):null;
 function planStage(){
  if(!stageRoute||!still||testAnchor)return null;
  plannedLeg=stageRoute.plan(session,contact.position);
  return plannedLeg;
 }
 function enterStage(){
  const leg=plannedLeg;plannedLeg=null;
  if(!leg||leg.blocked||!still||session.stageId!==leg.fromId)return false;
  const {spot,yaw,pitch}=leg.destination;
  if(!Number.isFinite(ground(spot.x,spot.z))||!stageRoute.arrive(session,leg))return false;
  field?.reset();trip.rules.clearMovement();wallLook=summitPan=null;
  const position=contact.standAt(spot.x,spot.z);syncSurface();
  session.lastMeasured=position.slice();faceYaw=cam.yaw=yaw;cam.pitch=pitch;
  cam.zoom=cam.targetZoom=leg.toId==='wall'?7.2:CAMERA_RANGE.start;cam.hasPulledBack=false;
  gradeSmoothed=lastSpeed=0;moving=false;shadowDirty=true;dirty=true;lastPoseTime=-1;lastWind=0;windSampleTime=-Infinity;
  save();draw(0);return true;
 }
 function finishStage(){
  if(!stageRoute||!still||testAnchor)return false;
  session.stageFinished=true;save();return true;
 }
 return {draw,planStage,enterStage,finishStage,startDescent,startFreerideLine,restartDescent,triggerDescentAction,jumpToExpeditionPoint,ascentCommand,getAscentPackItems:()=>PACK_ITEMS,getAscentActs:()=>ASCENT_ACTS,getExpeditionSummary,setLightingMood,cycleLightingMood,setSolarHour,setWeatherPreset,cycleWeatherPreset,setQualityMode,cycleQualityMode,getQualityInfo,setAutoCruise,getAutoCruise:()=>autoCruise,capturePosterPhoto,sightlineState,setLoadout,toggleFpv,setSelfieFraming,cancelCrestCinema,togglePanorama,toggleGazeMode,toggleGazeClimber,setGazeFov,projectLandmarks,stageLocations:stageRoute?.locations,frameCadence(ms){if(!full||activeFlyoverCam?.active||lastAscentState?.flyover?.active)return;const scale=pixels.observe(ms);if(Math.abs(renderer.getPixelRatio()-scale)>.004)renderer.setPixelRatio(scale);if(qualityMode==='auto'&&activeTier==='cinema'&&pixels.sustainedSlow())applyQualityTier('fast');},move,status,route,mapData,observe,save,visitTestStop,touchScene(x,y){
   const wasOpening=Boolean(openingTitle?.active);
   cancelOpeningTitle();
   if(wasOpening)return true;
   if(cancelCrestCinema()){dirty=true;return true;}
   if(still||gazeMode||descentMode!=='walk'||activeFlyoverCam?.active||lastAscentState?.flyover?.active)return false;
   const rect=canvas.getBoundingClientRect();
   if(summitField?.pull(x,y,rect,camera,contact.position,cam.zoom)){
    clearTimeout(emptyTapTimer);emptyTapTimer=0;lastEmptyTap.time=0;
    wallLook=summitPan=null;dirty=true;return true;
   }
   const lx=x-rect.left,ly=y-rect.top;
   const hitWorldPoint=(wp,maxPx)=>{
    if(!wp||!Number.isFinite(wp[0])||!Number.isFinite(wp[2])||!rect.width||!rect.height)return false;
    const wy=(Number.isFinite(wp[1])?wp[1]:(ground(wp[0],wp[2])||activePos()[1]))+0.9;
    projV.set(wp[0],wy,wp[2]);
    eyeV.copy(projV).applyMatrix4(camera.matrixWorldInverse);
    if(eyeV.z>=-0.3)return false;
    projV.project(camera);
    const sx=(projV.x*0.5+0.5)*rect.width;
    const sy=(-projV.y*0.5+0.5)*rect.height;
    return Math.hypot(sx-lx,sy-ly)<=maxPx;
   };
   const nearCairn=lastAscentState?.nearbyCairn;
   if(ascentDirector&&nearCairn&&!nearCairn.liked&&hitWorldPoint(nearCairn.pos,56)){
    clearTimeout(emptyTapTimer);emptyTapTimer=0;lastEmptyTap.time=0;
    ascentCommand('ascent-cairn-like',{cairnId:nearCairn.id});
    return true;
   }
   const nearWonder=lastAscentState?.nearbyWonder;
   if(ascentDirector&&nearWonder&&!lastAscentState?.activeWonderStory&&hitWorldPoint(nearWonder.pos,64)){
    clearTimeout(emptyTapTimer);emptyTapTimer=0;lastEmptyTap.time=0;
    ascentCommand('ascent-inspect-relic',{relicId:nearWonder.id});
    return true;
   }
   // Empty snow/mountain tap: double-tap toggles Auto-Cruise; single-tap stops Auto-Cruise or summons Guiding Wind scan!
   const nowMs=performance.now();
   const isDoubleTap=lastEmptyTap.time>0&&(nowMs-lastEmptyTap.time)<=320&&Math.hypot(x-lastEmptyTap.x,y-lastEmptyTap.y)<=36;
   if(isDoubleTap){
    clearTimeout(emptyTapTimer);emptyTapTimer=0;
    lastEmptyTap.time=0;
    if(nowMs-lastCruiseStopMs<240)return true;
    const active=setAutoCruise(!autoCruise);
    onArrival({type:'ascent-auto-cruise-toggle',active},session.seconds);
    dirty=true;
    return true;
   }
   lastEmptyTap={time:nowMs,x,y};
   clearTimeout(emptyTapTimer);
   emptyTapTimer=setTimeout(()=>{
    emptyTapTimer=0;
    if(disposing||still||gazeMode||descentMode!=='walk'||activeFlyoverCam?.active||openingTitle?.active||lastAscentState?.flyover?.active)return;
    if(autoCruise){
     setAutoCruise(false);
     lastCruiseStopMs=performance.now();
     onArrival({type:'ascent-auto-cruise-toggle',active:false},session.seconds);
     dirty=true;
     return;
    }
    if(ascentDirector){
     ascentDirector.triggerScan(activePos(),cam.yaw);
     lastAscentState=ascentDirector.getState();
     dirty=true;
     paintIfPaused();
    }
   },240);
   return true;
  },execute(key){
   cancelOpeningTitle();if(!trip)return null;
   if(key==='start-ski')return startDescent('ski')?'ski-start':'';
   if(key==='start-glide')return startDescent('glide')?'glide-launch':'';
   if(key==='dismount')return startDescent('walk')?'descent-dismount':'';
   if(key==='rest'||key==='camp-rest'){
    const ev=trip.rules.action(session,contact.position,'rest');
    if(!ev&&session.body){
     session.seconds+=1800;
     session.body.stamina=100;
     session.body.cold=Math.max(0,(session.body.cold||0)-38);
     session.body.arms=Math.min(4,(session.body.arms||0)+2);
     wallLook=summitPan=null;dirty=true;save();onArrival('rest',session.seconds);
     return 'rest';
    }
    if(ev){wallLook=summitPan=null;dirty=true;save();onArrival(ev,session.seconds);}
    return ev||'rest';
   }
   const ev=trip.rules.action(session,contact.position,key);
   if(ev){wallLook=summitPan=null;dirty=true;if(ev==='return')cam.yaw=trip.rules.context(session,contact.position).bearing;save();onArrival(ev);}
   return ev;
  },
  fieldAction(){
   cancelOpeningTitle();
   if(!field||still||gazeMode||descentMode!=='walk')return null;
   const p=contact.position,result=field.act(session,p,cam.yaw,cam.zoom,trip.view(session,p));
   if(result){
    if(result.state==='open'&&result.focus){
     const fx=result.focus.x,fy=result.focus.y,fz=result.focus.z;
     if(Number.isFinite(fx)&&Number.isFinite(fz)){
      const dx=fx-p[0],dz=fz-p[2],horiz=Math.hypot(dx,dz);
      if(horiz>0.4){
       const dy=(Number.isFinite(fy)?fy:p[1])-(p[1]+1.55);
       cam.yaw=Math.atan2(dx,dz);
       cam.pitch=clamp(Math.atan2(dy,horiz),-0.35,0.45);
       cam.targetZoom=result.mode==='banks'?1.55:2.15;
       cam.zoom=Math.min(cam.zoom,cam.targetZoom);
       camManualCooldown=1.5;
       trailTurn=null;
      }
     }
    }else if(result.state==='closed'){
     cam.targetZoom=Math.max(cam.targetZoom,CAMERA_RANGE.start);
     camManualCooldown=0;
    }
    updatePose(0);dirty=true;save();draw(0);
   }
   return result;
  },fieldCancel(){if(!field?.cancel())return false;dirty=true;draw(0);return true;},fieldReading(){return field?.read(session)??null;},fieldSites(){
   if(!qa||!field)return null;const brief=a=>({id:a.id,kind:a.mode||a.kind,stationM:a.stationM,x:a.x,z:a.z,y:ground(a.x,a.z)});
   return {stations:field.siteData.map(brief),traces:field.traceData.map(brief)};
  },
  result(){return trip&&session.leg==='done'&&!testAnchor&&!invalidSave?trip.record(session):null;},returnFromTest,saveOk:!invalidSave,get snapshot(){return session.snapshot;},canvas,summitPositionAdjusted:!!saved.summitPositionAdjusted,resumed:saved.status==='ok',resumedPaused:saved.status==='ok'&&saved.view.paused===true,
  lookAtWall:startWallLook,releaseLook(){field?.releaseAim();wallLook=summitPan=null;},zoom(mult){cancelOpeningTitle();trailTurn=null;if(gazeMode){setGazeFov(gazeFov*Math.pow(mult,0.55));return;}field?.releaseAim();wallLook=summitPan=null;adjustZoom(cam,mult);if(mult>1&&cam.targetZoom>CAMERA_RANGE.start)cam.hasPulledBack=true;if(cam.targetZoom>3000)requestRange();dirty=true;},
  faceTrail(){cancelOpeningTitle();field?.releaseAim();wallLook=summitPan=null;const p=activePos();const targetYaw=descentMode==='ski'?skiMode.telemetry().bearing:descentMode==='glide'?glideMode.telemetry().bearing:(stageRoute?.localBearing(session,p)??(trip?trip.rules.context(session,p,true).bearing:targetFor(route,session,p).bearing));if(descentMode==='walk'&&!matchMedia('(prefers-reduced-motion:reduce)').matches){trailTurn={t:0,dur:0.45,startYaw:cam.yaw,targetYaw};}else{trailTurn=null;cam.yaw=targetYaw;}camManualCooldown=0;dirty=true;},
  pause(){clearTimeout(emptyTapTimer);emptyTapTimer=0;cancelOpeningTitle();autoCruise=false;trailTurn=null;moveVelU=moveVelV=0;strideAmp=0;pixels.reset();summitField?.pause();field?.stop();trip?.rules.clearMovement();wallLook=summitPan=null;still=true;moving=false;lastSpeed=0;dirty=true;contact.pause();paintIfPaused();},resume(){still=false;summitField?.resume();contact.resume();dirty=true;},
  autosave(){if(session.seconds-lastSaveAt>12)save();},dispose(){signal.removeEventListener('abort',abortHandle);shutdown();}};
}

