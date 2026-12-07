import {registeredRasterLayer,presentedRasterLevel,windowOpacity} from './world-imagery.mjs?build=khumbu-field-30';
// Verified local windows only. An anonymously readable endpoint is not itself
// a licence: IGN's BD ORTHO metadata separately declares the Open Licence.
export const IGN_PREVIEW_SOURCE=Object.freeze({
 id:'ign-bd-ortho',url:'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM_0_19&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
 credit:'<a href="https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-ORTHO">IGN · BD ORTHO</a> · <a href="https://www.etalab.gouv.fr/wp-content/uploads/2018/11/open-licence.pdf">Licence Ouverte</a>',
 label:'IGN BD ORTHO',license:'Licence Ouverte',minimumLevel:13,maximumLevel:19,verifiedDate:'2026-11-04',provenance:'./assets/activity-preview/imagery-sources.json',
});
export const GSI_PREVIEW_SOURCE=Object.freeze({
 id:'gsi-seamlessphoto',url:'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg',
 credit:'<a href="https://maps.gsi.go.jp/development/ichiran.html">国土地理院 · 地理院タイル / GSI</a> · <a href="https://www.gsi.go.jp/GSI/chosaku.htm">国土地理院コンテンツ利用規約</a>',
 label:'国土地理院 · GSI 地理院タイル',license:'国土地理院コンテンツ利用規約',minimumLevel:14,maximumLevel:18,verifiedDate:'2026-11-04',photographyDate:null,provenance:'./assets/activity-preview/fuji-imagery-source.json',
});
const windows=Object.freeze({
 fuji:Object.freeze({placeId:'fuji',source:GSI_PREVIEW_SOURCE,tileWindow:[58021,25877,58024,25880],minimumRange:650,minimumClearance:650}),
 paris:Object.freeze({placeId:'paris',source:IGN_PREVIEW_SOURCE,tileWindow:[33183,22545,33186,22548],primary:{range:600,pitch:-78,fov:52},minimumRange:500,minimumClearance:320}),
 'monte-carlo-country-club':Object.freeze({placeId:'monte-carlo-country-club',source:IGN_PREVIEW_SOURCE,tileWindow:[34121,23891,34124,23894],primary:{range:360,pitch:-78,fov:46},minimumRange:320,minimumClearance:220}),
});
// The wider coverage is display-only. Close flight and ground clearance remain
// restricted to the original surveyed windows. All coordinates are XYZ z16 edges.
const archiveWindows = Object.freeze({
 paris: {context: [33176,22536,33200,22560], size: 2048, refinementRange: 525},
 'monte-carlo-country-club': {context: [34112,23880,34136,23904], size: 2048, refinementRange: 335},
 fuji: {context: [57968,25808,58096,25936], contextSize: 2048, size: 1536, refinementRange: 1100,
  contextCredit: '国土地理院 · Landsat8画像（GSI, TSIC, GEO Grid/AIST） · Landsat8画像（courtesy of the U.S. Geological Survey） · 海底地形（GEBCO）'},
});
export const PREVIEW_IMAGERY_PLACE_IDS=Object.freeze(Object.keys(windows));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
const latitude=y=>Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI;

export function previewImageryFor(placeId,focus){
 const row=windows[placeId];if(!row)return null;
 const [west,north,east,south]=row.tileWindow.map(v=>v/65536);
 const bounds=[west*360-180,latitude(south),east*360-180,latitude(north)];
 if(focus&&(!Number.isFinite(focus.lon)||!Number.isFinite(focus.lat)||focus.lon<bounds[0]||focus.lon>bounds[2]||focus.lat<bounds[1]||focus.lat>bounds[3]))return null;
 return {...row,primary:row.primary?{...row.primary}:null,bounds};
}

