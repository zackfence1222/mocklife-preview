// Both layers share one WGS84 globe and one camera. The complete regional
// pyramid loads from our origin. Remote Sentinel imagery refines closer views.
import {PLACE_ATLASES} from './assets/place-atlases/catalog.mjs?build=v21.2-20261105-route-stories';
import {PLACE_CONTEXT} from './assets/world/places/catalog.mjs?build=v21.2-20261105-route-stories';
import {TRAIL_WORLD} from './world-trail-surveys.mjs?build=field-trail-atlas-1';

// These local, georeferenced photographs can be restored across documents.
// The global mosaic owns its separate coverage check.
// Scene and preview may import this adapter with different cache query strings.
const returnRasterId = Symbol.for('mocklife.world.registeredRasterId');
export function registerReturnRaster(layer, id) {
 layer[returnRasterId] = id;
 return layer;
}

function surfaceAt(C, scene, position) {
 const tiles = scene.globe._surface?._tilesToRender || [];
 let ground = null;
 for (const tile of tiles) {
  if (tile.rectangle && C.Rectangle.contains(tile.rectangle, position) && (!ground || tile.level > ground.level)) ground = tile;
 }
 if (!ground) return null;
 const layers = [];
 for (const binding of ground.data?.imagery || []) {
  const image = binding.readyImagery;
  const layer = image?.imageryLayer;
  const id = layer?.[returnRasterId];
  if (!id || !layer.show || !(image.texture || image.textureWebMercator) || !image.rectangle || !C.Rectangle.contains(image.rectangle, position)) continue;
  layers.push({id, level:image.level, alpha:layer.alpha});
 }
 return {geometry:ground.level, layers};
}

// Ground intersections are recorded in radians. Recheck those same geographic
// points while the terrain refines underneath an oblique camera.
export function captureReturnSurface(C, scene) {
 const samples = [];
 const canvas = scene.canvas;
 for (const [x,y] of [[.5,.5],[.2,.25],[.8,.25],[.2,.75],[.8,.75]]) {
  const ray = scene.camera.getPickRay(new C.Cartesian2(canvas.clientWidth*x, canvas.clientHeight*y));
  const hit = ray && scene.globe.pick(ray, scene);
  if (!hit) continue;
  const p = scene.globe.ellipsoid.cartesianToCartographic(hit);
  const surface = surfaceAt(C, scene, p);
  if (surface) samples.push({longitude:p.longitude, latitude:p.latitude, geometry:surface.geometry, layers:surface.layers.filter(layer=>layer.alpha>.03)});
 }
 return samples;
}

export function restoredReturnSurface(C, scene, samples) {
 return samples.every(sample=>{
  const p = new C.Cartographic(sample.longitude, sample.latitude);
  const shown = surfaceAt(C, scene, p);
  if (!shown || shown.geometry < sample.geometry) return false;
  // A bound but nearly transparent photograph still shows the coarse base.
  return sample.layers.every(saved=>shown.layers.some(layer=>layer.id===saved.id && layer.level>=saved.level && layer.alpha>=saved.alpha-.03));
 });
}

export function createWorldBase(C, viewer, assetBase) {
 // A complete geographic image supplies a consistent continent while its
 // sharper regional pyramid is being populated during a long flight.
 const whole = new C.SingleTileImageryProvider({
  url:new URL('world/earth-blue-marble-2048.webp',assetBase).href,
  tileWidth:2048,tileHeight:1024,credit:new C.Credit('NASA Earth Observatory · Blue Marble'),
 });
 const wholeLayer = viewer.imageryLayers.addImageryProvider(whole);
 wholeLayer.brightness=.98;
 const provider = new C.UrlTemplateImageryProvider({
  url: new URL('world/orbital-imagery/', assetBase).href + '{lod}/{x}/{y}.webp?build=surface-63',
  // Two overview levels keep initial geographic coverage at two tiles.
  // Level 2 begins the shared 8 × 4 pyramid used by the orbital renderer.
  customTags: {lod: (_provider, _x, _y, level) => level - 2},
  tilingScheme: new C.GeographicTilingScheme(), maximumLevel: 3,
  tileWidth: 1024, tileHeight: 1024, hasAlphaChannel: false, enablePickFeatures: false,
  credit: new C.Credit('<a href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/">NASA Earth Observatory · Blue Marble 2004</a>'),
 });
 const layer = viewer.imageryLayers.addImageryProvider(provider);
 layer.brightness = .98;
 layer._wholeLayer = wholeLayer;
 return layer;
}

