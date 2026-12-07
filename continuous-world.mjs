import {createSurfaceFoundation} from './world-surface-foundation.mjs';
import {parisRoofSurvey} from './world-paris-roofs.mjs';
import {orbitalLightShader,loadOrbitalLight} from './world-orbital-light.mjs';
import {mountMassifOrbit} from './massif-observer.mjs?build=massif-observation-2';
import {MASSIF_SUMMIT} from './massif-observation-data.mjs?build=massif-observation-2';
import {waitForWorldAssetControl} from './world-asset-cache.mjs?build=v21.2-20261105-route-stories';
// One persistent WGS84 scene from orbit to the same streamed ground surface.
// Global EOX 2016 and one georeferenced historical Everest base share this Globe.
// The optional raw Venus core is never loaded; no renderer or camera handoff.
import {layoutGlobeMarkers,globeRegionsFor,isGlobePointDiscovered} from './globe-layout.mjs?build=v21.2-20261105-route-stories';
import {addPolarCaps,createWorldBase,createSelectedAtlas,presentedRasterLevel,footprintOpacity,registerReturnRaster,captureReturnSurface,restoredReturnSurface,softenImageBorder} from './world-imagery.mjs?build=field-trail-atlas-1';
import {TRAIL_WORLD} from './world-trail-surveys.mjs?build=field-trail-atlas-1';
import {worldQualityFor,createMotionResolutionPolicy} from './world-performance.mjs?build=v21.2-20261105-route-stories';
import {createContinuousTerrain} from './continuous-terrain.mjs?build=field-trail-atlas-1';
import {destinationViewFor,destinationFocusFor,EOX_REGIONAL_FALLBACK} from './destination-view.mjs?build=massif-k3-20261110';
import {routePreviewFromGeoJSON,routeOverviewFor,routePoiLod} from './route-preview.mjs?build=v21.2-20261105-route-stories';
import {createPreviewImagery,previewImageryFor,previewImageryAround,IGN_PREVIEW_SOURCE,GSI_PREVIEW_SOURCE,PREVIEW_IMAGERY_PLACE_IDS} from './preview-imagery.mjs?build=khumbu-field-30';
import {previewCameraAcceptance} from './activity-preview-progress.mjs?build=khumbu-field-30';
import {cameraForRaster,registeredArrivalCamera,isGlobalDisclosure,worldSelectionFor,explorationFlightSeconds,catalogNeighborhoods,explorationDisclosure,layoutExplorationMarkers,geographicDistance} from './globe-exploration.mjs?build=khumbu-field-30';
import {PLACE_ATLASES} from './assets/place-atlases/catalog.mjs?build=v21.2-20261105-route-stories';
import {createContinuousZoom} from './continuous-zoom.mjs?build=v21.2-20261105-route-stories';
const assetBase=new URL('./assets/',import.meta.url),vendorBase=new URL('./assets/cesium/',import.meta.url);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
let libraryPromise;
function stylesheet(url){if(!document.querySelector(`link[href="${url}"]`)){const node=document.createElement('link');node.rel='stylesheet';node.href=url;document.head.append(node);}}
async function loadCesium(){
 stylesheet(new URL('./continuous-world.css?build=v21.2-20261105-route-stories',import.meta.url).href);stylesheet(new URL('Widgets/widgets.css',vendorBase).href);
 if(window.Cesium)return window.Cesium;
 await waitForWorldAssetControl();
 if(!libraryPromise){window.CESIUM_BASE_URL=vendorBase.href;libraryPromise=new Promise((resolve,reject)=>{const script=document.createElement('script');globalThis.__fieldPack.script(new URL('Cesium.js?build=v21.2-20261105-route-stories',vendorBase)).then(()=>window.Cesium?resolve(window.Cesium):reject(Error('地球引擎没有完成初始化')),reject);}).catch(error=>{libraryPromise=null;throw error;});}
 return libraryPromise;
}
// The local 32K mosaic remains visible through transparent ancestors. Only
// satellite tiles finer than that mosaic contribute pixels above it.
function finerSatelliteProvider(C, options) {
 const online = new C.UrlTemplateImageryProvider({...options,hasAlphaChannel:true});
 const blank=document.createElement('canvas');blank.width=blank.height=1;
 const requestOnline=online.requestImage.bind(online);
 let remoteBlockedUntil=0;
 online.requestImage=(x,y,level,request)=>{
  if(level<8)return Promise.resolve(blank);
  if((typeof navigator!=='undefined'&&navigator.onLine===false)||Date.now()<remoteBlockedUntil){
   return Promise.resolve(blank);
  }
  const pending=requestOnline(x,y,level,request);
  if(!pending||typeof pending.then!=='function')return pending;
  let timer=null;
  return Promise.race([
   pending.catch(()=>{remoteBlockedUntil=Date.now()+30000;return blank;}),
   new Promise(resolve=>{timer=setTimeout(()=>{remoteBlockedUntil=Date.now()+30000;try{request?.cancel?.();}catch{}resolve(blank);},2500);}),
  ]).finally(()=>clearTimeout(timer));
 };
 return online;
}
export async function mountContinuousWorld(host,options={}){
 if(!host)throw new TypeError('需要持久化世界容器');
 const started=performance.now(),C=await loadCesium(),rad=C.Math.toRadians,deg=C.Math.toDegrees;
 // Progress passes a country/passport visibility snapshot; keep foreign catalog
 // records available so a later passport unlock updates this persistent scene.
 const points=(options.points||[]).filter(p=>p&&typeof p.id==='string'&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)).map(p=>({...p,...(p.country&&p.country!=='CN'?{visible:undefined}:{})}));
 const imageryPoints=points.filter(point=>PREVIEW_IMAGERY_PLACE_IDS.includes(point.id));
 let hasPassport=options.hasPassport===true,selectedId=options.selectedId||points[0]?.id||null,mode='orbit',season='summer',filter=null;
 let destroyed=false,paused=false,hibernated=false,readyDone=false,requestId=0,pendingCameraRequest=null,pausedCameraRequest=null,frameCount=0,cameraSettledFrame=-1,lastNotice=0,lastLabel=0,flight=false,flightTween=null,routeManifest=null,viewNoticeTimer=null;
 let markerLayout=null,lastLayout=0,lastMotion=-Infinity,refineTimer=null,detailTimer=null,frameStart=0,lastDiagnostics=0;
 let waitingForArrival=null;
 let surfacePresented=false,openingTexturePresented=false,lastSurfaceCheck=-1,everestImageryLayer=null;
 let texturedOpeningFrames=0;
 let detailSurface={at:-Infinity,level:null,imagery:false};
 let previousCameraMatrix=null;const frameSamples=[],labelSamples=[],frameIntervals=[];let lastActiveRender=0;
 let currentTarget=null,currentAnchor=null,currentFrame=C.Matrix4.IDENTITY,identities=null,identityViolations=0,zoomIntent=null;
 const resolvedAnchors=new Map();
 const events=[],stats={state:'loading',mode,frames:0,firstFrameMs:0,sourceErrors:0,imageryErrors:0,queue:0,markers:0,selectedVisible:false,identityViolations:0,season,terrain:'public-terrarium+everest-dem',imagery:'EOX Sentinel 2016'};
 let resolveReady;const ready=new Promise(resolve=>{resolveReady=resolve;});
 const surface=document.createElement('div');surface.className='continuous-world-surface';surface.dataset.state='loading';surface.dataset.mode=mode;
 const canvasHost=document.createElement('div');canvasHost.className='continuous-world-canvas';const labels=document.createElement('div');labels.className='continuous-world-labels';surface.append(canvasHost,labels);host.append(surface);
 let terrain=null,viewer=null,resize=null,watchdog=null,credits=null,previewImagery=null,gestureZoom=null,massifControls=null;
 let massifHero=false,massifAdoption=null;
 try{
 credits=document.createElement('details');credits.className='continuous-world-source';credits.hidden=typeof options.isCreditsVisible==='function'?!options.isCreditsVisible():host.classList.contains('is-hidden');const summary=document.createElement('summary');summary.textContent='影像与地形来源';summary.setAttribute('aria-label','查看卫星影像和地形的数据来源');credits.append(summary);
 credits.insertAdjacentHTML('beforeend',`<p><a href="https://cloudless.eox.at/documentation/faq" target="_blank" rel="noopener">EOxCloudless / EOX</a> · modified Copernicus Sentinel 2016 · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>。历史影像，不代表当前雪况。</p><p><a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Mapzen Terrain Tiles / USGS / NASA / NOAA 与区域数据方</a>；珠峰局部 DEM 和 OSM 路线：<a href="${new URL('everest-source.md',assetBase).href}" target="_blank" rel="noopener">来源、ODbL 1.0 与精度</a>。</p><p>山体按真实高程显示；珠峰局部采样约73×52米。影像放大不会增加实测细节。表面光照由真实网格斜率计算，是查看山势的效果；不是实时照明。源高程垂直基准未精确改正，极区仅以低精度椭球面补齐；仅供虚拟体验。</p>`);document.body.append(credits);
 credits.insertAdjacentHTML('beforeend',`<p>南坳线为2026-10-01归档的历史路线参照：<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL 1.0</a>。<a href="${new URL('routes/everest-south-col.provenance.json',assetBase).href}" target="_blank" rel="noopener">归档、来源与精度</a>；线路随显示地形贴地，营地保持独立原坐标。不是当季通行线、实测攀登轨迹或练习场的精确位置。</p>`);
 const state=(value,message='')=>{
  if(destroyed)return;
  stats.state=value;surface.dataset.state=value;
  surface.classList.toggle('is-travelling',value==='loading'&&(flight||pendingCameraRequest!==null));
  options.onState?.({state:value,message,stats:{...stats}});
 };
 const isWorldStage=()=>host.dataset.stage?host.dataset.stage==='world':!options.initialStage||options.initialStage==='world';
 const listen=(node,type,fn,opts)=>{node.addEventListener(type,fn,opts);events.push(()=>node.removeEventListener(type,fn,opts));};
 terrain=await createContinuousTerrain({Cesium:C,assetsBase:assetBase,onStats:()=>{if(viewer&&!destroyed)notify();}});
 const enableEverest=options.localImagery!==false&&!new URL(document.location.href).searchParams.has('globalImageryOnly');
 stats.localImagery=enableEverest?'idle':'disabled';
 if(enableEverest)credits.insertAdjacentHTML('beforeend',`<p>珠峰群峰高程与衍生视图：<a href="${new URL('massif-preview/sources.html',assetBase).href}" target="_blank" rel="noopener">Etienne Berthier、Copernicus、Mapzen / NASA 与处理记录</a>。珠峰历史影像：<a href="${new URL('everest-albedo-source.json',assetBase).href}" target="_blank" rel="noopener">Sentinel-2 2024-02-16 + Venus / CNES / ISA</a> · <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener">CC BY-NC 4.0</a>。完整历史影像按同一地理范围贴地，外围1.8公里仅透明羽化；不同年份的雪色可能有差异。<a href="${new URL('world/orbit/sources.json',assetBase).href}" target="_blank" rel="noopener">全球低层瓦片与羽化处理记录</a>。</p>`);
 C.Ion.defaultAccessToken='';
 viewer=new C.Viewer(canvasHost,{terrainProvider:terrain,baseLayer:false,animation:false,timeline:false,baseLayerPicker:false,geocoder:false,homeButton:false,sceneModePicker:false,navigationHelpButton:false,fullscreenButton:false,selectionIndicator:false,infoBox:false,scene3DOnly:true,requestRenderMode:true,maximumRenderTimeChange:Infinity,useBrowserRecommendedResolution:false,contextOptions:{webgl:{alpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'}},msaaSamples:1});
 const scene=viewer.scene,camera=viewer.camera,globe=scene.globe,input=scene.screenSpaceCameraController;
 const parisRoofs=parisRoofSurvey(C,scene,()=>!paused&&isWorldStage()&&selectedId==='paris'&&(flight||pendingCameraRequest!==null));events.push(()=>parisRoofs.destroy());
 viewer.canvas.dataset.continuousScene='wgs84-1';viewer.canvas.setAttribute('aria-label','可连续缩放与旋转的真实地球和山脉');viewer.canvas.setAttribute('tabindex','0');
 identities={viewer,scene,camera,globe,canvas:viewer.canvas};
 // A software rasterizer pays for the full drawing buffer on the CPU. Set
 // its orbit budget before the first frame; reallocating it mid-drag causes
 // visible stalls. Navigation labels and immersive preview images stay native.
 const gl=viewer.canvas.getContext('webgl2')||viewer.canvas.getContext('webgl');
 const rendererInfo=gl?.getExtension('WEBGL_debug_renderer_info');
 const software=rendererInfo&&/swiftshader|llvmpipe|software rasterizer|microsoft basic render/i.test(gl.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL));
 if(software)globe.showGroundAtmosphere=false;
 const low=software||(navigator.deviceMemory>0&&navigator.deviceMemory<=4)||(navigator.hardwareConcurrency||8)<=4;
 globe.maximumScreenSpaceError=low?3.6:2.9;globe.tileCacheSize=low?8:10;globe.preloadAncestors=false;globe.preloadSiblings=false;globe.loadingDescendantLimit=2;globe.enableLighting=false;globe.depthTestAgainstTerrain=true;globe.baseColor=C.Color.fromCssColorString('#173341');scene.highDynamicRange=false;scene.fog.enabled=true;scene.fog.visualDensityScalar=.035;scene.backgroundColor=C.Color.fromCssColorString('#030b15');if(scene.skyBox)scene.skyBox.show=false;if(scene.sun)scene.sun.show=false;if(scene.moon)scene.moon.show=false;
 // WebMercator has no polar DEM. Close only the uncovered caps with an explicitly
 // low-detail WGS84 ellipsoid surface, rather than inventing measured relief.
 addPolarCaps(C,scene,assetBase);
 input.enableCollisionDetection=true;input.minimumZoomDistance=650;input.maximumZoomDistance=60000000;input.inertiaZoom=.76;input.inertiaSpin=.85;input.inertiaTranslate=.8;input.enableLook=false;
 const baseLayer = createWorldBase(C,viewer,assetBase);
 const foundation=createSurfaceFoundation(C,viewer,baseLayer,assetBase);
 const atlasPoints=new Map(points.map(p=>[p.id,p]));
 const allowsAtlas=id=>{const p=atlasPoints.get(id);return !!p&&isGlobePointDiscovered(p,hasPassport);};
 const streamedLayers=[];
 const isFineLocalWindow=win=>Boolean(win&&Number.isFinite(win.metresPerPixel)&&win.metresPerPixel<=9.5&&!/^eox/i.test(win.source||''));
 const atlasLayerIndex=(win,existing=[])=>{
  const baseStreamIdx=viewer.imageryLayers.indexOf(imageryLayer);
  if(!isFineLocalWindow(win))return Math.max(0,baseStreamIdx);
  const topStreamIdx=streamedLayers.reduce((m,l)=>Math.max(m,viewer.imageryLayers.indexOf(l)),baseStreamIdx);
  const fineAbove=existing.filter(l=>viewer.imageryLayers.indexOf(l)>topStreamIdx).length;
  return Math.max(0,topStreamIdx+1+fineAbove);
 };
 const selectedAtlas=createSelectedAtlas(C,viewer,baseLayer,atlasLayerIndex,allowsAtlas);
 const imagery=finerSatelliteProvider(C,{url:'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',tilingScheme:new C.WebMercatorTilingScheme(),maximumLevel:14,credit:new C.Credit('<a href="https://cloudless.eox.at/">EOxCloudless / EOX</a> · modified Copernicus Sentinel 2016 · CC BY 4.0')});
 const imageryLayer=viewer.imageryLayers.addImageryProvider(imagery);imageryLayer.brightness=.91;imageryLayer.saturation=.88;imageryLayer.show=false;streamedLayers.push(imageryLayer);
 // These permanent, clipped second layers share the same Globe. They never
 // replace its 2016 base or move a camera/anchor, and request only visible tiles.
 if(options.regionalImagery!==false){
 const regionalCredit=`<a href="https://cloudless.eox.at/">EOxCloudless</a> / <a href="https://eox.at/">EOX IT Services GmbH</a> · modified Copernicus Sentinel data 2024 · <a href="${EOX_REGIONAL_FALLBACK.licenseUrl}">CC BY-NC-SA 4.0</a>`;
 for(const bounds of EOX_REGIONAL_FALLBACK.rectangles){const rectangle=C.Rectangle.fromDegrees(...bounds),provider=finerSatelliteProvider(C,{url:EOX_REGIONAL_FALLBACK.url,tilingScheme:new C.WebMercatorTilingScheme(),maximumLevel:14,rectangle,credit:new C.Credit(regionalCredit)}),layer=new C.ImageryLayer(provider,{rectangle});layer.brightness=.91;layer.saturation=.88;layer.show=false;streamedLayers.push(layer);viewer.imageryLayers.add(layer);provider.errorEvent.addEventListener(error=>{stats.sourceErrors++;stats.imageryErrors++;error.retry=layer.show&&!paused&&(error.timesRetried??0)<1;if(layer.show&&!surfacePresented&&!paused)state('degraded','斐济局部历史影像仍在载入');});}
 credits.insertAdjacentHTML('beforeend',`<p>全球与区域底图来自 <a href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/">NASA Earth Observatory · Blue Marble 2004</a>。2004 年 7 月的历史月合成，全球细图由 500 米源影像制作，赤道约 1.22 公里/纹素。<a href="${new URL('world/orbital-imagery/source.json',assetBase).href}">分幅来源与处理记录</a>。地点影像按可用覆盖叠加。</p><p>斐济区域使用 ${regionalCredit}，补齐2016原源缺测；按真实坐标常驻同一地球，仅分日期线两侧裁切。<a href="https://cloudless.eox.at/license-non-commercial" target="_blank" rel="noopener">仅用于当前非商业演示；商用不可直接沿用此公开来源</a>。年份变化不代表实时雪况、精细模型或实测海底。</p>`);
 }
 function syncRegionalImagery(range,now){
  foundation.update(range,isWorldStage()&&!paused);
  const stage=host.dataset.stage;
  const inMassifCore=enableEverest&&currentAnchor&&range<28000
    &&Math.abs(currentAnchor.lon-86.90)<.20&&Math.abs(currentAnchor.lat-28.00)<.16
    &&massifBands.some(b=>b.span===55000&&b.layer.alpha>.92);
  if(baseLayer._wholeLayer){
   baseLayer._wholeLayer.show=range>320000||!baseLayer.show;
  }
  const local=selectedAtlas.update(!paused&&stage!=='detail'&&!inMassifCore?selectedId:null,range,!!(flightTween?.arrival||waitingForArrival||pendingCameraRequest!==null),currentAnchor,isWorldStage());
  // Stay on the complete local layer while browsing. Start finer downloads
  // only after arrival; once enabled keep them until leaving the region.
  const centeredOnAtlas=local&&currentAnchor&&currentAnchor.lat>=local.south&&currentAnchor.lat<=local.north
    &&(local.west<local.east?currentAnchor.lon>=local.west&&currentAnchor.lon<=local.east:currentAnchor.lon>=local.west||currentAnchor.lon<=local.east);
  const viewMetres=2*range*Math.tan(camera.frustum.fovy/2)/(Math.max(1,viewer.canvas.clientHeight)*Math.sqrt(Math.max(.2,Math.abs(Math.sin(camera.pitch)))));
  // Check both center AND 4 viewport quadrants so EOX Sentinel-2 stays active whenever the viewport extends beyond
  // a local survey patch (eliminating 80-310 km rectangular patch seams), while staying silent when offline!
  const halfSpanLat=(viewMetres*Math.max(1,viewer.canvas.clientHeight)*.38)/111195;
  const halfSpanLon=(viewMetres*Math.max(1,viewer.canvas.clientWidth)*.38)/Math.max(20000,111195*Math.cos(rad(currentAnchor?.lat||0)));
  const checkPts=currentAnchor?[
   currentAnchor,
   {lon:currentAnchor.lon-halfSpanLon,lat:clamp(currentAnchor.lat+halfSpanLat,-85,85)},
   {lon:currentAnchor.lon+halfSpanLon,lat:clamp(currentAnchor.lat+halfSpanLat,-85,85)},
   {lon:currentAnchor.lon-halfSpanLon,lat:clamp(currentAnchor.lat-halfSpanLat,-85,85)},
   {lon:currentAnchor.lon+halfSpanLon,lat:clamp(currentAnchor.lat-halfSpanLat,-85,85)},
  ]:[];
  let worstLocalMetres=currentAnchor?0:Infinity;
  for(const pt of checkPts){
   const insideLocal=local&&pt.lat>=local.south&&pt.lat<=local.north
    &&(local.west<local.east?pt.lon>=local.west&&pt.lon<=local.east:pt.lon>=local.west||pt.lon<=local.east);
   const sampleM=insideLocal?selectedAtlas.sampleSize(pt):Infinity;
   if(sampleM>worstLocalMetres)worstLocalMetres=sampleM;
  }
  // Fine local orthophotos (<= 9.5 m/px) render ABOVE streamedLayers; keep EOX active underneath them at close range
  // so oblique mountain/city horizons outside the 1.5 km detail patch never drop back to 14-64 m/px context patches.
  if(local&&range<22000)worstLocalMetres=Math.max(worstLocalMetres,14);
  const isOnline=typeof navigator==='undefined'||navigator.onLine!==false;
  const needsOnline=isOnline&&!inMassifCore&&(worstLocalMetres>viewMetres*.85||imageryLayer._mocklifeDetailed);
  const enhanced=needsOnline&&range<(imageryLayer.show?680000:570000)&&!paused;
  const weight=enhanced?clamp((620000-range)/300000,0,1):0;
  for(const layer of streamedLayers){
   if(enhanced&&!layer.show){layer.show=true;layer.alpha=.001;scene.requestRender();}
   if(!layer.show)continue;
   if(inMassifCore||!isOnline){layer.show=false;layer.alpha=0;layer._mocklifeDetailed=false;continue;}
   const level=weight>0&&currentAnchor?presentedRasterLevel(C,viewer,layer,currentAnchor):null;
   const remoteMetres=level>=8?156543.03393*Math.cos(rad(currentAnchor.lat))/(2**level):Infinity;
   const finer=Number.isFinite(remoteMetres)&&remoteMetres<worstLocalMetres*(layer._mocklifeDetailed?1.04:.86);
   layer._mocklifeDetailed=finer;
   const target=finer?weight:0;
   const previous=layer.alpha;
   const dt=Math.min(.075,Math.max(0,(now-(layer._mocklifeFadeTime??now))/1000));
   layer._mocklifeFadeTime=now;
   layer.alpha=previous+clamp(target-previous,-dt*3,dt*3);
   if(!enhanced&&layer.alpha<.001){layer.show=false;layer.alpha=0;layer._mocklifeDetailed=false;}
   if(Math.abs(layer.alpha-target)>.002)scene.requestRender();
  }
  const regional=local?selectedAtlas.id:'none';if(surface.dataset.regionalAtlas!==regional)surface.dataset.regionalAtlas=regional;
 }
 const massifBands=[];
 function registerMassifBand(layer,span){
  registerReturnRaster(layer,layer.imageryProvider.url);
  layer.alpha=0;massifBands.push({layer,span});
  scene.requestRender();return layer;
 }
 function featherSingleTileProvider(provider,maxDim=0){
  if(!provider?.requestImage)return provider;
  const orig=provider.requestImage.bind(provider);
  provider.requestImage=(x,y,level,request)=>{
   const res=orig(x,y,level,request);
   return res===undefined?undefined:Promise.resolve(res).then(img=>softenImageBorder(img,maxDim));
  };
  return provider;
 }
 async function addMassifImagery(){
  const coreMaxDim=isWorldStage()?1600:2048;
  const regionMaxDim=isWorldStage()?1536:2048;
  const bounds=C.Rectangle.fromDegrees(86.60,27.75,87.20,28.25);
  let regionLayer=null;
  const region=C.SingleTileImageryProvider.fromUrl(new URL('massif-preview/region.webp',assetBase).href,{
   rectangle:bounds,credit:new C.Credit('Contains modified Copernicus Sentinel data 2024')});
  const core=C.SingleTileImageryProvider.fromUrl(new URL('massif-preview/core-relief.webp',assetBase).href,{
   rectangle:C.Rectangle.fromDegrees(86.81,27.945,87.0,28.065),
   credit:new C.Credit('Everest: modified Copernicus Sentinel-2 2024-02-16 + Venus / CNES / ISA · CC BY-NC 4.0')});
  const local=core.then(provider=>{
   if(destroyed)return;
   featherSingleTileProvider(provider,coreMaxDim);
   everestImageryLayer=registerMassifBand(viewer.imageryLayers.addImageryProvider(provider),13300);
   everestImageryLayer.brightness=1.10;everestImageryLayer.gamma=1.16;
   stats.localImagery='ready';stats.imagery='EOX + Sentinel-2 + Venus';scene.requestRender();
  });
  const outer=region.then(provider=>{
   if(destroyed)return;
   featherSingleTileProvider(provider,regionMaxDim);
   const index=everestImageryLayer?viewer.imageryLayers.indexOf(everestImageryLayer):viewer.imageryLayers.length;
   regionLayer=registerMassifBand(viewer.imageryLayers.addImageryProvider(provider,index),55000);regionLayer.brightness=1.07;regionLayer.gamma=1.16;
   scene.requestRender();
  });
  const tasks=[local,outer];
  if(!isWorldStage()){
   const far=C.SingleTileImageryProvider.fromUrl(new URL('massif-preview/distant-color.webp',assetBase).href,{
    rectangle:C.Rectangle.fromDegrees(86.2599867,27.4593670,87.5500136,28.5506329),credit:new C.Credit('NASA EOSDIS GIBS / MODIS Terra, 2024-02-16')});
   tasks.push(far.then(provider=>{
    if(destroyed)return;
    featherSingleTileProvider(provider);
    const above=regionLayer||everestImageryLayer;
    registerMassifBand(viewer.imageryLayers.addImageryProvider(provider,above?viewer.imageryLayers.indexOf(above):viewer.imageryLayers.length),121000);
    scene.requestRender();
   }));
  }
  const [result]=await Promise.allSettled(tasks);
  if(!destroyed&&result.status==='rejected')stats.localImagery='unavailable';
 }
 function syncEverestImagery(range){
  for(const {layer,span} of massifBands){
   const nextAlpha=footprintOpacity(range,span);
   layer.alpha=nextAlpha;
   layer.show=nextAlpha>.002;
  }
  if(stats.localImagery!=='idle'||paused||!currentAnchor||range>95000||Math.abs(currentAnchor.lon-86.9)>3||Math.abs(currentAnchor.lat-28)>3)return;
  stats.localImagery='loading';
  addMassifImagery();
 }
 previewImagery=createPreviewImagery({Cesium:C,viewer,onState:state});
 credits.insertAdjacentHTML('beforeend',`<p>富士山顶历史航空影像：${GSI_PREVIEW_SOURCE.credit}。拍摄年月待核，仅覆盖山顶局部。<a href="${new URL(GSI_PREVIEW_SOURCE.provenance,import.meta.url).href}" target="_blank" rel="noopener">覆盖范围与来源记录</a>。地形高程沿用 Terrarium。</p>`);
 credits.insertAdjacentHTML('beforeend',`<p>巴黎比尔哈凯姆桥与蒙特卡洛球场预览的已核验局部窗口：${IGN_PREVIEW_SOURCE.credit}。<a href="${new URL('activity-preview/imagery-sources.json',assetBase).href}" target="_blank" rel="noopener">覆盖、核验日期与处理记录</a>。巴黎天鹅岛的测量屋面来自 IGN BD TOPO、LiDAR HD 和历史正射。楼层、立面材质和色调采用近似表现。<a href="${new URL('national-trails/cygnes/terrain-sources.json',assetBase).href}" target="_blank" rel="noopener">天鹅岛资料</a>。蒙特卡洛覆盖为地表正射。</p><p>三处历史影像已按原经纬窗口在本站拼接、编码并羽化。<a href="${new URL('activity-preview/ortho/sources.json',assetBase).href}" target="_blank" rel="noopener">IGN / GSI 本地窗口、采样、日期与许可</a>。</p>`);
 const previewCoverage=({nearby=false}={})=>{
  const stage=host.dataset.stage||options.initialStage||'world';
  if(!['world','place-preview'].includes(stage))return null;
  const eligible=imageryPoints.filter(p=>isGlobePointDiscovered(p,hasPassport)&&(stage==='world'||p.id===selectedId));
  for(const point of eligible){const coverage=nearby?previewImageryAround(point.id,currentAnchor||point):previewImageryFor(point.id,currentAnchor||point);if(coverage)return coverage;}
  return null;
 };
 function syncPreviewImagery(){
  const coverage=previewCoverage({nearby:true}),safeCoverage=previewCoverage(),range=currentTarget?C.Cartesian3.distance(camera.positionWC,currentTarget):Infinity;
  const active=!destroyed&&!paused&&!host.classList.contains('is-hidden')&&!!coverage;
  const intended = flightTween?.arrival || waitingForArrival;
  const stage = host.dataset.stage;
  const archivedPlace = (stage === 'world' || stage === 'place-preview') && imageryPoints.some(p => p.id === selectedId) ? selectedId : null;
  const placeId = coverage?.placeId || intended?.placeId || archivedPlace;
  const showArchive = !destroyed && !paused && !host.classList.contains('is-hidden') && !!placeId;
  const layer=previewImagery.update({placeId,range,active:showArchive,approaching:!!intended,focus:currentAnchor});
  const offlineNoLocal=(typeof navigator!=='undefined'&&navigator.onLine===false||stats.imageryErrors>=4&&!imageryLayer._mocklifeDetailed)
   &&surface.dataset.regionalAtlas==='none'&&!coverage&&!(selectedId==='everest'&&enableEverest);
  input.minimumZoomDistance=active&&safeCoverage?safeCoverage.minimumRange:(offlineNoLocal?85000:650);
  stats.previewImagery=layer?.source||'none';surface.dataset.previewImagery=stats.previewImagery;
 }
 // One material serves the continuous globe. Orbital air follows incidence at the ellipsoid
 // limb and one fixed world-space light; local mountain relief uses actual triangle normals.
 const shade=new C.Material({fabric:{type:'MockLifeTerrainRelief',uniforms:{orbitSignals:C.Material.DefaultImageId,orbitContent:0,strength:0,massifAir:0,orbitAir:0,lightDirection:new C.Cartesian3(-.4,.6,.7)},source:`${orbitalLightShader}
czm_material czm_getMaterial(czm_materialInput materialInput){czm_material m=czm_getDefaultMaterial(materialInput);m.diffuse=vec3(0.045,0.075,0.095);m.alpha=0.0;if(orbitAir>.001){
 vec3 e=-materialInput.positionToEyeEC;vec3 w=(czm_inverseView*vec4(e,1.0)).xyz;vec3 nw=normalize(w);orbitPhotometry(m,e,nw,orbitAir,orbitContent);return m;}if(strength<0.001)return m;vec3 p=-materialInput.positionToEyeEC;vec3 dx=dFdx(p);vec3 dy=dFdy(p);dx/=max(length(dx),0.00001);dy/=max(length(dy),0.00001);vec3 n=cross(dx,dy);n/=max(length(n),0.00001);if(dot(n,materialInput.positionToEyeEC)<0.0)n=-n;float sun=clamp(dot(n,lightDirection/max(length(lightDirection),0.00001)),0.0,1.0);float shade=0.20+0.80*sun;float shadow=(1.0-shade)*strength*(1.0-.84*massifAir);float air=massifAir*.78*(1.0-exp(-pow(length(p)/40500.,1.6)));m.alpha=shadow+air-shadow*air;if(m.alpha>0.0)m.diffuse=(m.diffuse*shadow*(1.0-air)+vec3(.59,.74,.86)*air)/m.alpha;return m;}`},translucent:true});
 globe.material=shade;
 events.push(loadOrbitalLight(scene,shade,assetBase,()=>openingTexturePresented));
 const lightWC=new C.Cartesian3(),lightEC=new C.Cartesian3(),sunLocal=new C.Cartesian3(-.70,-.45,.55);
 const visibleNodes=new Map(),regionNodes=new Map();
 let neighborhoodGroups=[],previousMarkerIds=[],disclosureGroups=[],disclosureGlobal=false,selectedNeighborIds=[];
 const expandedNeighborhoods=new Map();
 const routeNodes=new Map(),routeEntities=[];
 let routeModel=null,routeLoading=null,routeAbort=null,routeEpoch=0,routeFailed=false,routeRequested=false,routeSelectedPoi=null;
 Object.assign(stats,{routeStatus:'hidden',routeMarkers:0,routeLabels:0});surface.dataset.routeReference='hidden';surface.dataset.routeMarkers='0';surface.dataset.routeLabels='0';
 const routeStage=()=>selectedId==='everest'&&mode!=='overview'&&(host.dataset.stage||options.initialStage)==='detail'&&!host.classList.contains('is-hidden');
 const routeEligible=()=>routeRequested&&routeStage();
 function clearRoutePreview({preserveIntent=false}={}){
  routeEpoch++;routeAbort?.abort();routeAbort=null;routeLoading=null;
  for(const entity of routeEntities.splice(0))viewer.entities.remove(entity);
  for(const node of routeNodes.values()){node.dispose();node.button.remove();}routeNodes.clear();
  if(!preserveIntent){routeRequested=false;routeSelectedPoi=null;routeFailed=false;}
  markerLayout=null;Object.assign(stats,{routeStatus:'hidden',routeMarkers:0,routeLabels:0});surface.dataset.routeReference='hidden';surface.dataset.routeMarkers='0';surface.dataset.routeLabels='0';
  viewer.canvas.setAttribute('aria-label','可连续缩放与旋转的真实地球和山脉');
 }
 function routeNodeFor(poi){
  const point={id:poi.id,lat:poi.coordinates[1],lon:poi.coordinates[0],name:poi.label,kind:poi.kind};
  const button=document.createElement('button');button.type='button';button.className='continuous-world-point';button.dataset.routePoi=poi.id;button.setAttribute('aria-label',`${poi.label}，历史路线参照，查看${poi.kind==='summit'?'山峰':'营地'}位置`);
  button.title='归档地图位置；非当季路线或实测营地布局';
  const dot=document.createElement('span');dot.className='continuous-world-dot';dot.setAttribute('aria-hidden','true');const text=document.createElement('span');text.className='continuous-world-label';text.textContent=poi.label;button.append(dot,text);labels.append(button);
  const click=event=>{event.stopPropagation();if(!paused&&!flight)focusRouteCamp(poi.id).catch(()=>{});};button.addEventListener('click',click);
  return {point,button,text,dispose:()=>button.removeEventListener('click',click)};
 }
 async function ensureRoutePreview({retry=false}={}){
  if(destroyed||paused||!routeEligible())return false;
  if(routeEntities.length)return true;
  if(retry)routeFailed=false;
  if(routeFailed)return false;
  if(routeLoading)return routeLoading;
  const token=routeEpoch,abort=new AbortController();routeAbort=abort;stats.routeStatus='loading';
  const job=Promise.resolve().then(async()=>{
   try{
    if(!routeModel){const response=await fetch(new URL('routes/everest-south-col.geojson',assetBase),{signal:abort.signal});if(!response.ok)throw Error('历史路线参照暂未载入');const model=routePreviewFromGeoJSON(await response.json());if(model.destinationId!=='everest')throw Error('路线地点不符');if(token!==routeEpoch||destroyed||abort.signal.aborted)return false;routeModel=model;}
    if(token!==routeEpoch||destroyed||paused||!routeEligible())return false;
    // GroundPolyline uses the same streamed Globe surface. Intermediate samples
    // only subdivide archived segments, with no invented altitude or connector.
    routeEntities.push(viewer.entities.add({id:'everest-south-col-historical-reference',name:'南坳历史路线参照',polyline:{positions:C.Cartesian3.fromDegreesArray(routeModel.renderCoordinates.flat()),width:2,material:C.Color.fromCssColorString('#d5c19a').withAlpha(.62),clampToGround:true,classificationType:C.ClassificationType.TERRAIN,zIndex:1}}));
    for(const poi of routeModel.pois)routeNodes.set(poi.id,routeNodeFor(poi));
    markerLayout=null;Object.assign(stats,{routeStatus:'ready',routeSourcePoints:routeModel.sourcePointCount,routeRenderPoints:routeModel.renderCoordinates.length,routePoiCount:routeModel.pois.length});surface.dataset.routeReference=routeModel.reference;
    viewer.canvas.setAttribute('aria-label','珠峰南坳历史路线参照，非当季通行线；可连续观察路线与地形');scene.requestRender();return true;
   }catch(error){if(token===routeEpoch&&!destroyed&&error.name!=='AbortError'){routeFailed=true;stats.routeStatus='unavailable';state('degraded',error.message||'历史路线参照暂未载入');}return false;}
   finally{if(routeLoading===job){routeLoading=null;routeAbort=null;}}
  });routeLoading=job;return job;
 }
 function syncRoutePreview(){if(!routeStage()){if(routeRequested||routeEntities.length||routeLoading)clearRoutePreview();return;}if(routeRequested&&!paused&&!routeEntities.length&&!routeLoading&&!routeFailed)ensureRoutePreview().catch(()=>{});}
 async function focusRouteCamp(id){
  const poi=routeModel?.pois.find(p=>p.id===String(id)||String(p.osmNodeId)===String(id));if(!poi||destroyed||paused||!routeEligible())return false;
  routeSelectedPoi=poi.id;markerLayout=null;scene.requestRender();return flyToPoint({lon:poi.coordinates[0],lat:poi.coordinates[1]},{range:7000,pitch:-46,heading:90,minimumClearance:700,duration:2.2});
 }
 events.push(()=>{clearRoutePreview();routeModel=null;});
 let markerTap=null,browsingArea=null;const activePointers=new Set();
 // All pointer gestures reach Cesium. A stationary tap selects a projected
 // 44px target; keyboard focus/Enter still use the semantic HTML buttons.
 function markerAt(clientX,clientY){
  // DOM labels leave all gestures on the underlying canvas, including swipes
  // that start on text. Only a completed tap is routed to its semantic button.
  const beneath=document.elementFromPoint(clientX,clientY);
  if(beneath!==viewer.canvas)return null;
  const nodes=[...visibleNodes.values(),...regionNodes.values(),...routeNodes.values()].filter(n=>n.button.style.visibility==='visible');
  for(const n of nodes){
   if(n.text.style.display==='none'||getComputedStyle(n.text).visibility!=='visible')continue;
   const box=n.text.getBoundingClientRect();
   if(box.width&&box.height&&clientX>=box.left&&clientX<=box.right&&clientY>=box.top&&clientY<=box.bottom)return n;
  }
  const box=surface.getBoundingClientRect(),x=clientX-box.left,y=clientY-box.top;
  let nearest=null,best=Infinity;
  for(const n of nodes){
   const dx=Number(n.button.dataset.projectedX)-x,dy=Number(n.button.dataset.projectedY)-y;
   if(Math.abs(dx)<=22&&Math.abs(dy)<=22&&dx*dx+dy*dy<best){nearest=n;best=dx*dx+dy*dy;}
  }
  return nearest;
 }
 listen(viewer.canvas,'pointerdown',event=>{
  activePointers.add(event.pointerId);
  markerTap=activePointers.size===1&&event.button===0?{id:event.pointerId,x:event.clientX,y:event.clientY,node:markerAt(event.clientX,event.clientY)}:null;
 });
 listen(document,'pointermove',event=>{if(markerTap?.id===event.pointerId&&Math.hypot(event.clientX-markerTap.x,event.clientY-markerTap.y)>6)markerTap=null;},{capture:true});
 listen(document,'pointerup',event=>{
  const tap=markerTap;markerTap=null;activePointers.delete(event.pointerId);
  if(paused||destroyed||!tap?.node||tap.id!==event.pointerId||Math.hypot(event.clientX-tap.x,event.clientY-tap.y)>6)return;
  if(markerAt(event.clientX,event.clientY)===tap.node)tap.node.button.click();
 },{capture:true});
 listen(document,'pointercancel',event=>{markerTap=null;activePointers.delete(event.pointerId);},{capture:true});
 const names=p=>p.shortName||p.label||p.name||p.id;
 function nodeFor(point,region=false){
  const button=document.createElement('button');button.type='button';button.className='continuous-world-point'+(region?' region':'');button.dataset.worldPoint=point.id;button.dataset.kind=point.kind||'';
  button.setAttribute('aria-label',point.neighborhood?'探索'+names(point)+'地点':names(point)+(region?'，浏览地域':point.playable?'，可体验目的地':'，地点预览'));
  const dot=document.createElement('span');dot.className='continuous-world-dot';dot.setAttribute('aria-hidden','true');
  // A hollow range entrance is distinct from a filled, exact POI anchor.
  if(point.neighborhood){dot.style.background='transparent';dot.style.width=dot.style.height='12px';dot.style.left=dot.style.top='16px';dot.style.border='1px solid #d7e6ee';}
  const text=document.createElement('span');text.className='continuous-world-label';text.textContent=names(point);
  const secondary=document.createElement('span');secondary.style.fontSize='10px';secondary.style.lineHeight='1.3';secondary.style.display='none';text.append(secondary);button.append(dot,text);labels.append(button);
  const node={point,button,text,secondary};
  const click=event=>{
   event.stopPropagation();if(paused||destroyed)return;
   const current=node.point;
   if(region){
    browsingArea=current.id;
    const previous=visibleNodes.get(selectedId);previous?.button.classList.remove('selected');previous?.button.setAttribute('aria-pressed','false');
    markerLayout=null;
    mode='orbit';stats.mode=mode;surface.dataset.mode=mode;
    const aspect=viewer.canvas.clientWidth/Math.max(1,viewer.canvas.clientHeight),range=current.neighborhood?current.range*1.5*Math.max(1,(390/844)/aspect):3800000;
    if(current.neighborhood)expandedNeighborhoods.set(current.id,range);
    flyToPoint(current,{range,pitch:-82}).catch(()=>{});options.onRegion?.({region:current.id,name:current.name,ids:current.ids});
   }
   else if(!browsingArea&&current.id===selectedId&&selectedNeighborIds.length>1){if(typeof options.onPlaceList==='function')options.onPlaceList([...selectedNeighborIds]);}
   else if(current.id===selectedId&&!browsingArea&&!flight){options.onSelect?.(current.id);}
   else{controller.select(current.id);options.onSelect?.(current.id);}
  };
  button.addEventListener('click',click);node.dispose=()=>button.removeEventListener('click',click);return node;
 }
 function syncNodes(){
  for(const p of points){const eligible=isGlobePointDiscovered(p,hasPassport);let node=visibleNodes.get(p.id);if(!eligible){node?.dispose();node?.button.remove();visibleNodes.delete(p.id);continue;}if(!node){node=nodeFor(p);visibleNodes.set(p.id,node);}node.button.classList.toggle('selected',!browsingArea&&p.id===selectedId);node.button.setAttribute('aria-pressed',String(!browsingArea&&p.id===selectedId));}
  neighborhoodGroups=catalogNeighborhoods(points,{hasPassport,ids:filter?[...filter]:null});
  const regions=[...globeRegionsFor(points,{hasPassport,ids:filter?[...filter]:null}),...neighborhoodGroups];
  for(const [id,node] of regionNodes)if(!regions.some(r=>r.id===id)){node.dispose();node.button.remove();regionNodes.delete(id);}
  for(const p of regions){const node=regionNodes.get(p.id);if(node)node.point=p;else regionNodes.set(p.id,nodeFor(p,true));}
  previousMarkerIds=[];disclosureGroups=[];disclosureGlobal=false;selectedNeighborIds=[];
 }
 function getView({diagnostics=true}={}){
  const cart=camera.positionCartographic,range=currentTarget?C.Cartesian3.distance(camera.positionWC,currentTarget):cart.height;
  const screen=currentTarget?C.SceneTransforms.worldToWindowCoordinates(scene,currentTarget):null,w=viewer.canvas.clientWidth,h=viewer.canvas.clientHeight;
  const destinationAnchor=resolvedAnchors.get(selectedId),destinationPosition=destinationAnchor?C.Cartesian3.fromDegrees(destinationAnchor.lon,destinationAnchor.lat,destinationAnchor.height):null,destinationScreen=destinationPosition?C.SceneTransforms.worldToWindowCoordinates(scene,destinationPosition):null;
  const detailCheck=host.dataset.stage==='detail'&&performance.now()-detailSurface.at>=240;
  const inspect=diagnostics||detailCheck;
  const ground=diagnostics?globe.getHeight(cart):undefined,local=terrain.sampleLocal(deg(cart.longitude),deg(cart.latitude));
  const targetCart=inspect&&currentAnchor?C.Cartographic.fromDegrees(currentAnchor.lon,currentAnchor.lat):null,renderedTargetHeight=targetCart?globe.getHeight(targetCart):undefined;const activeTiles=inspect?(globe._surface?._tilesToRender||[]):[],covering=targetCart?activeTiles.filter(tile=>tile.rectangle&&C.Rectangle.contains(tile.rectangle,targetCart)):[];const targetLevel=covering.length?Math.max(...covering.map(tile=>tile.level)):null;
  // Only a tile submitted in this frame and holding the registered image layer
  // proves that the local summit texture is on the target, not simply loaded.
  if(host.dataset.stage==='detail'&&inspect)detailSurface={at:performance.now(),level:targetLevel,imagery:!!everestImageryLayer&&covering.some(tile=>tile.level===targetLevel&&tile.data?.imagery?.some(binding=>binding.readyImagery?.imageryLayer===everestImageryLayer))};
  const renderedTargetLevel=host.dataset.stage==='detail'?detailSurface.level:targetLevel;
  const same={viewer:viewer===identities.viewer,scene:viewer.scene===identities.scene,camera:viewer.camera===identities.camera,globe:scene.globe===identities.globe,canvas:viewer.canvas===identities.canvas};
  return {lat:deg(cart.latitude),lon:deg(cart.longitude),height:cart.height,range,distance:range/6371008.8,pitch:deg(camera.pitch),bearing:deg(camera.heading),mode,selectedId,season,paused,flight,presentationProgress:getPresentationProgress(),target:currentAnchor?{...currentAnchor}:null,targetScreen:screen?{x:screen.x,y:screen.y,errorPx:Math.hypot(screen.x-w/2,screen.y-h/2)}:null,destinationScreen:destinationScreen?{x:destinationScreen.x,y:destinationScreen.y,errorPx:Math.hypot(destinationScreen.x-w/2,destinationScreen.y-h/2)}:null,clearance:ground===undefined?null:cart.height-ground,localSourceClearance:local===undefined?null:cart.height-local,sceneMode:scene.mode===C.SceneMode.SCENE3D?'SCENE3D':'OTHER',referenceFrame:C.Matrix4.equals(camera.transform,C.Matrix4.IDENTITY)?'earth-fixed':'destination-enu',identityMatches:same,identityViolations,imageryErrors:stats.imageryErrors,renderedTargetHeight:renderedTargetHeight??null,renderedTargetLevel,targetHasEverestImagery:host.dataset.stage==='detail'&&detailSurface.imagery,localImagery:stats.localImagery,reliefStrength:shade.uniforms.strength,reliefApplied:!!(globe._surface?.tileProvider||globe._surface?._tileProvider)?.materialUniformMap,renderedTerrainLevels:activeTiles.length?[Math.min(...activeTiles.map(t=>t.level)),Math.max(...activeTiles.map(t=>t.level))]:null,sourceStats:{...terrain.stats}};
 }
 function getPresentationProgress(){const moving=flight||gestureZoom?.isMoving()===true;return {surfacePresented,openingTexturePresented,camera:{moving,pending:pendingCameraRequest!==null,regionalPoseRange:waitingForArrival?.regionalPoseRange??null,paused,posePresented:!moving&&frameCount>cameraSettledFrame,requestToken:flightTween?.requestToken??pendingCameraRequest??requestId},tileQueue:stats.queue,tilesLoaded:globe.tilesLoaded===true,frames:frameCount};}
 function summitLineIsClear(node,groundHeight){
  const eye=camera.positionCartographic,lon=deg(eye.longitude),lat=deg(eye.latitude),eyeHeight=eye.height;
  const old=node.summitLine;
  if(old&&Math.abs(lon-old.lon)<.00003&&Math.abs(lat-old.lat)<.00003&&Math.abs(eyeHeight-old.eyeHeight)<3&&old.groundHeight===groundHeight)return old.clear;
  const mx=6371008.8*Math.cos(rad(28))*rad(1),mz=6371008.8*rad(1);
  const dx=MASSIF_SUMMIT.lon-lon,dz=MASSIF_SUMMIT.lat-lat,distance=Math.hypot(dx*mx,dz*mz);
  const pieces=Math.min(260,Math.ceil(distance/90));let clear=true;
  for(let i=1;i<pieces;i++){
   const t=i/pieces,ground=terrain.sampleLocal(lon+dx*t,lat+dz*t);
   // The chord between the eye and the landmark is below the geodetic
   // interpolation by t(1-t)d²/2R. Allow a small residual for mesh quantisation.
   const rayHeight=eyeHeight+(groundHeight-eyeHeight)*t-t*(1-t)*distance*distance/(2*6371008.8);
   if(Number.isFinite(ground)&&ground>rayHeight+7){clear=false;break;}
  }
  node.summitLine={lon,lat,eyeHeight,groundHeight,clear};return clear;
 }
 const scratchLabelCarto=new C.Cartographic();
 let sharedOccluder=null;
 let safeViewportOffset=typeof options.viewportOffset==='function'?options.viewportOffset():{x:0,y:0};
 function getSafeViewportOffset(){
  if(typeof options.viewportOffset==='function'){
   try{const v=options.viewportOffset();if(v&&Number.isFinite(v.x)&&Number.isFinite(v.y))safeViewportOffset=v;}catch{}
  }
  return safeViewportOffset||{x:0,y:0};
 }
 function labelPositions(now=performance.now()){
  const w=surface.clientWidth,h=surface.clientHeight;if(!w||!h)return;
  const cameraMoving=flight||activePointers.size>0||gestureZoom?.isMoving?.()===true||now-lastMotion<180;
  // Throttle full marker scan during active pointer drag to eliminate CPU frame spikes
  if(cameraMoving&&markerLayout&&now-lastLabel<34)return;
  const range=currentTarget?C.Cartesian3.distance(camera.positionWC,currentTarget):camera.positionCartographic.height;
  const hasRoute=routeEligible()&&routeEntities.length>0,lod=hasRoute?routePoiLod(routeModel,{range,overview:true,selectedId:routeSelectedPoi}):null;
  const globalOnly=!hasRoute&&isWorldStage()&&isGlobalDisclosure(range,disclosureGlobal);
  const entries=globalOnly?[...[...regionNodes.values()].filter(n=>!n.point.neighborhood),...[...visibleNodes.values()].filter(n=>n.point.playable||n.point.has3DScene||n.point.id===selectedId)]:hasRoute?[...routeNodes.values()].filter(n=>lod.ids.includes(n.point.id)):filter?.size===0?[]:[...[...visibleNodes.values()].filter(n=>!filter||filter.has(n.point.id)),...(isWorldStage()?[...regionNodes.values()]:[])];
  sharedOccluder??=new C.EllipsoidalOccluder(C.Ellipsoid.WGS84,camera.positionWC);
  sharedOccluder.cameraPosition=camera.positionWC;
  const occluder=sharedOccluder,projected=[];
  let pickBudget=cameraMoving?0:6;
  let heightBudget=cameraMoving?0:12;
  for(const node of entries){
   const {point}=node;
   const isEverest=point.id==='everest';
   const resolved=resolvedAnchors.get(point.id);
   const lon=resolved?.lon??(isEverest?MASSIF_SUMMIT.lon:point.lon);
   const lat=resolved?.lat??(isEverest?MASSIF_SUMMIT.lat:point.lat);
   const localSample=terrain.sampleLocal(lon,lat)??resolved?.height??0;
   const baseline=isEverest?Math.max(localSample,MASSIF_SUMMIT.height):localSample;
   if(node.baseLon!==lon||node.baseLat!==lat||node.baseHeight!==baseline){
    node.basePosition=C.Cartesian3.fromDegrees(lon,lat,baseline);node.baseLon=lon;node.baseLat=lat;node.baseHeight=baseline;
   }
   if(!occluder.isPointVisible(node.basePosition))continue;
   const firstScreen=C.SceneTransforms.worldToWindowCoordinates(scene,node.basePosition),margin=range>300000?80:160;
   if(!firstScreen||firstScreen.x < -margin||firstScreen.x>w+margin||firstScreen.y < -margin||firstScreen.y>h+margin)continue;
   const needsHeightRefresh=node.cachedTerrainHeight===undefined||
    now-(node.heightCheckedAt||0)>=420||
    Math.abs(Math.log(Math.max(1,range)/Math.max(1,node.heightRange||range)))>.20;
   if(range<=380000&&(!cameraMoving||point.id===selectedId)&&(heightBudget>0||point.id===selectedId)&&needsHeightRefresh){
    if(point.id!==selectedId)heightBudget--;
    C.Cartographic.fromDegrees(lon,lat,0,scratchLabelCarto);
    const liveH=globe.getHeight(scratchLabelCarto);
    node.cachedTerrainHeight=liveH!==undefined?Math.max(liveH,baseline):baseline;
    node.heightCheckedAt=now;
    node.heightRange=range;
   }
   const height=Math.max(node.cachedTerrainHeight??baseline,baseline);
   const localSummit=isEverest&&host.dataset.stage==='detail'&&!hasRoute&&range<50000;
   if(localSummit&&!summitLineIsClear(node,baseline))continue;
   const liftM=isEverest?14:6;
   const position=localSummit?node.basePosition:C.Cartesian3.fromDegrees(lon,lat,height+liftM);
   if(!occluder.isPointVisible(position))continue;
   const screen=C.SceneTransforms.worldToWindowCoordinates(scene,position);if(!screen)continue;
   if(screen.x < -24 || screen.x > w+24 || screen.y < -24 || screen.y > h+24)continue;
   if(!localSummit&&(hasRoute||range<380000)){
    if(isEverest&&camera.positionCartographic.height>baseline+250){
     node.occluded=false;
     node.occludedCheckedAt=now;
    }else if(pickBudget>0&&(node.occludedCheckedAt===undefined||now-node.occludedCheckedAt>=220||lastMotion>node.occludedCheckedAt)){
     pickBudget--;
     const ray=camera.getPickRay(screen),hit=ray?globe.pick(ray,scene):null;
     const tol=Math.max(isEverest?85:50,range*.004);
     const selfApex=hit&&point.id===selectedId&&C.Cartesian3.distance(hit,position)<1600;
     node.occluded=Boolean(hit&&!selfApex&&C.Cartesian3.distance(camera.positionWC,hit)+tol<C.Cartesian3.distance(camera.positionWC,position));
     node.occludedCheckedAt=now;
    }
    if(node.occluded)continue;
   }
   projected.push({...point,label:names(point),x:screen.x,y:screen.y,selected:point.id===(hasRoute?lod.selectedId:browsingArea||selectedId),returnAnchor:!hasRoute&&Boolean(browsingArea)&&point.id===selectedId,visible:screen.x>-24&&screen.x<w+24&&screen.y>-24&&screen.y<h+24});
  }
  const expandedGroups=[...expandedNeighborhoods].filter(([,targetRange])=>range<=targetRange*1.4).map(([id])=>id);
  const disclosure=hasRoute||!isWorldStage()?{points:projected,groups:[],global:false}:explorationDisclosure(projected,{range,previousGroups:disclosureGroups,previousGlobal:disclosureGlobal,expandedGroups});
  if(disclosure.global!==disclosureGlobal||disclosure.groups.join('|')!==disclosureGroups.join('|'))markerLayout=null;
  disclosureGroups=disclosure.groups;disclosureGlobal=disclosure.global;
  // Read layout only on a short cadence, before any marker style writes.
  // Positions below still use this exact rendered frame on every frame.
  if(!markerLayout||now-lastLayout>=120){
   const hostRect=surface.getBoundingClientRect();let obstacles=[];try{obstacles=Array.from(options.labelObstacles?.()||[]).filter(Boolean).map(r=>({left:r.left-hostRect.left,top:r.top-hostRect.top,width:r.width??r.right-r.left,height:r.height??r.bottom-r.top}));}catch{}
   markerLayout=hasRoute?layoutGlobeMarkers(disclosure.points,{width:w,height:h,obstacles,maxMarkers:lod.maxMarkers,labelBudget:lod.labelBudget}):layoutExplorationMarkers(disclosure.points,{width:w,height:h,obstacles,previousIds:previousMarkerIds});lastLayout=now;
  }
  const coordinates=new Map(disclosure.points.filter(p=>p.visible).map(p=>[p.id,p])),shown=new Set();
  const selectedPoint=coordinates.get(selectedId);
  selectedNeighborIds=!hasRoute&&isWorldStage()&&selectedPoint?(markerLayout.neighborIds||[]).filter(id=>{const p=coordinates.get(id);return p&&Math.abs(p.x-selectedPoint.x)<44&&Math.abs(p.y-selectedPoint.y)<44;}):[];
  if(selectedNeighborIds.length<2)selectedNeighborIds=[];
  surface.dataset.nearbyCount=String(Math.max(0,selectedNeighborIds.length-1));
  for(const node of visibleNodes.values()){
   const count=node.point.id===selectedId?selectedNeighborIds.length-1:0,hint=count>0?`附近还有${count}处`:'';
   if(node.secondary.textContent!==hint){node.secondary.textContent=hint;node.secondary.style.display=hint?'block':'none';node.button.setAttribute('aria-label',hint?`${names(node.point)} · ${hint}，查看附近地点`:names(node.point)+(node.point.playable?'，可体验目的地':'，地点预览'));}
  }
  const layout={...markerLayout,markers:markerLayout.markers.filter(p=>coordinates.has(p.id))};
  for(const marker of layout.markers){const node=hasRoute?routeNodes.get(marker.id):marker.type==='region'?regionNodes.get(marker.id):visibleNodes.get(marker.id),point=coordinates.get(marker.id);if(!node)continue;shown.add(marker.id);if(node.button.style.visibility!=='visible')node.button.style.visibility='visible';node.button.style.transform=`translate(${point.x-22}px,${point.y-22}px)`;node.button.dataset.projectedX=String(point.x);node.button.dataset.projectedY=String(point.y);if(node.button.dataset.labelSide!==marker.labelSide)node.button.dataset.labelSide=marker.labelSide;if(hasRoute){node.button.classList.toggle('selected',marker.selected);node.button.setAttribute('aria-pressed',String(marker.selected));}const display=marker.showLabel?'block':'none';if(node.text.style.display!==display)node.text.style.display=display;}
  for(const node of [...visibleNodes.values(),...regionNodes.values(),...routeNodes.values()])if(!shown.has(node.point.id)&&node.button.style.visibility!=='hidden')node.button.style.visibility='hidden';
  layout.counts={...layout.counts,markers:layout.markers.length,selectedVisible:shown.has(hasRoute?lod.selectedId:browsingArea||selectedId),textLabels:layout.markers.filter(p=>p.showLabel).length};
  previousMarkerIds=[...shown];
  Object.assign(stats,{markers:layout.counts.markers,selectedVisible:layout.counts.selectedVisible,regions:layout.markers.filter(p=>p.type==='region').length,textLabels:layout.counts.textLabels,suppressedMarkers:Math.max(0,disclosure.points.length-shown.size),neighborhoods:layout.markers.filter(p=>p.neighborhood).length,disclosure:disclosure.global?'continents':disclosure.groups.length?'neighborhoods':'places'});surface.dataset.markerCount=String(stats.markers);surface.dataset.selectedVisible=String(stats.selectedVisible);surface.dataset.suppressedMarkers=String(stats.suppressedMarkers);surface.dataset.neighborhoodCount=String(stats.neighborhoods);surface.dataset.disclosure=stats.disclosure;
  stats.routeMarkers=hasRoute?layout.counts.markers:0;stats.routeLabels=hasRoute?layout.counts.textLabels:0;surface.dataset.routeMarkers=String(stats.routeMarkers);surface.dataset.routeLabels=String(stats.routeLabels);
 }
 function pickRenderedCenter(){
  const pixel=new C.Cartesian2(viewer.canvas.clientWidth/2,viewer.canvas.clientHeight/2);
  const ray=camera.getPickRay(pixel);
  const hit=ray?globe.pick(ray,scene):null;
  surfacePresented=!!hit;lastSurfaceCheck=frameCount;
  // Keep the opening frame until an actual image is being drawn at screen
  // center. A terrain ray intersection alone can still be a single grey face.
  if(hit&&!openingTexturePresented&&!options.trailReturn){
   const anchor=C.Ellipsoid.WGS84.cartesianToCartographic(hit);
   openingTexturePresented=(globe._surface?._tilesToRender||[]).some(tile=>
    tile.rectangle&&C.Rectangle.contains(tile.rectangle,anchor)&&
    tile.data?.imagery?.some(binding=>binding.readyImagery));
  }
  return {pixel,hit};
 }
 // Tile bindings can become ready before Cesium submits the corresponding
 // texture. Keep the trail's orbital frame through that compositor boundary.
 function recordTrailReturnFrame(){
  if(!options.trailReturn||openingTexturePresented||paused)return;
  const provider=globe._surface?._tileProvider;
  const count=provider?._usedDrawCommands||0;
  let textured=count>0;
  for(let i=0;i<count&&textured;i++){
   const textures=provider._drawCommands[i]?.uniformMap?.properties?.dayTextures;
   textured=!!textures?.length;
  }
  texturedOpeningFrames=textured?texturedOpeningFrames+1:0;
  if(texturedOpeningFrames===1)scene.requestRender();
  if(texturedOpeningFrames===2){openingTexturePresented=true;notify();}
 }
 function notify(){if(destroyed||paused)return;if(frameCount>0&&lastSurfaceCheck!==frameCount)pickRenderedCenter();const view=getView({diagnostics:false});options.onView?.({mode,view,counts:{markers:stats.markers,selectedVisible:stats.selectedVisible,regions:stats.regions||0,textLabels:stats.textLabels||0},detail:view.range<120000?'terrain':'globe'});}
 let lastCenterPickAt=-Infinity;
 function refreshWorldFocus({forcePick=false}={}){
  if(destroyed||paused||flight||!isWorldStage())return;
  // At orbital distances the ellipsoid suffices for the reference focus. During continuous
  // pointer drag, throttle expensive triangle-mesh raycasts to ~11Hz while keeping exact picks on settle/resume.
  const now=performance.now();
  const activelyDragging=activePointers.size>0||gestureZoom?.isMoving?.()===true;
  const distant=camera.positionCartographic.height>450000;
  const skipHeavyPick=!forcePick&&activelyDragging&&now-lastCenterPickAt<90;
  const {pixel,hit}=(distant||skipHeavyPick)?{pixel:new C.Cartesian2(viewer.canvas.clientWidth/2,viewer.canvas.clientHeight/2),hit:null}:(lastCenterPickAt=now,pickRenderedCenter());
  const position=hit||camera.pickEllipsoid(pixel,C.Ellipsoid.WGS84);if(!position)return;const cart=C.Ellipsoid.WGS84.cartesianToCartographic(position);currentAnchor={lon:deg(cart.longitude),lat:deg(cart.latitude),height:cart.height};currentTarget=position;currentFrame=C.Transforms.eastNorthUpToFixedFrame(position);}
 function usingMassifOrbit(){return massifHero&&host.dataset.stage==='detail'&&selectedId==='everest'&&!paused&&!flight&&!routeRequested;}
 function setReference(){camera.lookAtTransform(isWorldStage()?C.Matrix4.IDENTITY:currentFrame);input.enableInputs=!paused&&!flight&&!usingMassifOrbit();scene.requestRender();}
 function pose(anchor,range,pitch,heading=0){const frame=C.Transforms.eastNorthUpToFixedFrame(anchor),p=rad(pitch),h=rad(heading);const offset=new C.Cartesian3(-range*Math.cos(p)*Math.sin(h),-range*Math.cos(p)*Math.cos(h),-range*Math.sin(p));const destination=C.Matrix4.multiplyByPoint(frame,offset,new C.Cartesian3());const direction=C.Cartesian3.normalize(C.Cartesian3.subtract(anchor,destination,new C.Cartesian3()),new C.Cartesian3());const east=C.Matrix4.multiplyByPointAsVector(frame,new C.Cartesian3(Math.cos(h),-Math.sin(h),0),new C.Cartesian3());const up=C.Cartesian3.normalize(C.Cartesian3.cross(east,direction,new C.Cartesian3()),new C.Cartesian3());return {destination,orientation:{direction,up}};}
 async function resolveAnchor(point,{surfaceFocus='terrain'}={}){
  const lon=point.id==='everest'?MASSIF_SUMMIT.lon:point.lon,lat=point.id==='everest'?MASSIF_SUMMIT.lat:point.lat;
  const local=terrain.sampleLocal(lon,lat);let height=local;
  if(height===undefined){height=await terrain.navigationHeight(lon,lat,2)??await terrain.sampleHeight(lon,lat,{level:12});if(!Number.isFinite(height))throw Error('该极区暂未接入可用高程');}
  // A sea/coast catalog focus is observed at sea level, not at an ocean DEM's
  // negative bathymetry. This changes only the camera focus, never the geometry.
  if(surfaceFocus==='sea-or-land')height=Math.max(0,height);
  const anchor={lon,lat,height};if(point.id)resolvedAnchors.set(point.id,anchor);return anchor;
 }
 function currentOrbit(){const inverse=C.Matrix4.inverseTransformation(currentFrame,new C.Matrix4()),offset=C.Matrix4.multiplyByPoint(inverse,camera.positionWC,new C.Cartesian3()),range=C.Cartesian3.magnitude(offset),up=C.Matrix4.multiplyByPointAsVector(inverse,camera.upWC,new C.Cartesian3());const heading=Math.hypot(offset.x,offset.y)/Math.max(1,range)<.00001?deg(Math.atan2(up.x,up.y)):deg(Math.atan2(-offset.x,-offset.y));return {range,pitch:-deg(Math.asin(clamp(offset.z/Math.max(1,range),-1,1))),heading};}
 // Use the best rendered source at this focus. Until a local texture is bound,
 // preserve a country-scale view of the on-site pyramid including the coast.
 function supportedArrival(arrival, anchor, cameraFrame) {
  const viewport={width:viewer.canvas.clientWidth,height:viewer.canvas.clientHeight};
  if (previewImagery.presented(arrival.placeId,anchor,arrival.context)) return {range:cameraFrame.range,regional:true};
  if (previewImagery.presented(arrival.placeId,anchor,true)) return {range:arrival.regionalRange,regional:true};
  const local=selectedAtlas.presented(arrival.placeId,anchor);
  if (local) return {range:cameraForRaster(cameraFrame,local,viewport).range,regional:true};
  const level=presentedRasterLevel(C,viewer,baseLayer,anchor) ?? 0;
  const metresPerPixel=40075016.7/(2048*2**level);
  const range=cameraForRaster(cameraFrame,{metresPerPixel},viewport).range;
  // A ready child on one tile does not prove the whole viewport has that level:
  // a cold handoff can still show coarse ancestors around it. Keep the globe
  // wide enough to recognize the continent until a registered local image is drawn.
  return {range:clamp(range,9600000,13800000),regional:false};
 }
 function startTween(anchor,{range,pitch,heading=0,duration=3,fov=deg(camera.frustum.fov),arrival=null}={}){
  refreshWorldFocus();
  flightTween?.previewAbortCleanup?.();
  const from={...currentAnchor},orbit=currentOrbit(),startSurface=C.Cartographic.fromDegrees(from.lon,from.lat),endSurface=C.Cartographic.fromDegrees(anchor.lon,anchor.lat);
  let geodesic;try{geodesic=new C.EllipsoidGeodesic(startSurface,endSurface);}catch{}
  const separation=geodesic?.surfaceDistance||0,deltaHeading=((heading-orbit.heading+540)%360)-180;
  camera.cancelFlight();flight=true;input.enableInputs=false;
  waitingForArrival=null;
  flightTween={arrival:arrival ? {...arrival} : null,fromFov:deg(camera.frustum.fov),fov,start:performance.now(),duration:Math.max(.25,duration)*1000,from,to:anchor,orbit,range,pitch,deltaHeading,geodesic,arc:separation>200000?Math.min(9000000,separation*.65):0};
  scene.requestRender();
 }
 function advanceTween(){
  if (paused) return;
  if (!flightTween && waitingForArrival) {
   const waiting = waitingForArrival;
   if (waiting.token !== requestId || waiting.placeId !== selectedId || (!isWorldStage() && host.dataset.stage !== 'place-preview')) waitingForArrival = null;
   else if (supportedArrival(waiting,waiting.anchor,waiting.camera).range < waiting.heldRange*.98) {
    startTween(waiting.anchor,{...waiting.camera,arrival:waiting.policy});
    flightTween.requestToken = waiting.token;
    state('loading','正在走近所选地点');
   }
  }
  if(!flightTween)return;
  const tween=flightTween,u=clamp((performance.now()-tween.start)/tween.duration,0,1),t=u*u*(3-2*u),position=tween.geodesic?.surfaceDistance>1?tween.geodesic.interpolateUsingFraction(t):null;
  const rawLon=position?deg(position.longitude):tween.from.lon+(tween.to.lon-tween.from.lon)*t;
  const anchor=u>=1?{...tween.to}:{lon:((rawLon+180)%360+360)%360-180,lat:position?deg(position.latitude):tween.from.lat+(tween.to.lat-tween.from.lat)*t,height:tween.from.height+(tween.to.height-tween.from.height)*t};
  let range=Math.exp(Math.log(Math.max(1,tween.orbit.range))+(Math.log(tween.range)-Math.log(Math.max(1,tween.orbit.range)))*t)+tween.arc*Math.sin(Math.PI*t)**2;
  // A transcontinental approach should still be airborne while hundreds of
  // kilometres from the destination. Preserve both endpoints and smooth speed.
  if(tween.geodesic?.surfaceDistance>400000){
   const d=tween.geodesic.surfaceDistance;
   range=Math.max(range,Math.min(12000000,2.6*d*t*(1-t)));
  }
  const arrival = tween.arrival;
  if (arrival) {
   const now=performance.now(), supported=supportedArrival(arrival,tween.to,tween);
   // The single local textures keep their native registration as the terrain
   // subdivides. A transient LOD swap must not fling the camera back out.
   arrival.bestRange=Math.min(arrival.bestRange ?? Infinity,supported.range);
   const previous=arrival.floor ?? arrival.bestRange;
   const elapsed=Math.max(0,now-(arrival.last ?? now));
   arrival.floor=Math.max(arrival.bestRange,previous*Math.exp(-elapsed/390));
   arrival.last=now;
   const startFloor=Math.min(tween.orbit.range,arrival.floor);
   const floor=Math.exp((1-t)*Math.log(startFloor)+t*Math.log(arrival.floor));
   range=Math.max(range,floor);
   if (u>=1 && range>tween.range*1.01) {
    const policy={placeId:arrival.placeId,regionalRange:arrival.regionalRange,context:arrival.context};
    waitingForArrival={...policy,policy,token:tween.requestToken,anchor:tween.to,heldRange:range,
     regionalPoseRange:supported.regional ? range : null,
     camera:{range:tween.range,pitch:tween.pitch,heading:tween.orbit.heading+tween.deltaHeading,fov:tween.fov,
      duration:clamp(Math.log(range/tween.range)*.42,1.65,3.5)}};
   }
  }
  currentAnchor=anchor;currentTarget=C.Cartesian3.fromDegrees(anchor.lon,anchor.lat,anchor.height);currentFrame=C.Transforms.eastNorthUpToFixedFrame(currentTarget);
  camera.frustum.fov=rad(tween.fromFov+(tween.fov-tween.fromFov)*t);
  camera.lookAt(currentTarget,new C.HeadingPitchRange(rad(tween.orbit.heading+tween.deltaHeading*t),rad(tween.orbit.pitch+(tween.pitch-tween.orbit.pitch)*t),range));
  if(u>=1){flightTween.previewAbortCleanup?.();flightTween=null;flight=false;cameraSettledFrame=frameCount;setReference();if(waitingForArrival)state('degraded','近景影像尚未就绪，可继续浏览');else state('ready');notify();}else scene.requestRender();
 }
 function stopCameraFlight(){
  waitingForArrival=null;
  flightTween?.previewAbortCleanup?.();flightTween=null;camera.cancelFlight();
  if(flight){flight=false;cameraSettledFrame=frameCount;setReference();}
 }
 async function safeCameraRange(anchor,range,pitch,heading,minimumClearance,token){
  const target=C.Cartesian3.fromDegrees(anchor.lon,anchor.lat,anchor.height);
  for(let attempt=0;attempt<4;attempt++){
   if(destroyed||paused||token!==requestId)return null;
   const next=pose(target,range,pitch,heading),cart=C.Ellipsoid.WGS84.cartesianToCartographic(next.destination),lon=deg(cart.longitude),lat=deg(cart.latitude);
   const ground=terrain.sampleLocal(lon,lat)??(cart.height>15000?0:await terrain.navigationHeight(lon,lat,minimumClearance<700?12:8)??await terrain.sampleHeight(lon,lat,{level:12}));
   if(destroyed||paused||token!==requestId)return null;
   if(!Number.isFinite(ground))throw Error('近处地形仍在载入，镜头保持在当前安全位置');
   const clearance=cart.height-ground;if(clearance>=minimumClearance)return range;
   range+=(minimumClearance-clearance)/Math.max(.16,Math.sin(rad(-pitch)));
  }
  throw Error('这个角度已经接近地表，请先调整观察方向');
 }
 async function flyToPoint(point,{range=2200000,pitch=-78,heading=0,duration,minimumClearance=0,surfaceFocus='terrain',focusHeightOffset=0,geographicAim=null,fov=60,arrival=null}={}){
  massifAdoption=null;massifHero=point.id==='everest'&&Boolean(geographicAim);massifControls?.reset();
  gestureZoom?.clear('navigation');zoomIntent=null;stopCameraFlight();refreshWorldFocus();
  const token=++requestId;pendingCameraRequest=token;state('loading','正在抵达这片真实地表');
  let anchor;try{const groundAnchor=await resolveAnchor(point,{surfaceFocus});anchor=destinationFocusFor(groundAnchor,{focusHeightOffset,geographicAim});
   if(isWorldStage()&&range>1200){
    const off=getSafeViewportOffset(),cw=Math.max(1,viewer.canvas.clientWidth),ch=Math.max(1,viewer.canvas.clientHeight);
    if(off&&(off.x||off.y)){
     const focal=Math.max(cw,ch)*.5/Math.tan(rad(fov)/2);
     const mPerPx=range/Math.max(120,focal);
     // On shallow horizon hero views (|pitch| < 26°, e.g. Everest massifHero), tilting pitch slightly
     // downward raises the summit into the upper visible sky above the mobile sheet without plunging
     // the camera eye into foreground ridges.
     let remainingOffY=off.y;
     if(Math.abs(pitch)<26&&off.y<0){
      const pitchDeltaDeg=Math.max(-11.5,C.Math.toDegrees(Math.atan2(off.y*.68,focal)));
      pitch=clamp(pitch+pitchDeltaDeg,-85,-4);
      remainingOffY=off.y*.32;
     }
     const shiftRightM=-off.x*mPerPx,shiftUpM=remainingOffY*mPerPx;
     const hRad=rad(heading),alpha=Math.abs(rad(pitch));
     const sinA=Math.sin(alpha),cosA=Math.cos(alpha),sinH=Math.sin(hRad),cosH=Math.cos(hRad);
     const dEastM=shiftRightM*cosH+shiftUpM*sinA*sinH;
     const dNorthM=-shiftRightM*sinH+shiftUpM*sinA*cosH;
     const dUpM=Math.max(-1150,shiftUpM*cosA);
     const cosLat=Math.max(.26,Math.cos(rad(anchor.lat)));
     anchor={
      ...anchor,
      lon:((anchor.lon+(dEastM/(111320*cosLat))+540)%360)-180,
      lat:clamp(anchor.lat+(dNorthM/111195),-85,85),
      height:Math.max(-200,(anchor.height||0)+dUpM),
     };
    }
   }
   if(minimumClearance>0)range=await safeCameraRange(anchor,range,pitch,heading,minimumClearance,token);
  }catch(error){if(pendingCameraRequest===token)pendingCameraRequest=null;if(token===requestId)state('degraded',error.message);return false;}
  if(pendingCameraRequest===token)pendingCameraRequest=null;
  if(destroyed||paused||token!==requestId||range===null)return false;
  const travel=duration??explorationFlightSeconds({fromRange:currentOrbit().range,toRange:range,surfaceDistance:geographicDistance(currentAnchor,anchor)});
  startTween(anchor,{range,pitch,heading,fov,duration:travel,arrival});
  flightTween.requestToken=token;
  return true;
 }
 function interrupt({preserveZoom=false,preserveGesture=false}={}){const moving=flight||pendingCameraRequest!==null||!!waitingForArrival;if(!preserveGesture)gestureZoom?.clear('manual-takeover');if(!preserveZoom)zoomIntent=null;requestId++;pendingCameraRequest=null;pausedCameraRequest=null;stopCameraFlight();if(moving&&readyDone)state('ready');if(moving||!preserveGesture)refreshWorldFocus();if(moving)notify();scene.requestRender();}
 async function easeZoom(factor){
  if(destroyed||paused)return false;
  const now=performance.now(),direction=Math.sign(factor-1),previous=zoomIntent&&zoomIntent.direction===direction&&now-zoomIntent.time<300?zoomIntent.range:null;
  interrupt({preserveZoom:true});const token=++requestId,orbit=currentOrbit(),coverage=previewCoverage(),minimumClearance=coverage?.minimumClearance||700;pendingCameraRequest=token;let range=clamp((previous??orbit.range)*factor,coverage?.minimumRange||1500,50000000);
  zoomIntent={range,direction,time:now};
  if(factor<1){
   try{range=await safeCameraRange(currentAnchor,range,orbit.pitch,orbit.heading,minimumClearance,token);}
   catch(error){if(pendingCameraRequest===token)pendingCameraRequest=null;if(token===requestId){zoomIntent=null;state('degraded',error.message);}return false;}
  }
  if(pendingCameraRequest===token)pendingCameraRequest=null;
  if(destroyed||paused||token!==requestId||range===null)return false;zoomIntent.range=range;startTween({...currentAnchor},{range,pitch:orbit.pitch,heading:orbit.heading,duration:.36,fov:deg(camera.frustum.fov)});flightTween.requestToken=token;return true;
 }
 massifControls=mountMassifOrbit(viewer.canvas,{active:usingMassifOrbit,draw(pose){
  if(!usingMassifOrbit())return;
  camera.frustum.fov=rad(pose.fov);
  camera.setView({destination:C.Cartesian3.fromDegrees(pose.lon,pose.lat,pose.height),
   orientation:{heading:rad(pose.bearing),pitch:rad(pose.pitch),roll:0}});
  surface.dataset.massifBearing=pose.orbitBearing.toFixed(2);surface.dataset.massifFacing=pose.bearing.toFixed(2);surface.dataset.massifEyeHeight=pose.height.toFixed(1);surface.dataset.massifFov=pose.fov.toFixed(2);
  lastLabel=0;markerLayout=null;scene.requestRender();
 }});
 gestureZoom=createContinuousZoom({Cesium:C,scene,canvas:viewer.canvas,now:()=>performance.now(),enabled:()=>!destroyed&&!paused&&!usingMassifOrbit(),onInput:()=>interrupt({preserveGesture:true}),fallbackAnchor:()=>currentTarget,minimumClearance:()=>input.minimumZoomDistance,groundHeight:cart=>{const heights=[globe.getHeight(cart),terrain.sampleLocal(deg(cart.longitude),deg(cart.latitude)),terrain.sampleCachedHeight(deg(cart.longitude),deg(cart.latitude)),terrain.cachedNavigationHeight(deg(cart.longitude),deg(cart.latitude))].filter(Number.isFinite);return heights.length?Math.max(...heights):undefined;}});
 listen(viewer.canvas,'pointerdown',interrupt,{capture:true,passive:true});if(!window.PointerEvent)listen(viewer.canvas,'touchstart',interrupt,{capture:true,passive:true});
 listen(labels,'wheel',event=>{event.preventDefault();viewer.canvas.dispatchEvent(new WheelEvent('wheel',{deltaX:event.deltaX,deltaY:event.deltaY,deltaZ:event.deltaZ,deltaMode:event.deltaMode,clientX:event.clientX,clientY:event.clientY,ctrlKey:event.ctrlKey,shiftKey:event.shiftKey,altKey:event.altKey,metaKey:event.metaKey,bubbles:true,cancelable:true}));},{passive:false});
 const controller={ready,stats,viewer,
  getFoundationCoverage(required){return foundation.coverage(required);},
  isInteracting(){return activePointers.size>0||gestureZoom?.isMoving()===true;},
  captureReturnCanvas(){
   if(!openingTexturePresented||destroyed)return null;
   scene.requestRender();viewer.render();
   return {canvas:viewer.canvas,quality:{terrain:foundation.coverage(32768).width,surface:captureReturnSurface(C,scene),focus:currentAnchor&&{...currentAnchor}}};
  },
  restoredPixels(quality){
   if(!openingTexturePresented)return false;
   // Before the DEM arrives the same oblique view intersects the ellipsoid
   // beyond the old target. Use the saved ground focus for scale and blending.
   const focus=quality.focus;
   if(focus&&[focus.lon,focus.lat,focus.height].every(Number.isFinite)&&
    (!currentAnchor||Math.abs(currentAnchor.lon-focus.lon)>1e-8||Math.abs(currentAnchor.lat-focus.lat)>1e-8||Math.abs(currentAnchor.height-focus.height)>.01)){
    currentAnchor={...focus};
    currentTarget=C.Cartesian3.fromDegrees(focus.lon,focus.lat,focus.height);
    currentFrame=C.Transforms.eastNorthUpToFixedFrame(currentTarget);
    scene.requestRender();return false;
   }
   if(quality.surface&&!restoredReturnSurface(C,scene,quality.surface))return false;
   // Bookmarks captured before per-sample surface evidence was added.
   if(quality.local&&selectedAtlas.presented(selectedId,currentAnchor)?.path!==quality.local)return false;
   return !quality.terrain||foundation.coverage(quality.terrain).ready;
  },
  stopWorldMotion(){interrupt();},
  exportOrbitalPose(){
   const cart=camera.positionCartographic;
   const world=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromRadians(cart.longitude,cart.latitude));
   const local=C.Matrix4.inverseTransformation(world,new C.Matrix4());
   const components=v=>{const p=C.Matrix4.multiplyByPointAsVector(local,v,new C.Cartesian3());return [p.x,p.y,p.z];};
   return {lon:deg(cart.longitude),lat:deg(cart.latitude),range:cart.height,fov:deg(camera.frustum.fov),mode,selectedId,
    axes:{right:components(camera.rightWC),top:components(camera.upWC),back:components(C.Cartesian3.negate(camera.directionWC,new C.Cartesian3()))}};
  },
  adoptOrbitalPose(pose,{preserveTexture=false}={}){
   if(destroyed||!Number.isFinite(pose?.range))return false;
   interrupt();selectedId=pose.selectedId||selectedId;mode=pose.mode||'orbit';massifHero=false;
   currentAnchor={lon:pose.lon,lat:pose.lat,height:0};currentTarget=C.Cartesian3.fromDegrees(pose.lon,pose.lat,0);
   currentFrame=C.Transforms.eastNorthUpToFixedFrame(currentTarget);camera.frustum.fov=rad(pose.fov??60);
   if(pose.axes){
    const vector=a=>C.Matrix4.multiplyByPointAsVector(currentFrame,new C.Cartesian3(...a),new C.Cartesian3());
    camera.lookAtTransform(C.Matrix4.IDENTITY);
    camera.setView({destination:C.Cartesian3.fromDegrees(pose.lon,pose.lat,pose.range),
     orientation:{direction:C.Cartesian3.negate(vector(pose.axes.back),new C.Cartesian3()),up:vector(pose.axes.top)}});
    refreshWorldFocus();
   }else{camera.lookAt(currentTarget,new C.HeadingPitchRange(0,rad(-90),pose.range));setReference();}
   for(const [id,node] of visibleNodes){node.button.classList.toggle('selected',id===selectedId);node.button.setAttribute('aria-pressed',String(id===selectedId));}
   stats.mode=mode;surface.dataset.mode=mode;if(!preserveTexture)openingTexturePresented=false;lastSurfaceCheck=-1;markerLayout=null;scene.requestRender();return true;
  },
  presentMassifLook(owner,pose){
   if(destroyed||!usingMassifOrbit()||!massifControls)return false;
   if(massifAdoption?.owner===owner&&massifAdoption.revision===pose.revision){
    if(frameCount<=massifAdoption.frame)return false;
    massifAdoption=null;return true;
   }
   massifAdoption={owner,revision:pose.revision,frame:frameCount};massifControls.adopt(pose);return false;
  },
  select(id,{detail=false}={}){
   const point=points.find(p=>p.id===id&&isGlobePointDiscovered(p,hasPassport));if(!point||destroyed||paused)return Promise.resolve(false);
   clearRoutePreview();
   if(browsingArea||selectedId!==id){
    browsingArea=null;previewImagery.suspend();
    const previous=visibleNodes.get(selectedId),next=visibleNodes.get(id);
    previous?.button.classList.remove('selected');previous?.button.setAttribute('aria-pressed','false');
    next?.button.classList.add('selected');next?.button.setAttribute('aria-pressed','true');
   }
   selectedId=id;mode='orbit';stats.mode=mode;surface.dataset.mode=mode;surface.dataset.destinationKind=point.kind||'wilderness';markerLayout=null;
   parisRoofs.select(id);
   const survey=TRAIL_WORLD[id];
   if(survey){
    const camera={...survey.camera,minimumClearance:450,surfaceFocus:'sea-or-land',
     arrival:{placeId:id,regionalRange:survey.camera.range,context:false}};
    selectedAtlas.update(id,Infinity,true);
    return flyToPoint(point,camera);
   }
   const selection=detail||id==='everest'?{point,camera:destinationViewFor(point,{aspect:viewer.canvas.clientWidth/Math.max(1,viewer.canvas.clientHeight)})}:worldSelectionFor(point,{bearing:currentOrbit().heading,width:viewer.canvas.clientWidth,height:viewer.canvas.clientHeight});
   if (!detail && id !== 'everest' && !selection.camera.arrival) {
    selection.camera.arrival={placeId:id,regionalRange:selection.camera.range,context:true};
   }
   return flyToPoint(selection.point,selection.camera);
  },
  flyTo(coord,range=9500000){if(!coord||destroyed||paused)return Promise.resolve(false);clearRoutePreview();mode='orbit';stats.mode=mode;surface.dataset.mode=mode;return flyToPoint({lon:coord.lon,lat:coord.lat},{range,pitch:-86,duration:1.4});},
  zoomIn(){return easeZoom(.79);},
  zoomOut(){return easeZoom(1.28);},
  setMode(value){clearRoutePreview();mode=value==='overview'?'overview':'orbit';stats.mode=mode;surface.dataset.mode=mode;if(mode==='overview'){const point=points.find(p=>p.id===selectedId)||{lon:87,lat:25};return flyToPoint(point,{range:24000000,pitch:-90,duration:5});}return controller.select(selectedId);},
  reset(){const view=getView();return view.range<120000?controller.select(selectedId,{detail:true}):controller.setMode('overview');},
  async focusPreview(request,{signal}={}){
   const reject=(reason,message)=>({accepted:false,reason,message});
   if(destroyed||paused||signal?.aborted)return reject('inactive','观察已暂停或结束。');
   if(request?.kind!=='focus')return reject('invalid-request','无法识别这个观察请求。');
   const point=points.find(p=>p.id===request?.placeId&&isGlobePointDiscovered(p,hasPassport));
   if(!point||point.id!==selectedId)return reject('place-mismatch','请先选中已展开的这个地点。');
   const focus=request?.focus;let profile=request?.camera;
   if(!focus||!Number.isFinite(focus.lat)||!Number.isFinite(focus.lon)||Math.abs(focus.lat)>85.05||Math.abs(focus.lon)>180)return reject('invalid-coordinate','这个观察点超出当前高程覆盖。');
   const known=[{lat:point.lat,lon:point.lon},point.previewProfile?.focus,...(point.previewProfile?.keyPoints||[])].filter(Boolean);
   if(!known.some(p=>Math.abs(p.lat-focus.lat)<1e-7&&Math.abs(p.lon-focus.lon)<1e-7))return reject('unknown-focus','这个焦点未登记到所选地点。');
   const stage=host.dataset.stage||options.initialStage||'world';
   const coverage=['world','place-preview'].includes(stage)?previewImageryFor(point.id,focus):null,close=coverage&&profile?.pitch<=-65;
   if(!profile||!Number.isFinite(profile.range)||profile.range<(close?coverage.minimumRange:800)||profile.range>200000||!Number.isFinite(profile.pitch)||profile.pitch>(point.id==='everest'&&profile.geographicAim?0:-5)||profile.pitch< -90||!Number.isFinite(profile.fov)||profile.fov<30||profile.fov>75)return reject('invalid-camera','这个观察视角的范围无效。');
   if(profile.heading!==undefined&&!Number.isFinite(profile.heading))return reject('invalid-bearing','观察朝向无效。');
   profile=registeredArrivalCamera(point.id,profile,focus,PLACE_ATLASES[point.id],{width:viewer.canvas.clientWidth,height:viewer.canvas.clientHeight});
   const heading=Number.isFinite(point.previewProfile?.heading)?point.previewProfile.heading:currentOrbit().heading;
   const offset=Number.isFinite(profile.focusHeightOffset)?clamp(profile.focusHeightOffset,-3000,2000):0;
   const sameFocus=anchor=>anchor&&Math.abs(anchor.lat-focus.lat)<1e-7&&Math.abs(anchor.lon-focus.lon)<1e-7;
   const sameFrame=(range,pitch,fov)=>Math.abs(range-profile.range)<Math.max(1,profile.range*.001)&&Math.abs(pitch-profile.pitch)<.05&&Math.abs(fov-profile.fov)<.05;
   const orbit=currentOrbit();
   if(!flight&&pendingCameraRequest===null&&sameFocus(currentAnchor)&&sameFrame(orbit.range,orbit.pitch,deg(camera.frustum.fov)))return {accepted:true,settled:frameCount>cameraSettledFrame,requestToken:requestId,targetRange:orbit.range};
   // World center picking follows the currently rendered terrain LOD and may
   // differ by a few metres from the registered focus. Adopt the actual centered
   // pose, then restore its semantic anchor; never pull a manually off-center
   // camera back just to make metadata match.
   const registered=resolvedAnchors.get(point.id),registeredFocus=sameFocus(registered)?destinationFocusFor(registered,{focusHeightOffset:offset,geographicAim:profile.geographicAim}):null;
   if(!flight&&pendingCameraRequest===null&&registeredFocus){
    const target=C.Cartesian3.fromDegrees(registeredFocus.lon,registeredFocus.lat,registeredFocus.height),screen=C.SceneTransforms.worldToWindowCoordinates(scene,target),actualRange=C.Cartesian3.distance(camera.positionWC,target);
    if(screen&&Math.hypot(screen.x-viewer.canvas.clientWidth/2,screen.y-viewer.canvas.clientHeight/2)<=2&&Math.abs(actualRange-profile.range)<=profile.range*.01&&Math.abs(orbit.pitch-profile.pitch)<.5&&Math.abs(deg(camera.frustum.fov)-profile.fov)<.05){
     currentAnchor=registeredFocus;currentTarget=target;currentFrame=C.Transforms.eastNorthUpToFixedFrame(target);setReference();
     return {accepted:true,settled:frameCount>cameraSettledFrame,requestToken:requestId,targetRange:actualRange};
    }
   }
   const adopt=flightTween&&sameFocus(flightTween.to)&&sameFrame(flightTween.range,flightTween.pitch,flightTween.fov);
   const expected=adopt?flightTween.requestToken:requestId+1,cancel=()=>{
    if(destroyed)return;
    if(requestId===expected){interrupt();return;}
    // Pause increments requestId while retaining the frozen tween. Its owner
    // can still cancel it, without invalidating a newer pending focus request.
    if(signal&&flightTween?.previewSignal===signal){flightTween.previewAbortCleanup?.();flightTween=null;flight=false;camera.cancelFlight();setReference();}
   },cleanup=()=>signal?.removeEventListener('abort',cancel);
   signal?.addEventListener('abort',cancel,{once:true});clearRoutePreview();
   let accepted;
   try{accepted=adopt?true:await flyToPoint({lat:focus.lat,lon:focus.lon},{range:profile.range,pitch:profile.pitch,fov:profile.fov,heading,focusHeightOffset:offset,arrival:profile.arrival,minimumClearance:close?coverage.minimumClearance:700,surfaceFocus:['island','diving'].includes(point.kind)||['diving','surfing'].includes(point.previewProfile?.activity)?'sea-or-land':'terrain'});}
   catch(error){cleanup();state('degraded',error.message||'场景暂未展开');return reject('camera-error','这个视角暂时无法展开，可重试。');}
   const result=previewCameraAcceptance({accepted,expected,currentRequestId:requestId,tweenRequestId:flightTween?.requestToken,selectedId,placeId:point.id,paused,pausedBeforeAcceptance:pausedCameraRequest===expected,aborted:signal?.aborted,destroyed});
   if(pausedCameraRequest===expected)pausedCameraRequest=null;
   if(!result.accepted){cleanup();return reject(result.reason,'这个视角尚未展开，可重试或返回。');}
   if(flightTween){flightTween.previewAbortCleanup?.();flightTween.previewAbortCleanup=cleanup;flightTween.previewSignal=signal;}else cleanup();
   return {...result,targetRange:flightTween?.range??profile.range};
  },
  async focusRouteOverview(){
   if(destroyed||paused||!routeStage())return false;
   const token=++requestId;routeRequested=true;routeSelectedPoi=null;
   if(!await ensureRoutePreview({retry:true})||token!==requestId||destroyed||paused||!routeEligible())return false;
   try{const view=routeOverviewFor(routeModel,{aspect:viewer.canvas.clientWidth/Math.max(1,viewer.canvas.clientHeight),sampleHeight:(lon,lat)=>terrain.sampleLocal(lon,lat)});markerLayout=null;return flyToPoint({lon:view.lon,lat:view.lat},view);}
   catch(error){state('degraded',error.message);return false;}
  },
  async focusRouteStop(id){if(selectedId!=='everest'||destroyed||paused)return false;if(routeModel?.pois.some(p=>p.id===String(id)||String(p.osmNodeId)===String(id))&&routeEligible())return focusRouteCamp(id);const token=++requestId;try{routeManifest??=await fetch(new URL('everest-preview.json',assetBase)).then(r=>{if(!r.ok)throw Error('路线说明暂未载入');return r.json();});}catch(error){if(token===requestId)state('degraded',error.message);return false;}if(token!==requestId||destroyed||paused||selectedId!=='everest')return false;const stop=routeManifest.landmarks?.find(p=>p.id===id);if(!stop)return false;const R=6371008.8,lat=28-stop.z/(R*Math.PI/180),lon=86.89+stop.x/(R*Math.cos(rad(28))*Math.PI/180);return flyToPoint({id,lat,lon},{range:15000,pitch:-44,duration:2.5});},
  setSeason(value){season=value==='winter'?'winter':'summer';stats.season=season;surface.dataset.season=season;notify();},
  setFilter(ids){const next=Array.isArray(ids)?new Set(ids):null;const same=next===filter||(next&&filter&&next.size===filter.size&&[...next].every(id=>filter.has(id)));filter=next;if(!same)syncNodes();syncRoutePreview();lastLabel=0;lastNotice=0;markerLayout=null;scene.requestRender();},
  setPassport(value){if(hasPassport===(value===true))return;hasPassport=value===true;syncNodes();lastLabel=0;lastNotice=0;markerLayout=null;scene.requestRender();},
  setViewportOffset(off){
   if(!off||!Number.isFinite(off.x)||!Number.isFinite(off.y))return;
   const prev=safeViewportOffset||{x:0,y:0};
   safeViewportOffset={x:off.x,y:off.y};
   lastLabel=0;markerLayout=null;
   if(Math.hypot(off.x-prev.x,off.y-prev.y)>8){
    setTimeout(()=>{if(!destroyed&&!paused){lastLabel=0;markerLayout=null;scene.requestRender();}},360);
    const curRange=currentTarget?C.Cartesian3.distance(camera.positionWC,currentTarget):camera.positionCartographic.height;
    if(!paused&&!destroyed&&isWorldStage()&&activePointers.size===0&&selectedId&&mode==='orbit'&&curRange<3500000){
     controller.select(selectedId,{detail:true});
     return;
    }
   }
   scene.requestRender();
  },
  setView(value){clearRoutePreview();const point=points.find(p=>p.id===selectedId)||first;const view=value==='top'?'top':value==='north'?'context':'hero';return flyToPoint(point,destinationViewFor(point,{aspect:viewer.canvas.clientWidth/Math.max(1,viewer.canvas.clientHeight),view}));},
  focusLandmark(id){return controller.focusRouteStop(id);},
  hibernate(){hibernated=true;controller.pause();if(viewer?.canvas){viewer.canvas.width=1;viewer.canvas.height=1;}},
  wake(){hibernated=false;controller.resume();},
  pause(){if(destroyed||paused)return;massifControls?.clear();gestureZoom.clear('paused');zoomIntent=null;if(pendingCameraRequest!==null)pausedCameraRequest=pendingCameraRequest;requestId++;if(waitingForArrival)waitingForArrival.token=requestId;clearTimeout(viewNoticeTimer);clearTimeout(refineTimer);clearTimeout(detailTimer);clearRoutePreview({preserveIntent:true});previewImagery.suspend();paused=true;if(flightTween)flightTween.pausedAt=performance.now();camera.cancelFlight();input.enableInputs=false;viewer.useDefaultRenderLoop=false;stats.running=false;state('paused');},
  resume(){if(destroyed)return;hibernated=false;if(paused&&flightTween?.pausedAt!==undefined){flightTween.start+=performance.now()-flightTween.pausedAt;delete flightTween.pausedAt;}paused=false;syncRoutePreview();viewer.useDefaultRenderLoop=true;refreshWorldFocus();setReference();viewer.resize();scene.requestRender();stats.running=true;if(waitingForArrival)state('degraded','近景影像尚未就绪，可继续浏览');else state(flight?'loading':readyDone?'ready':'loading');},
  getView,getPresentationProgress,
  destroy(){if(destroyed)return;destroyed=true;requestId++;massifControls?.destroy();gestureZoom.destroy();flightTween?.previewAbortCleanup?.();camera.cancelFlight();events.splice(0).forEach(fn=>fn());for(const node of [...visibleNodes.values(),...regionNodes.values()])node.dispose();visibleNodes.clear();regionNodes.clear();resize?.disconnect();clearTimeout(watchdog);clearTimeout(viewNoticeTimer);clearTimeout(refineTimer);clearTimeout(detailTimer);previewImagery.destroy();terrain.dispose?.();const rawCanvas=viewer?.canvas;try{viewer.destroy();}catch{}try{if(rawCanvas){rawCanvas.width=1;rawCanvas.height=1;gl?.getExtension?.('WEBGL_lose_context')?.loseContext?.();}}catch{}credits?.remove();surface.remove();stats.state='destroyed';resolveReady(false);},
 };
 syncNodes();
 const first=points.find(p=>p.id===selectedId)||{id:'everest',lon:86.92521,lat:27.98806};
 const orbitalStart=options.initialStage==='world'?options.initialOrbitPose:null;
 const startLon=orbitalStart?.lon??first.lon,startLat=orbitalStart?.lat??first.lat;
 const initial=orbitalStart?0:terrain.sampleLocal(startLon,startLat);currentAnchor={lon:startLon,lat:startLat,height:initial??0};currentTarget=C.Cartesian3.fromDegrees(startLon,startLat,currentAnchor.height);currentFrame=C.Transforms.eastNorthUpToFixedFrame(currentTarget);
 const initialDetail=options.initialStage==='detail'||options.initialStage==='prepare',initialView=destinationViewFor(first,{aspect:viewer.canvas.clientWidth/Math.max(1,viewer.canvas.clientHeight)});
 if(initialDetail){massifHero=first.id==='everest'&&Boolean(initialView.geographicAim);const landmark={...currentAnchor};resolvedAnchors.set(first.id,landmark);currentAnchor=destinationFocusFor(landmark,initialView);currentTarget=C.Cartesian3.fromDegrees(currentAnchor.lon,currentAnchor.lat,currentAnchor.height);currentFrame=C.Transforms.eastNorthUpToFixedFrame(currentTarget);camera.frustum.fov=rad(initialView.fov);}
 if(options.initialStage==='prepare')filter=new Set();
 camera.lookAt(currentTarget,new C.HeadingPitchRange(rad(initialDetail?initialView.heading:0),rad(initialDetail?initialView.pitch:-90),initialDetail?initialView.range:(orbitalStart?.range??(viewer.canvas.clientWidth<viewer.canvas.clientHeight?13800000:16000000))));setReference();
 terrain.errorEvent.addEventListener(error=>{stats.sourceErrors++;error.retry=(error.timesRetried??0)<2;if(stats.sourceErrors<4)state('degraded','部分地形还在载入，可继续观察已显示的地表');});
 imagery.errorEvent.addEventListener(()=>{stats.sourceErrors++;stats.imageryErrors++;if(imageryLayer.show&&!surfacePresented&&!paused&&stats.sourceErrors<4)state('degraded','部分卫星影像暂未载入，可稍后重试');});
 globe.tileLoadProgressEvent.addEventListener(count=>{stats.queue=count;if(count===0&&terrain.stats.geometryLoaded>0&&!readyDone){readyDone=true;stats.firstFrameMs=performance.now()-started;if(!waitingForArrival&&!flight)state('ready');resolveReady(true);}if(performance.now()-lastNotice>200){lastNotice=performance.now();notify();}});
 const sampleMotionResolution=createMotionResolutionPolicy();
 let lastPreUpdateAt=0;
 const move=scene.preUpdate.addEventListener(()=>{
  const now=performance.now(),gap=lastPreUpdateAt?now-lastPreUpdateAt:16.7;lastPreUpdateAt=now;
  frameStart=now;gestureZoom.update();advanceTween();
  const pointerDragging=activePointers.size>0||gestureZoom?.isMoving?.()===true;
  // Lock WebGL framebuffer attachments during active pointer drag so mid-gesture resize never stalls GPU pipeline
  if(pointerDragging)return;
  const area=Math.max(1,viewer.canvas.clientWidth*viewer.canvas.clientHeight);
  const activelyMoving=flight||(now-lastMotion<210);
  const motionFactor=sampleMotionResolution(now,gap,activelyMoving);
  const rawDpr=Math.max(1,window.devicePixelRatio||1);
  const capDpr=Math.min(2,rawDpr);
  // Step down during active flight/motion; once stationary (`requestRenderMode: true`, 0 fps ongoing cost!),
  // render a crisp 1.79x-2.0x Retina settle frame within a safe < 88 MB total VRAM budget.
  const pixelBudget=software?950000:(activelyMoving?1450000:4250000);
  const desiredCssDpr=isWorldStage()
   ?Math.min(2,capDpr*(activelyMoving?motionFactor:1),Math.sqrt(pixelBudget/area))
   :Math.min(1.85,capDpr*(activelyMoving?motionFactor:1));
  const roundedScale=Math.round((desiredCssDpr/rawDpr)*1000)/1000;
  if(Math.abs((viewer.resolutionScale||1)-roundedScale)>.015){
   viewer.resolutionScale=roundedScale;
   queueMicrotask(()=>{if(!destroyed&&!paused&&!hibernated){viewer.resize();scene.requestRender();}});
  }
 });
 const pre=scene.preRender.addEventListener(()=>{const now=performance.now();
  // Enable Rayleigh skyAtmosphere & groundAtmosphere below 220 km so tilted mountain horizons
  // (Everest, Alps, Fjords) scatter natural sky light instead of pitch-black vacuum!
  const curAtmoRange=currentTarget?C.Cartesian3.distance(camera.positionWC,currentTarget):camera.positionCartographic.height;
  const showNearAtmo=!isWorldStage()||curAtmoRange<220000;
  globe.showGroundAtmosphere=showNearAtmo&&!software;
  if(scene.skyAtmosphere)scene.skyAtmosphere.show=showNearAtmo;
if(!previousCameraMatrix||!C.Matrix4.equals(previousCameraMatrix,camera.viewMatrix)){previousCameraMatrix=C.Matrix4.clone(camera.viewMatrix,previousCameraMatrix||new C.Matrix4());lastMotion=now;refreshWorldFocus();clearTimeout(refineTimer);clearTimeout(detailTimer);refineTimer=setTimeout(()=>{if(!destroyed&&!paused)scene.requestRender();},240);detailTimer=setTimeout(()=>{if(!destroyed&&!paused){refreshWorldFocus({forcePick:true});scene.requestRender();}},940);}
 syncRoutePreview();syncPreviewImagery();const imageryRange=currentTarget?C.Cartesian3.distance(camera.positionWC,currentTarget):Infinity;syncRegionalImagery(imageryRange,now);syncEverestImagery(imageryRange);
 const quality=worldQualityFor({motionAge:now-lastMotion,lowPower:low,range:currentTarget?C.Cartesian3.distance(camera.positionWC,currentTarget):Infinity})||{};
 const targetSse=Number.isFinite(quality.screenSpaceError)?quality.screenSpaceError:(low?3:2);
 if(stats.qualityPhase!==quality.phase||Math.abs((stats.screenSpaceError??Infinity)-targetSse)>.04){globe.maximumScreenSpaceError=targetSse;terrain.setWorkBudget?.(quality);stats.qualityPhase=quality.phase;stats.screenSpaceError=targetSse;scene.requestRender();}if(quality.phase==='settling')scene.requestRender();if(!currentTarget)return;const range=C.Cartesian3.distance(camera.positionWC,currentTarget);const atmosphericRange=clamp((range-2500000)/4500000,0,1);shade.uniforms.orbitAir=atmosphericRange*atmosphericRange*(3-2*atmosphericRange);shade.uniforms.massifAir=selectedId==='everest'&&Math.abs(currentAnchor.lon-86.9)<.6&&Math.abs(currentAnchor.lat-28)<.55&&range<60000?1:0;shade.uniforms.strength=.30*(1-clamp((Math.log(Math.max(1,range))-Math.log(20000))/(Math.log(100000)-Math.log(20000)),0,1));C.Matrix4.multiplyByPointAsVector(currentFrame,sunLocal,lightWC);C.Matrix3.multiplyByVector(camera.viewMatrix?C.Matrix4.getMatrix3(camera.viewMatrix,new C.Matrix3()):C.Matrix3.IDENTITY,lightWC,lightEC);shade.uniforms.lightDirection=lightEC;});events.push(move);
 const qaDiagnostics=Boolean(options.qaDiagnostics||globalThis.__mocklifeQA);
 const post=scene.postRender.addEventListener(()=>{if(destroyed)return;frameCount++;recordTrailReturnFrame();stats.frames=frameCount;stats.running=!paused;const same=viewer===identities.viewer&&scene===identities.scene&&camera===identities.camera&&globe===identities.globe&&viewer.canvas===identities.canvas;if(!same)identityViolations++;stats.identityViolations=identityViolations;const now=performance.now();const labelStart=performance.now();labelPositions(now);const labelMs=performance.now()-labelStart;lastLabel=now;if(now-lastNotice>250){notify();lastNotice=now;}clearTimeout(viewNoticeTimer);viewNoticeTimer=setTimeout(()=>{if(!destroyed&&!paused)notify();},275);if(!qaDiagnostics)return;if(now-lastMotion<300){if(lastActiveRender&&now-lastActiveRender<1000){frameIntervals.push(now-lastActiveRender);if(frameIntervals.length>120)frameIntervals.shift();}lastActiveRender=now;frameSamples.push(performance.now()-frameStart);labelSamples.push(labelMs);if(frameSamples.length>120)frameSamples.shift();if(labelSamples.length>120)labelSamples.shift();}if(now-lastDiagnostics<(now-lastMotion<260?1200:500))return;lastDiagnostics=now;const percentile=(values,p)=>values.length?[...values].sort((a,b)=>a-b)[Math.min(values.length-1,Math.floor(values.length*p))]:0;surface.dataset.zoom=JSON.stringify(gestureZoom.getSnapshot());surface.dataset.performance=JSON.stringify({samples:frameSamples.length,motionResolution:viewer.resolutionScale,cpuFrameP50:percentile(frameSamples,.5),cpuFrameP95:percentile(frameSamples,.95),labelsP95:percentile(labelSamples,.95),renderGapP95:percentile(frameIntervals,.95),quality:stats.qualityPhase,screenSpaceError:stats.screenSpaceError,networkActive:terrain.stats.networkActive,networkQueued:terrain.stats.networkQueued,geometryInFlight:terrain.stats.geometryInFlight});const measured=getView();surface.dataset.renderCount=String(frameCount);surface.dataset.selectedId=selectedId||'';surface.dataset.range=String(measured.range);surface.dataset.identityViolations=String(measured.identityViolations);surface.dataset.sceneMode=measured.sceneMode;surface.dataset.targetErrorPx=measured.targetScreen?String(measured.targetScreen.errorPx):'';surface.dataset.destinationErrorPx=measured.destinationScreen?String(measured.destinationScreen.errorPx):'';surface.dataset.clearance=measured.clearance===null?'':String(measured.clearance);surface.dataset.sourceFailed=String(measured.sourceStats.failed);surface.dataset.imageryFailed=String(measured.imageryErrors);surface.dataset.currentLat=String(measured.lat);surface.dataset.currentLon=String(measured.lon);surface.dataset.localSourceClearance=measured.localSourceClearance===null?'':String(measured.localSourceClearance);surface.dataset.renderedTargetHeight=measured.renderedTargetHeight===null?'':String(measured.renderedTargetHeight);surface.dataset.renderedTargetLevel=measured.renderedTargetLevel===null?'':String(measured.renderedTargetLevel);surface.dataset.reliefStrength=String(measured.reliefStrength);surface.dataset.reliefApplied=String(measured.reliefApplied);surface.dataset.localImagery=stats.localImagery||'none';surface.dataset.referenceFrame=measured.referenceFrame;surface.dataset.cameraHeight=String(measured.height);surface.dataset.focusHeight=measured.target?String(measured.target.height):'';surface.dataset.landmarkHeight=String(resolvedAnchors.get(selectedId)?.height??'');surface.dataset.fieldOfView=String(deg(camera.frustum.fov));surface.dataset.focusLat=measured.target?String(measured.target.lat):'';surface.dataset.focusLon=measured.target?String(measured.target.lon):'';});events.push(pre,post);
 scene.renderError.addEventListener((_,error)=>{if(globe.material){globe.material=undefined;scene.requestRender();viewer.useDefaultRenderLoop=!paused;state('degraded','当前设备使用简洁地形光照');}else state('error',error.message||'地球渲染暂时中断');});
 resize=new ResizeObserver(()=>{if(!paused&&!destroyed&&!hibernated){lastLabel=0;lastNotice=0;markerLayout=null;viewer.resize();scene.requestRender();}});resize.observe(host);
 watchdog=setTimeout(function checkOpening(){
  if(destroyed)return;
  if(options.trailReturn&&!openingTexturePresented){
   if(paused){watchdog=setTimeout(checkOpening,25000);return;}
   state('error','真实地表影像未载入');resolveReady(false);
  }else if(!readyDone){state('degraded','真实地表仍在载入，可稍后重试或继续观察');resolveReady(false);}
 },25000);
 state('loading','正在载入地球真实影像');scene.requestRender();return controller;
 }catch(error){destroyed=true;requestId++;massifControls?.destroy();gestureZoom?.destroy();clearTimeout(viewNoticeTimer);clearTimeout(watchdog);resize?.disconnect();events.splice(0).forEach(off=>{try{off();}catch{}});previewImagery?.destroy();terrain?.dispose?.();if(viewer&&!viewer.isDestroyed())viewer.destroy();credits?.remove();surface.remove();resolveReady(false);throw error;}
}