// Wider imagery is registered for display only; it does not grant lower flight clearance.
export function previewImageryAround(placeId, focus) {
 const row = previewImageryFor(placeId);
 if (!row || !focus) return null;
 const context = rasterFor(row, true);
 return Number.isFinite(focus.lon) && Number.isFinite(focus.lat) &&
  focus.lon >= context.west && focus.lon <= context.east &&
  focus.lat >= context.south && focus.lat <= context.north ? row : null;
}

// Alpha belongs to the geographic window, so adjacent tiles have no seams.
// 0.75 of a z16 tile (~300 m here) blends dates/sensors over a geographic edge,
// rather than exposing a narrow rectangular border at intermediate distances.
export function imageryEdgeAlpha(window,x,y,level,pixelX,pixelY,size=256){
 const [west,north,east,south]=window.tileWindow.map(v=>v/65536),n=2**level,u=(x+(pixelX+.5)/size)/n,v=(y+(pixelY+.5)/size)/n;
 return smooth(Math.min(u-west,east-u,v-north,south-v)/(0.75/65536));
}

export function imageryArrivalFade(ageMilliseconds){return smooth(ageMilliseconds/420);}

function featheredProvider(C,window,{onFailure,onImage,now,document:doc=globalThis.document}={}){
 const rectangle=C.Rectangle.fromDegrees(...window.bounds),base=new C.UrlTemplateImageryProvider({url:window.source.url,tilingScheme:new C.WebMercatorTilingScheme(),rectangle,minimumLevel:window.source.minimumLevel,maximumLevel:window.source.maximumLevel,credit:new C.Credit(window.source.credit)});
 const provider=Object.create(base),requests=new Set();let disposed=false,reported=false,firstReady=null;
 const transparent=()=>{const canvas=doc.createElement('canvas');canvas.width=canvas.height=256;return canvas;};
 Object.defineProperty(provider,'hasAlphaChannel',{value:true});
 const fail=()=>{if(!disposed&&!reported){reported=true;onFailure?.('局部正射影像暂未载入，保留全球历史底图。');}};
 provider.requestImage=(x,y,level,request)=>{
  if(disposed)return Promise.resolve(transparent());
  const image=base.requestImage(x,y,level,request);if(image===undefined)return undefined;
  if(request)requests.add(request);
  return Promise.resolve(image).then(source=>{
   if(disposed){source?.close?.();return transparent();}
   const corners=[[0,0],[255,0],[0,255],[255,255]].map(([px,py])=>imageryEdgeAlpha(window,x,y,level,px,py));
   if(corners.every(a=>a===1))return source;
   const canvas=transparent(),ctx=canvas.getContext('2d',{willReadFrequently:true});
   // Cesium 1.146 preflips ImageBitmap for direct WebGL upload. A masked
   // Canvas receives the ordinary unpack flip, so restore north-up first.
   const bitmap=typeof ImageBitmap==='function'&&source instanceof ImageBitmap;
   if(bitmap){ctx.translate(0,256);ctx.scale(1,-1);}
   ctx.drawImage(source,0,0,256,256);ctx.setTransform(1,0,0,1,0,0);
   const pixels=ctx.getImageData(0,0,256,256);for(let py=0;py<256;py++)for(let px=0;px<256;px++)pixels.data[(py*256+px)*4+3]=Math.round(255*imageryEdgeAlpha(window,x,y,level,px,py));
   ctx.putImageData(pixels,0,0);source?.close?.();return canvas;
  }).then(image=>{if(!disposed){firstReady??=now();onImage();}return image;}).catch(error=>{if(!disposed&&!request?.cancelled)fail();return transparent();}).finally(()=>requests.delete(request));
 };
 const removeError=base.errorEvent.addEventListener(error=>{error.retry=false;fail();});
 provider.arrivalAlpha=time=>firstReady===null?0:imageryArrivalFade(time-firstReady);
 provider.animating=time=>firstReady!==null&&time-firstReady<420;
 provider.dispose=()=>{if(disposed)return;disposed=true;removeError?.();for(const request of requests)request.cancel?.();requests.clear();};
 return provider;
}