// Mercator terrain ends at the two polar circles below. Register the missing
// strips from the same global image on the ellipsoid, with orbital lighting.
export function addPolarCaps(C, scene, assetBase) {
 // A small overlap bridges the chord error at the outermost terrain row.
 const limit=85.00;
 for(const [pole,south,north] of [['north',limit,90],['south',-90,-limit]]){
  const material=new C.Material({fabric:{type:'MockLifePolarPhoto',uniforms:{
   image:new URL('world/cap-'+pole+'.webp',assetBase).href,
   groundAir:scene.globe.showGroundAtmosphere?1:0,
   fadeOut:scene.globe.lightingFadeOutDistance,fadeIn:scene.globe.lightingFadeInDistance,
  },source:`czm_material czm_getMaterial(czm_materialInput inputData){
   czm_material m=czm_getDefaultMaterial(inputData);
   vec3 v=-inputData.positionToEyeEC;
   vec3 n=normalize((czm_inverseView*vec4(v,1.)).xyz);
   float limb=1.-clamp(dot(czm_viewRotation*n,normalize(-v)),0.,1.);
   float sun=dot(n,vec3(.49,.62,.61));
   float mist=(.055+.46*limb*limb*limb)*(.58+.42*smoothstep(-.37,.85,sun));
   float night=.62*(1.-smoothstep(-.85,.72,sun));
   vec3 base=texture(image,inputData.st).rgb*.98;
   m.diffuse=mix(mix(base,vec3(.058,.095,.145),night),vec3(.30,.60,.80),mist);
   if(groundAir>0.5){
    vec3 world=(czm_inverseView*vec4(v,1.)).xyz;
    vec3 rayleigh,mie;float opacity;
    czm_computeGroundAtmosphereScattering(world,n,rayleigh,mie,opacity);
    vec4 air=czm_computeAtmosphereColor(world,n,rayleigh,mie,opacity);
    vec3 toned=1.-exp(-2.*(m.diffuse+air.rgb*(.5+clamp(1.-air.a,0.,1.))));
    float fade=clamp((length(czm_viewerPositionWC)-fadeOut)/max(1.,fadeIn-fadeOut),0.,1.);
    m.diffuse=mix(m.diffuse,toned,fade);
   }
   m.alpha=1.;return m;
  }`},translucent:false});
  const geometry=new C.RectangleGeometry({rectangle:C.Rectangle.fromDegrees(-180,south,180,north),
   granularity:C.Math.toRadians(1.2),vertexFormat:C.EllipsoidSurfaceAppearance.VERTEX_FORMAT});
  scene.primitives.add(new C.Primitive({geometryInstances:new C.GeometryInstance({geometry}),
   appearance:new C.EllipsoidSurfaceAppearance({material,flat:true,translucent:false})}));
 }
}

