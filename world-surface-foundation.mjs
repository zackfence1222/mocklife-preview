// Match the orbit atlas on the globe's terrain even while the height mesh is
// still coarse. All rectangles are pixel edges of the SAME 32K NASA mosaic.
import {presentedRasterLevel} from './world-imagery.mjs?build=field-trail-atlas-1';

export function createSurfaceFoundation(C, viewer, base, assetBase) {
 const scene=viewer.scene, layers=viewer.imageryLayers;
 const entries=new Map();
 const samplePoints=[[.5,.5],[.22,.24],[.78,.24],[.22,.76],[.78,.76],[.5,.84]];
 let samples=[], lastPose=null, closeBypass=false;
 function lookup(lon,lat){
  const x=Math.floor(((lon+180)%360+360)%360/11.25);
  const y=Math.max(0,Math.min(15,Math.floor((90-lat)/11.25)));
  return cellAt(2,x,y);
 }
 function cellAt(z,x,y){return {z,x,y,key:z+'/'+x+'/'+y};}
 function parent(cell){return cellAt(cell.z-1,cell.x>>1,cell.y>>1);}
 function add(cell){
  const size=45/(2**cell.z),west=-180+cell.x*size,north=90-cell.y*size;
  const rectangle=C.Rectangle.fromDegrees(west,north-size,west+size,north);
  const provider=new C.UrlTemplateImageryProvider({
   url:new URL('world/orbital-imagery/'+cell.key+'.webp?build=surface-63',assetBase).href,
   rectangle,tilingScheme:new C.GeographicTilingScheme({rectangle,numberOfLevelZeroTilesX:1,numberOfLevelZeroTilesY:1}),
   maximumLevel:0,tileWidth:1024,tileHeight:1024,hasAlphaChannel:false,enablePickFeatures:false
  });
  const layer=layers.addImageryProvider(provider,layers.indexOf(base)+1);
  layer.brightness=base.brightness;
  const entry={layer,failed:false};
  provider.errorEvent.addEventListener(e=>{e.retry=(e.timesRetried??0)<1;if(!e.retry){entry.failed=true;lastPose=null;scene.requestRender();}});
  entries.set(cell.key,entry);
 }
 function clear(){
  for(const e of entries.values())layers.remove(e.layer,true);
  entries.clear();lastPose=null;samples=[];
 }
 function update(range,enabled){
  if(!enabled||range>10000000){
   closeBypass=false;
   if(entries.size||samples.length)clear();
   return;
  }
  // Keep 1.22 km/px z=2 local foundation tiles active below 160 km so neither online transitions
  // nor offline non-survey views ever drop backward to the 2.44 km/px global base mosaic!
  closeBypass=Boolean(range<160000);
  const cam=viewer.camera, w=viewer.canvas.clientWidth,h=viewer.canvas.clientHeight;
  // Moving a few screen pixels never changes which 11.25° photographs are
  // needed. Do the five cheap ellipsoid intersections only when pose changes.
  const stamp=[w,h,...[0,1,2,4,5,6,12,13,14].map(i=>cam.viewMatrix[i])].join('|');
  if(stamp!==lastPose){
   lastPose=stamp;samples=[];
   const wanted=new Set();
   for(const [x,y] of samplePoints){
    const hit=cam.pickEllipsoid(new C.Cartesian2(w*x,h*y),C.Ellipsoid.WGS84);
    if(!hit)continue;
    const cart=C.Ellipsoid.WGS84.cartesianToCartographic(hit);
    const point={lon:C.Math.toDegrees(cart.longitude),lat:C.Math.toDegrees(cart.latitude)};
    if(Math.abs(point.lat)>84.9)continue; // the permanent polar photo owns that strip
    let cell=lookup(point.lon,point.lat);
    while(true){
     wanted.add(cell.key);if(!entries.has(cell.key))add(cell);
     if(!entries.get(cell.key).failed||cell.z===0)break;
     cell=parent(cell);
    }
    samples.push({point,cell});
   }
   for(const [key,e] of entries)if(!wanted.has(key)){layers.remove(e.layer,true);entries.delete(key);}
  }
 }
 // Evaluate after terrain draw commands have bound the image at each sample.
 function coverage(required){
  if(!samples.length)return {ready:closeBypass||lastPose!==null,width:closeBypass?32768:0};
  let width=Infinity,ready=true;
  for(const {point,cell} of samples){
   const e=entries.get(cell.key),levelWidth=8192*(2**cell.z);
   const local=e&&presentedRasterLevel(C,viewer,e.layer,point)!==null;
   const underlying=local?null:presentedRasterLevel(C,viewer,base,point);
   const drawn=local?levelWidth:underlying===null?0:2048*2**underlying;
   // A failed child falls back only at this location. Its parent must
   // actually be drawn; other samples still owe their original resolution.
   const needed=Math.min(required,e?.failed?2048:levelWidth);
   if(drawn<needed)ready=false;
   width=Math.min(width,drawn);
  }
  return {ready,width};
 }
 return {update,coverage,clear};
}