function rasterFor(coverage, context) {
 const archive = archiveWindows[coverage.placeId];
 const [west, north, east, south] = (context ? archive.context : coverage.tileWindow).map(edge => edge / 65536);
 const size = context ? (archive.contextSize || 1536) : archive.size;
 return {
  path: `./assets/activity-preview/ortho/${coverage.placeId}${context ? '-context' : ''}.webp`,
  west: west * 360 - 180, east: east * 360 - 180, south: latitude(south), north: latitude(north),
  width: size, height: size, feathered: true, credit: context && archive.contextCredit || coverage.source.credit,
 };
}

/** One active destination. Two registered same-origin images span the approach.
 * The optional online detail is only requested below the authored arrival. */
export function createPreviewImagery({Cesium:C, viewer, onState, now=()=>performance.now()}={}) {
 let contextWindow, closeWindow;
 let current = null, contextLayer = null, closeLayer = null, liveLayer = null, provider = null, destroyed = false;
 const clearLive = () => {
  provider?.dispose();
  provider = null;
  if (liveLayer) viewer.imageryLayers.remove(liveLayer, true);
  liveLayer = null;
 };
 const clear = () => {
  clearLive();
  if (closeLayer) viewer.imageryLayers.remove(closeLayer, true);
  if (contextLayer) viewer.imageryLayers.remove(contextLayer, true);
  closeLayer = contextLayer = current = null;
 };
 return {
  update({placeId, range, active, approaching=false, focus=null}) {
   const coverage = active && Number.isFinite(range) && previewImageryFor(placeId);
   if (destroyed || !coverage || (!approaching && range > 380000)) { if (current) clear(); return null; }
   if (current !== placeId) {
    clear();
    current = placeId;
    contextWindow = rasterFor(coverage, true);
    closeWindow = rasterFor(coverage, false);
    contextLayer = registeredRasterLayer(C, viewer, contextWindow);
    closeLayer = registeredRasterLayer(C, viewer, closeWindow);
    contextLayer.alpha = closeLayer.alpha = .001;
   }
   function blendBoundPhoto(layer, window) {
    const target=windowOpacity(range,window,focus);
    const ready=target>0 && presentedRasterLevel(C,viewer,layer,focus)!==null;
    const next=ready ? Math.min(target,layer.alpha+.075) : .001;
    layer.alpha=Math.max(.001,next);
    if(ready && next<target)viewer.scene.requestRender();
   }
   blendBoundPhoto(contextLayer,contextWindow);
   blendBoundPhoto(closeLayer,closeWindow);
   if (range <= archiveWindows[placeId].refinementRange) {
    if (!liveLayer) {
     provider = featheredProvider(C, coverage, {now, onImage:()=>viewer.scene.requestRender()});
     liveLayer = viewer.imageryLayers.addImageryProvider(provider);
     liveLayer.brightness = .98; liveLayer.saturation = .95;
    }
    const time = now();
    liveLayer.alpha = Math.max(.0001, provider.arrivalAlpha(time));
    if (provider.animating(time)) viewer.scene.requestRender();
   } else if (liveLayer) clearLive();
   return {source: coverage.source.id, placeId, alpha:1, maximumLevel:coverage.source.maximumLevel};
  },
  // Each packaged image is a single Mercator tile. A resolved download or an
  // unrelated ready tile does not prove its texture is bound at the destination.
  presented(placeId, focus, context=false) {
   if (current !== placeId) return false;
   const layer = context ? contextLayer : closeLayer;
   return presentedRasterLevel(C,viewer,layer,focus) !== null;
  },
  // A paused globe retains its two selected, already-bound local textures.
  // Its render loop is stopped by the owner; optional live requests are cancelled.
  suspend: clearLive,
  clear,
  destroy() { if (!destroyed) { clear(); destroyed = true; } },
 };
}
