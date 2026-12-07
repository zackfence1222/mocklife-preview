import {previewImageryFor} from './preview-imagery.mjs?build=khumbu-field-30';
import {PLACE_CONTEXT} from './assets/world/places/catalog.mjs?build=v21.2-20261105-route-stories';
import {activityPreviewFor} from './activity-preview-model.mjs?build=khumbu-field-30';
import {layoutGlobeMarkers,isGlobePointDiscovered,globeLabelClear} from './globe-layout.mjs?build=v21.2-20261105-route-stories';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const radians=Math.PI/180;
export function geographicDistance(a,b){
 const dLat=(b.lat-a.lat)*radians,dLon=(b.lon-a.lon)*radians;
 const h=Math.sin(dLat/2)**2+Math.cos(a.lat*radians)*Math.cos(b.lat*radians)*Math.sin(dLon/2)**2;
 return 12742017.6*Math.asin(Math.sqrt(clamp(h,0,1)));
}

// Cesium's PerspectiveFrustum.fov spans the longer viewport dimension. A
// tilted camera's near ground is closer than its center. Keep the usual
// foreground of an automatic arrival within a modest enlargement of the
// registered raster; manual zoom remains independent of this framing rule.
export function cameraForRaster(camera,atlas,viewport={}){
 const {width,height}=viewport;
 if(!Number.isFinite(atlas?.metresPerPixel)||!(width>0&&height>0))return camera;
 const halfFov=camera.fov*Math.PI/360,tangent=Math.tan(halfFov);
 const verticalTangent=tangent*Math.min(1,height/width);
 const pitch=Math.abs(camera.pitch)*Math.PI/180;
 const foreground=1+.65*verticalTangent/Math.tan(pitch);
 const range=atlas.metresPerPixel*Math.max(width,height)*foreground/(2*tangent*1.65);
 return {...camera,range:Math.max(camera.range,Math.round(range))};
}

// The camera stays on the registered regional surface until the closer texture
// is drawn at this point. An explicit observation and a world pick use the same policy.
export function registeredArrivalCamera(placeId, camera, focus, placeAtlas, viewport) {
 if (placeId === 'everest') return camera;
 const local = placeAtlas || PLACE_CONTEXT[placeId]?.detail || PLACE_CONTEXT[placeId]?.context;
 const regional = cameraForRaster(camera, local, viewport);
 const imagery = previewImageryFor(placeId, focus);
 if (!imagery) return regional;
 const context = !imagery.primary || camera.range > imagery.primary.range * 2;
 return {...camera, arrival:{placeId, regionalRange:regional.range, context}};
}

export function worldSelectionFor(point,{bearing=0,width,height}={}) {
 const preview=activityPreviewFor(point), focus=preview.focuses[0];
 const camera=registeredArrivalCamera(point.id,preview.views[0].camera,focus,preview.atlas,{width,height});
 return {point:{...point,lat:focus.lat,lon:focus.lon},camera:{...camera,heading:Number.isFinite(camera.heading)?camera.heading:bearing},activity:preview.activity};
}

// Seconds, based on visible scale change and surface separation. This is an
// authored navigation policy, not a measured human-comfort guarantee.
export function explorationFlightSeconds({fromRange,toRange,surfaceDistance=0}={}){
 const scale=Math.abs(Math.log(Math.max(1,fromRange)/Math.max(1,toRange)));
 return clamp(.8+scale*.72+Math.sqrt(Math.max(0,surfaceDistance)/1000000)*.8,.8,9);
}