export function softenImageBorder(image, maxDim = 0) {
 const srcW = image.width || 1, srcH = image.height || 1;
 const scale = maxDim > 0 && Math.max(srcW, srcH) > maxDim ? maxDim / Math.max(srcW, srcH) : 1;
 const outW = Math.max(1, Math.round(srcW * scale));
 const outH = Math.max(1, Math.round(srcH * scale));
 const canvas=document.createElement('canvas');
 canvas.width=outW;canvas.height=outH;
 const context=canvas.getContext('2d');
 if(!context)return image;
 // Cesium requests a preflipped ImageBitmap for WebGL. A canvas is uploaded
 // with the ordinary unpack flip, so draw it north-up before masking.
 if(typeof ImageBitmap==='function'&&image instanceof ImageBitmap){
  context.translate(0,canvas.height);context.scale(1,-1);
 }
 context.drawImage(image,0,0,outW,outH);context.setTransform(1,0,0,1,0,0);
 context.globalCompositeOperation='destination-in';
 for(const [w,h] of [[canvas.width,0],[0,canvas.height]]){
  const gradient=context.createLinearGradient(0,0,w,h);
  gradient.addColorStop(0,'transparent');
  gradient.addColorStop(.09,'rgba(0,0,0,0.22)');
  gradient.addColorStop(.20,'rgba(0,0,0,0.72)');
  gradient.addColorStop(.30,'black');
  gradient.addColorStop(.70,'black');
  gradient.addColorStop(.80,'rgba(0,0,0,0.72)');
  gradient.addColorStop(.91,'rgba(0,0,0,0.22)');
  gradient.addColorStop(1,'transparent');
  context.fillStyle=gradient;context.fillRect(0,0,canvas.width,canvas.height);
 }
 // Elliptical radial corner mask eliminates rectangular corner creases on 80-310 km survey patches
 context.save();
 context.translate(canvas.width/2,canvas.height/2);
 context.scale(canvas.width/2,canvas.height/2);
 const radGrad=context.createRadialGradient(0,0,.38,0,0,1.02);
 radGrad.addColorStop(0,'black');
 radGrad.addColorStop(.72,'rgba(0,0,0,0.85)');
 radGrad.addColorStop(.94,'rgba(0,0,0,0.18)');
 radGrad.addColorStop(1,'transparent');
 context.fillStyle=radGrad;
 context.fillRect(-1.05,-1.05,2.1,2.1);
 context.restore();
 image.close?.();
 return canvas;
}

export function registeredRasterLayer(C, viewer, atlas, index) {
 const rectangle=C.Rectangle.fromDegrees(atlas.west,atlas.south,atlas.east,atlas.north);
 let tilingScheme;
 if(atlas.projection==='geographic'){
  // The USGS export is a single north-up WGS84 image with geographic pixel edges.
  tilingScheme=new C.GeographicTilingScheme({rectangle,numberOfLevelZeroTilesX:1,numberOfLevelZeroTilesY:1});
 }else{
  const projection=new C.WebMercatorProjection();
  const southwest=projection.project(C.Cartographic.fromDegrees(atlas.west,atlas.south));
  const northeast=projection.project(C.Cartographic.fromDegrees(atlas.east,atlas.north));
  if(northeast.x<=southwest.x)northeast.x+=2*Math.PI*projection.ellipsoid.maximumRadius;
  tilingScheme=new C.WebMercatorTilingScheme({
   rectangleSouthwestInMeters:new C.Cartesian2(southwest.x,southwest.y),
   rectangleNortheastInMeters:new C.Cartesian2(northeast.x,northeast.y),
  });
 }
 const provider = new C.UrlTemplateImageryProvider({
  url: new URL(atlas.path, import.meta.url).href, tilingScheme, rectangle, maximumLevel: 0,
  tileWidth: atlas.width, tileHeight: atlas.height, enablePickFeatures: false, hasAlphaChannel: true,
  credit: new C.Credit(atlas.credit || '<a href="https://cloudless.eox.at/">EOxCloudless / EOX IT Services GmbH</a> · modified Copernicus Sentinel '+(atlas.source==='eox2024'?'2024':'2016')),
 });
 // The packaged orthophotos already include a feather in their native grid.
 if (!atlas.feathered) {
  const requestImage=provider.requestImage.bind(provider);
  provider.requestImage=(x,y,level,request)=>{
   const result=requestImage(x,y,level,request);
   return result===undefined?undefined:Promise.resolve(result).then(softenImageBorder);
  };
 }
 return registerReturnRaster(viewer.imageryLayers.addImageryProvider(provider, index), atlas.path);
}

