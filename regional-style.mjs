export const REGIONAL_LIMITS=Object.freeze({minZoom:3.6,exitZoom:4.05,maxZoom:19,imageryMaxZoom:14,maxParallel:4,maxCacheTiles:64});
export const REGIONAL_PROVIDERS=Object.freeze({
 vector:'https://tiles.openfreemap.org/planet',
 referenceStyle:'https://tiles.openfreemap.org/styles/liberty',
 satellite:'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',
 dem:'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
});
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
export function normalizeRegionalView(value={}){return {lat:clamp(finite(value.lat),-85,85),lon:((finite(value.lon)+180)%360+360)%360-180,zoom:clamp(finite(value.zoom,8.2),REGIONAL_LIMITS.minZoom,REGIONAL_LIMITS.maxZoom),pitch:clamp(finite(value.pitch),0,55),bearing:((finite(value.bearing)+180)%360+360)%360-180};}
export const regionalDetail=zoom=>zoom<11?'satellite':zoom<14?'transition':'street';
export function regionalSelectionZoom(point){return ['city','diving','island'].includes(point.kind)?15:11;}
export function regionalDistanceKm(a,b){const rad=Math.PI/180,dlat=(a.lat-b.lat)*rad,dlon=(a.lon-b.lon)*rad,h=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlon/2)**2;return 6371*2*Math.asin(Math.sqrt(clamp(h,0,1)));}
export const regionalNaturalContext=(view,selected)=>selected?.kind==='mountain'&&regionalDistanceKm(view,selected)<50;
export function regionalDetailMaxZoom(view,selected,vectorAvailable=true){return Math.min(vectorAvailable?19:13.8,regionalNaturalContext(view,selected)?(view.pitch>10?12.4:13.2):19);}
export function regionalPointBounds(point){if(point.id==='everest')return [[86.81,27.945],[87,28.065]];return [[point.lon-.18,Math.max(-85,point.lat-.18)],[point.lon+.18,Math.min(85,point.lat+.18)]];}
export function nearestRegionalPoint(view,points){const rad=Math.PI/180;return points.reduce((best,point)=>{const dlat=(point.lat-view.lat)*rad,dlon=(point.lon-view.lon)*rad,d=Math.sin(dlat/2)**2+Math.cos(view.lat*rad)*Math.cos(point.lat*rad)*Math.sin(dlon/2)**2;return !best||d<best.distance?{point,distance:d}:best;},null)?.point||null;}
// maxBounds constrains the complete viewport, imposing a higher zoom floor.
// At that local floor an explicit further zoom-out returns to the globe.
export function regionalWindowZoomFloor(bounds,width,height){if(!bounds)return REGIONAL_LIMITS.minZoom;const mercator=lat=>.5-Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))/(2*Math.PI),dx=Math.max(.000001,(bounds[1][0]-bounds[0][0])/360),dy=Math.max(.000001,Math.abs(mercator(bounds[1][1])-mercator(bounds[0][1])));return clamp(Math.max(Math.log2(width/(512*dx)),Math.log2(height/(512*dy))),REGIONAL_LIMITS.minZoom,REGIONAL_LIMITS.maxZoom);}
export const regionalBlankStyle=()=>({version:8,sources:{},layers:[{id:'regional-background',type:'background',paint:{'background-color':'#09191d'}}]});
export function createRegionalStyle({tilejson=null,glyphs=null,wrapUrl=url=>url,terrain=false,buildings=true,natural=false}={}){
 const style=regionalBlankStyle();style.sources.satellite={type:'raster',tiles:[wrapUrl(REGIONAL_PROVIDERS.satellite)],tileSize:256,minzoom:0,maxzoom:14,attribution:'EOxCloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), CC BY 4.0'};
 style.layers.push({id:'regional-satellite',type:'raster',source:'satellite',maxzoom:15,paint:{'raster-opacity':natural?.8:tilejson?['interpolate',['linear'],['zoom'],4,.88,10,.88,12,.52,14,0]:.88,'raster-saturation':-.32,'raster-brightness-max':.82,'raster-fade-duration':180}});
 if(tilejson?.tiles?.length){
  style.sources.world={type:'vector',tiles:tilejson.tiles.map(wrapUrl),minzoom:tilejson.minzoom||0,maxzoom:Math.min(tilejson.maxzoom||14,14),attribution:'© OpenStreetMap contributors · OpenFreeMap · OpenMapTiles'};
  const vector=(id,type,sourceLayer,paint,extra={})=>({id,type,source:'world','source-layer':sourceLayer,paint,...extra});
  const roadScale=['match',['get','class'],'path',.15,'service',.3,'minor',.5,'tertiary',.6,'secondary',.8,'primary',1,'motorway',1.3,1];
  style.layers.push(
   vector('regional-landcover','fill','landcover',{'fill-color':['match',['get','class'],'wood','#193b31','grass','#294035','sand','#4e4938','ice','#647b80','#223432'],'fill-opacity':['interpolate',['linear'],['zoom'],9,0,12,.35,14,.95]}),
   vector('regional-landuse','fill','landuse',{'fill-color':['match',['get','class'],'residential','#263338','commercial','#2a353c','industrial','#2d343c','#263731'],'fill-opacity':['interpolate',['linear'],['zoom'],11,0,14,.84]}),
   vector('regional-water','fill','water',{'fill-color':'#0a2934','fill-opacity':['interpolate',['linear'],['zoom'],8,.12,12,.6,14,1]}),
   vector('regional-streams','line','waterway',{'line-color':'#2d6573','line-width':['interpolate',['linear'],['zoom'],10,.4,18,3],'line-opacity':['interpolate',['linear'],['zoom'],10,0,13,.7]},{minzoom:10}),
   vector('regional-building-footprints','fill','building',{'fill-color':'#55676d','fill-opacity':['interpolate',['linear'],['zoom'],13,0,15,.55,19,.75]},{minzoom:13}),
   vector('regional-roads-underlay','line','transportation',{'line-color':'#10252b','line-width':['interpolate',['exponential',1.4],['zoom'],9,['*',.6,roadScale],14,['*',3,roadScale],19,['*',23,roadScale]],'line-opacity':['interpolate',['linear'],['zoom'],9,0,13,.9]},{minzoom:9,layout:{'line-cap':'round','line-join':'round'}}),
   vector('regional-roads','line','transportation',{'line-color':['match',['get','class'],'motorway','#b9aa7c','trunk','#b9aa7c','primary','#a7a085','secondary','#8f998c','path','#6a8c82','#7f9290'],'line-width':['interpolate',['exponential',1.4],['zoom'],9,['*',.3,roadScale],14,['*',1.5,roadScale],19,['*',17,roadScale]],'line-opacity':['interpolate',['linear'],['zoom'],9,0,12,.7,16,.95]},{minzoom:9,layout:{'line-cap':'round','line-join':'round'}}),
  );
  if(buildings)style.layers.push(vector('regional-building-volumes','fill-extrusion','building',{'fill-extrusion-color':'#557477','fill-extrusion-height':['min',800,['to-number',['get','render_height'],0]],'fill-extrusion-base':['to-number',['get','render_min_height'],0],'fill-extrusion-opacity':['interpolate',['linear'],['zoom'],15,0,16,.9]},{minzoom:15,filter:['>', ['to-number',['get','render_height'],0],0]}));
  if(glyphs){style.glyphs=wrapUrl(glyphs);style.layers.push(vector('regional-place-names','symbol','place',{'text-color':'#ccdad0','text-halo-color':'#10242a','text-halo-width':1.2},{minzoom:7,maxzoom:16,layout:{'text-field':['coalesce',['get','name:zh'],['get','name:en'],['get','name']],'text-font':['Noto Sans Regular'],'text-size':['interpolate',['linear'],['zoom'],7,11,14,14],'text-max-width':7}}));}
 }
 if(terrain){style.sources.elevation={type:'raster-dem',tiles:[wrapUrl(REGIONAL_PROVIDERS.dem)],tileSize:256,encoding:'terrarium',maxzoom:12,attribution:'Terrain: Mapzen / Tilezen and underlying public elevation sources'};style.layers.push({id:'regional-relief',type:'hillshade',source:'elevation',maxzoom:15,paint:{'hillshade-shadow-color':'#071a23','hillshade-highlight-color':'#ced5b3','hillshade-accent-color':'#36535a','hillshade-exaggeration':.28}});style.terrain={source:'elevation',exaggeration:1};}
 return style;
}