// Stable catalog anchors, never screen centroids. "X周边" is an exploration
// range around X, not an invented region/POI. Radius is a UI grouping policy.
export function catalogNeighborhoods(points,{hasPassport=false,ids=null,radiusMetres=null}={}){
 if(radiusMetres===null)return [250000,30000].flatMap(radius=>catalogNeighborhoods(points,{hasPassport,ids,radiusMetres:radius}));
 const filter=ids?new Set(ids):null;
 const eligible=points.filter(p=>isGlobePointDiscovered(p,hasPassport));
 // Distances are invariant as groups are peeled off. Compute each pair
 // once, then keep the original largest-neighborhood and stable-ID tie break.
 const neighbors=new Map(eligible.map(p=>[p.id,[p]]));
 for(let i=0;i<eligible.length;i++){
  for(let j=i+1;j<eligible.length;j++){
   const a=eligible[i],b=eligible[j];
   if(geographicDistance(a,b)<=radiusMetres){neighbors.get(a.id).push(b);neighbors.get(b.id).push(a);}
  }
 }
 const remaining=new Set(eligible.map(p=>p.id)),groups=[];
 while(remaining.size){
  let anchor=null,members=[];
  for(const candidate of eligible){
   if(!remaining.has(candidate.id))continue;
   const nearby=neighbors.get(candidate.id).filter(p=>remaining.has(p.id));
   if(nearby.length>members.length||(nearby.length===members.length&&candidate.id.localeCompare(anchor.id)<0)){
    anchor=candidate;members=nearby;
   }
  }
  for(const p of members)remaining.delete(p.id);
  const visible=members.filter(p=>!filter||filter.has(p.id));
  if(visible.length<2||!visible.some(p=>p.id===anchor.id))continue;
  const label=String(anchor.shortName||anchor.name||anchor.label||anchor.id)+'周边';
  groups.push({id:`nearby:${radiusMetres}:${anchor.id}`,anchorId:anchor.id,type:'region',neighborhood:true,radiusMetres,name:label,label,lat:anchor.lat,lon:anchor.lon,ids:visible.map(p=>p.id).sort(),range:Math.max(3000,...visible.map(p=>geographicDistance(anchor,p)*4))});
 }
 return groups;
}

// A group unfolds when its true projected member spread becomes useful. The
// 110/150px interval supplies hysteresis without retaining offscreen members.
export function isGlobalDisclosure(range,previousGlobal=false){return range>(previousGlobal?4200000:5000000);}
export function explorationDisclosure(projected,{range=0,previousGroups=[],previousGlobal=false,expandedGroups=[]}={}){
 const available=projected.filter(p=>p.visible!==false),byId=new Map(available.map(p=>[p.id,p]));
 const global=isGlobalDisclosure(range,previousGlobal);
 if(global)return {global,groups:[],points:available.filter(p=>p.selected||p.returnAnchor||p.type==='region'&&!p.neighborhood)};
 const previous=new Set(previousGroups),expanded=new Set(expandedGroups),hidden=new Set(),groups=[];
 for(const group of available.filter(p=>p.neighborhood).sort((a,b)=>b.ids.length-a.ids.length||(b.radiusMetres||0)-(a.radiusMetres||0)||a.id.localeCompare(b.id))){
  const members=group.ids.map(id=>byId.get(id)).filter(Boolean);
  if(expanded.has(group.id)||members.length<2||members.some(p=>p.selected||p.returnAnchor||hidden.has(p.id)))continue;
  const spread=Math.hypot(Math.max(...members.map(p=>p.x))-Math.min(...members.map(p=>p.x)),Math.max(...members.map(p=>p.y))-Math.min(...members.map(p=>p.y)));
  if(spread>(previous.has(group.id)?150:110))continue;
  groups.push({...group,ids:members.map(p=>p.id)});for(const p of members)hidden.add(p.id);
 }
 return {global,groups:groups.map(p=>p.id),points:[...available.filter(p=>p.type!=='region'&&!hidden.has(p.id)),...groups]};
}

export function layoutExplorationMarkers(projected,{width,height,obstacles=[],previousIds=[]}={}){
 const area=Math.max(0,width*height-obstacles.reduce((sum,r)=>sum+Math.max(0,r.width||0)*Math.max(0,r.height||0),0));
 const maxMarkers=clamp(Math.floor(area/14000),8,24),labelBudget=clamp(Math.floor(area/38000),4,10);
 // Keep visible, unoccluded prior choices first within each semantic priority.
 // layoutGlobeMarkers still owns all real-coordinate hit/label collision tests.
 const selected=projected.find(p=>p.selected&&p.visible!==false&&p.type!=='region');
 const clear=p=>globeLabelClear({left:p.x-22,top:p.y-22,width:44,height:44},{left:0,top:0,width,height},obstacles);
 const neighbors=selected&&clear(selected)?projected.filter(p=>p.visible!==false&&p.type!=='region'&&p.id!==selected.id&&Math.abs(p.x-selected.x)<44&&Math.abs(p.y-selected.y)<44&&clear(p)):[];
 const ranked=neighbors.length?projected.map(p=>p===selected?{...p,labelSecondary:`附近还有${neighbors.length}处`}:p):projected;
 const layout=layoutGlobeMarkers(ranked,{width,height,obstacles,maxMarkers,labelBudget,maxRegions:Math.max(4,labelBudget),previousIds});
 return {...layout,neighborIds:neighbors.length?[selected.id,...neighbors.map(p=>p.id).sort()]:[],budget:{maxMarkers,labelBudget}};
}