// Read the actual texture bound at the geographic focus on a rendered terrain tile.
// For the regional pyramid this also distinguishes a coarse ancestor from its children.
export function presentedRasterLevel(C, viewer, layer, focus) {
 if (!layer || !focus) return null;
 const target = C.Cartographic.fromDegrees(focus.lon, focus.lat);
 let highest = null;
 for (const tile of viewer.scene.globe._surface?._tilesToRender || []) {
  if (!tile.rectangle || !C.Rectangle.contains(tile.rectangle, target)) continue;
  for (const binding of tile.data?.imagery || []) {
   const ready = binding.readyImagery;
   if (ready?.imageryLayer !== layer || !(ready.texture||ready.textureWebMercator) || (ready.rectangle && !C.Rectangle.contains(ready.rectangle,target))) continue;
   highest = Math.max(highest ?? 0, ready.level ?? 0);
  }
 }
 return highest;
}

// A rectangle smaller than a few screen pixels should leave its parent in view.
export function footprintOpacity(range, span) {
 if(!Number.isFinite(range)||!(span>0))return 0;
 const t=Math.max(0,Math.min(1,(span/Math.max(1,range)-.16)/.54));
 return t*t*(3-2*t);
}
function marginMetres(atlas, focus) {
 if (!atlas || !focus) return -Infinity;
 const width = (atlas.east - atlas.west + 360) % 360;
 const center = atlas.west + width/2;
 const delta = Math.abs(((focus.lon-center+540)%360)-180);
 const marginLon = (width/2-delta) * Math.cos(focus.lat * Math.PI / 180);
 const marginLat = Math.min(focus.lat - atlas.south, atlas.north - focus.lat);
 return Math.min(marginLon, marginLat) * 111195;
}
function smoothBetween(low, high, value) {
 const t = Math.max(0, Math.min(1, (value-low)/(high-low)));
 return t * t * (3 - 2 * t);
}
// Distance to the geographic edge keeps offset and oblique fly-ins soft.
export function windowOpacity(range, atlas, focus) {
 if (!Number.isFinite(range)) return 0;
 return smoothBetween(.65,1.75,marginMetres(atlas,focus)/Math.max(1,range));
}
// Put an available, finer survey on-screen when the parent texels stretch
// across several CSS pixels. The original feather owns the geographic edge.
function localDetailWeight(range, camera, height, parent, atlas, focus) {
 if (!(parent?.metresPerPixel>atlas.metresPerPixel && atlas.metresPerPixel>0 && height>0 && range>0)) return 0;
 const fov=camera.frustum.fovy;
 if (!Number.isFinite(fov) || !Number.isFinite(camera.pitch)) return 0;
 const metresPerCssPixel=2*range*Math.tan(fov/2)/(height*Math.sqrt(Math.max(.2,Math.abs(Math.sin(camera.pitch)))));
 const gain=parent.metresPerPixel/Math.max(metresPerCssPixel,atlas.metresPerPixel);
 return smoothBetween(1.2,3,gain)*smoothBetween(12,64,marginMetres(atlas,focus)/metresPerCssPixel);
}
// Regional photographs span the gap between the global pyramid and the surveys.
const continental = {
 paris: {west:-4, south:44, east:9, north:54},
 anacapa: {west:-125, south:29, east:-112, north:39},
};
function approachWindows(id) {
 const site = TRAIL_WORLD[id] || PLACE_CONTEXT[id];
 if (!site?.context) return [];
 const extent = continental[id];
 const outer = extent ? { ...extent, path:'./assets/world/places/'+id+'-blue-marble-region.jpg',
  projection:'geographic',width:1200,height:1000,metresPerPixel:1150,
  credit:'<a href="https://earthdata.nasa.gov/gibs">NASA GIBS · Blue Marble Next Generation</a>'} : null;
 const detail = site.detail || PLACE_ATLASES[id];
 return [outer, id === 'paris' ? PLACE_CONTEXT.paris.context : null,
  site.context, site.neighborhood, detail?.source === 'nasa2004' ? null : detail].filter(Boolean);
}
// Find surveys by the ground under the camera. One cell usually contains
// zero or one site; labels, filters and camera bookmarks have separate owners.
const cell=(lon,lat)=>Math.floor((lat+90)/5)*72+((Math.floor((lon+180)/5)%72)+72)%72;
const groundSurveys=new Map();
for(const id of Object.keys({...PLACE_CONTEXT,...TRAIL_WORLD})){
 const site=TRAIL_WORLD[id]||PLACE_CONTEXT[id],bounds=site?.context;
 if(!bounds)continue;
 const survey={id,windows:approachWindows(id).filter(w=>w.path!==('./assets/world/places/'+id+'-blue-marble-region.jpg'))};
 const seen=new Set();
 for(const w of survey.windows){
  const east=w.east<w.west?w.east+360:w.east;
  for(let x=Math.floor(w.west/5)*5;x<=east;x+=5){
   for(let y=Math.floor(w.south/5)*5;y<=w.north;y+=5){
    const key=cell(x,y);if(seen.has(key))continue;seen.add(key);
    if(!groundSurveys.has(key))groundSurveys.set(key,[]);
    groundSurveys.get(key).push(survey);
   }
  }
 }
}
function surveyAt(focus,current,selected,allowed){
 let best=null,bestScore=Infinity;
 for(const survey of groundSurveys.get(cell(focus.lon,focus.lat))||[]){
  if(!allowed(survey.id))continue;
  for(const w of survey.windows){
   const margin=marginMetres(w,focus);
   if(margin<0||!Number.isFinite(w.metresPerPixel))continue;
   // A bordering image contributes little in its native feather. Prefer an
   // equally resolving interior, and retain an existing survey on near ties.
   const inside=smoothBetween(0,Math.min(w.width,w.height)*w.metresPerPixel*.11,margin);
   const preference=survey.id===current ? .86 : survey.id===selected ? .94 : 1;
   const score=w.metresPerPixel/(.2+.8*inside)*preference;
   if(score<bestScore){bestScore=score;best=survey.id;}
  }
 }
 return best;
}
function createAtlasGroup(C, viewer, baseLayer, overlayIndex) {
 let current, windows=[], layers=[], lastUpdate=0;
 function clear() {
  for (const layer of layers) viewer.imageryLayers.remove(layer,true);
  current=null; windows=[]; layers=[];
 }
 function update(id,range,approaching=false,focus=null) {
  if (!id) {if(current)clear();return null;}
  if (current!==id) { clear();windows=approachWindows(id);current=windows.length?id:null; }
  const wide=windows[0];
  if (!wide) return null;
  const count=(approaching || range<420000)?windows.length:1;
  while(layers.length<count) {
   const nextWin=windows[layers.length];
   const layer=registeredRasterLayer(C,viewer,nextWin,overlayIndex?overlayIndex(nextWin,layers):viewer.imageryLayers.indexOf(baseLayer)+layers.length+1);
   layer.alpha=0;layer.show=false;layers.push(layer);
  }
  const now=performance.now(),step=Math.min(.16,Math.max(.001,(now-lastUpdate)*.0028));lastUpdate=now;
  for(let i=0;i<layers.length;i++){
   const layer=layers[i];
   const weight=windowOpacity(range,windows[i],focus);
   const parent=windows[i-1]||{metresPerPixel:1223*Math.sqrt(Math.max(.1,Math.cos((focus?.lat??0)*Math.PI/180)))};
   let target=Math.max(weight,localDetailWeight(range,viewer.camera,viewer.canvas.clientHeight,parent,windows[i],focus));
   if(i===0 && continental[id] && focus) {
    target=footprintOpacity(range, Math.max(0,Math.min(focus.lat-windows[i].south,windows[i].north-focus.lat)*160000));
   } else if(windows[i].coastalCutout) {
    // The offshore no-data pixels are already transparent. Show the island
    // itself as soon as it resolves, including long thin coastal surveys.
    const span=(windows[i].north-windows[i].south)*111195;
    target=footprintOpacity(range*.5,span);
   }
   if(target>.002 && !layer.show){layer.show=true;layer.alpha=.002;viewer.scene.requestRender();}
   const bound = target>0 && layer.show && presentedRasterLevel(C,viewer,layer,focus)!==null;
   // A late texture must not replace an entire viewport in a single draw.
   const goal=target<=.002?0:(bound?Math.max(.002,target):.002);
   const next=layer.alpha+Math.max(-step,Math.min(step,goal-layer.alpha));
   if(next<=.0015 && target<=.002){layer.alpha=0;layer.show=false;}
   else{layer.alpha=Math.max(.002,next);layer.show=true;}
   if(Math.abs(next-goal)>.002)viewer.scene.requestRender();
  }
  return wide;
 }
 function presented(id,focus) {
  if(id!==current)return null;
  for(let i=layers.length-1;i>=0;i--){
   if(presentedRasterLevel(C,viewer,layers[i],focus)!==null)return windows[i];
  }
  return null;
 }
 function visibleAt(focus){
  return layers.some(layer=>layer.alpha>=.7&&presentedRasterLevel(C,viewer,layer,focus)!==null);
 }
 function sampleSize(focus){
  let best=Infinity;
  for(const w of windows)if(marginMetres(w,focus)>w.metresPerPixel*4)best=Math.min(best,w.metresPerPixel);
  return best;
 }
 return {update,clear,presented,visibleAt,sampleSize,get id(){return current;},get footprint(){return windows[0];}};
}
export function createSelectedAtlas(C, viewer, baseLayer, overlayIndex,allowed=()=>true){
 const make=()=>createAtlasGroup(C,viewer,baseLayer,overlayIndex);
 let active=make(),previous=null;
 function clear(){active.clear();previous?.clear();previous=null;}
 function update(id,range,approaching=false,focus=null,free=false){
  if(!id){clear();return null;}
  const nearest=free&&!approaching&&focus&&range<720000?surveyAt(focus,active.id,id,allowed):null;
  let source=free&&!approaching?nearest:id;
  if(source&&!(TRAIL_WORLD[source]||PLACE_CONTEXT[source])?.context)source=null;
  if(approaching&&!source&&!focus)return active.footprint||null;
  if(!source&&continental[id]&&focus&&range<2200000&&marginMetres(continental[id],focus)>0)source=id;
  if(!approaching&&range>(continental[source]?2200000:720000))source=null;
  if(previous&&(!allowed(previous.id)||!focus||marginMetres(previous.footprint,focus)<-range)){
   previous.clear();previous=null;
  }
  if(!source){
   if(active.footprint&&allowed(active.id)&&focus&&range<720000&&marginMetres(active.footprint,focus)>-range*.5)
    return active.update(active.id,range,false,focus);
   clear();return null;
  }
  if(active.id!==source){
   if(previous?.id===source){active.clear();active=previous;previous=null;}
   else {
    previous?.clear();previous=active.footprint&&allowed(active.id)?active:null;
    if(!previous)active.clear();
    active=make();
   }
  }
  const result=active.update(source,range,approaching,focus);
  if(previous&&focus&&active.visibleAt(focus)&&marginMetres(previous.footprint,focus)<-range*.25){
   previous.clear();previous=null;
  }
  return result;
 }
 return {update,clear,get id(){return active.id;},sampleSize:focus=>active.sampleSize(focus),
  presented:(id,focus)=>active.presented(id,focus)??previous?.presented(id,focus)??null};
}
