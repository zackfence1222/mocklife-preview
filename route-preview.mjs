// Display-only interpretation of the supplied 2D OSM archive. Rendering samples
// subdivide its existing segments; they are neither new measurements nor a
// registration of the separate local challenge scene to this centreline.
const RAD=Math.PI/180,R=6371008.8;
const finite=Number.isFinite;
const distance=(a,b)=>{const lat=(a[1]+b[1])*.5*RAD;return R*RAD*Math.hypot((b[0]-a[0])*Math.cos(lat),b[1]-a[1]);};
function coordinate(value){
 if(!Array.isArray(value)||value.length!==2||!value.every(finite)||Math.abs(value[0])>180||Math.abs(value[1])>90)throw new TypeError('归档路线需要二维经纬度');
 return [...value];
}
const campLabel=name=>({'C1':'一号营地','C2':'二号营地','C3':'三号营地','C4 · 南坳':'南坳营地'}[name]||name);

export function routePreviewFromGeoJSON(data,{maximumSegmentMetres=50}={}){
 const routes=data?.features?.filter(f=>f?.properties?.kind==='mapped-route'&&f.geometry?.type==='LineString')||[];
 if(data?.type!=='FeatureCollection'||routes.length!==1)throw new TypeError('归档路线格式不符');
 const source=routes[0],properties=source.properties;
 if(properties.geometryStatus!=='historical-mapped-not-surveyed'||properties.navigationUse!==false||properties.currentSeasonRouteVerified!==false)throw new TypeError('路线历史参照身份不符');
 const coordinates=source.geometry.coordinates.map(coordinate);
 if(coordinates.length<2||coordinates.length>10000||!finite(maximumSegmentMetres)||maximumSegmentMetres<10)throw new TypeError('归档路线采样范围不符');
 const renderCoordinates=[coordinates[0]];
 for(let i=1;i<coordinates.length;i++){
  const a=coordinates[i-1],b=coordinates[i],steps=Math.max(1,Math.ceil(distance(a,b)/maximumSegmentMetres));
  for(let step=1;step<=steps;step++)renderCoordinates.push(step===steps?b:[a[0]+(b[0]-a[0])*step/steps,a[1]+(b[1]-a[1])*step/steps]);
 }
 const pois=data.features.filter(f=>f.geometry?.type==='Point'&&['camp-poi','summit'].includes(f.properties?.kind)).map(f=>({
  id:String(f.id),osmNodeId:f.properties.osmNodeId,name:String(f.properties.name),label:campLabel(String(f.properties.name)),kind:f.properties.kind,
  coordinates:coordinate(f.geometry.coordinates),stationMetres:f.properties.projectedMappedStationMetres,
 }));
 const all=[...coordinates,...pois.map(p=>p.coordinates)],bounds={west:Math.min(...all.map(p=>p[0])),east:Math.max(...all.map(p=>p[0])),south:Math.min(...all.map(p=>p[1])),north:Math.max(...all.map(p=>p[1]))};
 return {id:properties.routeId,destinationId:properties.destinationId,reference:'historical-mapped-not-surveyed',snapshot:properties.snapshotTimestamp,sourcePointCount:coordinates.length,coordinates,renderCoordinates,pois,bounds};
}

// Fit the actual sampled relief, including independent POIs, inside the centre
// of the portrait viewport. The heading aligns this mainly east/west route with
// the long dimension. Only camera framing is authored; heights remain the DEM.
export function routeOverviewFor(route,{aspect=390/844,sampleHeight}={}){
 if(typeof sampleHeight!=='function')throw new TypeError('线路概览需要当前地形高程');
 const {bounds}=route,lon=(bounds.west+bounds.east)*.5,lat=(bounds.south+bounds.north)*.5;
 const heightAt=p=>{const height=sampleHeight(p[0],p[1]);if(!finite(height))throw new Error('线路范围的地形仍在载入');return height;};
 const samples=[...route.renderCoordinates,...route.pois.map(p=>p.coordinates)].map(p=>({x:(p[0]-lon)*R*RAD*Math.cos(lat*RAD),y:(p[1]-lat)*R*RAD,z:heightAt(p)}));
 const height=(Math.min(...samples.map(p=>p.z))+Math.max(...samples.map(p=>p.z)))*.5,ground=heightAt([lon,lat]);
 const pitch=-62,heading=90,fov=58,p=pitch*RAD,h=heading*RAD,ratio=finite(aspect)&&aspect>0?aspect:390/844;
 // Cesium's fov is horizontal for landscape, vertical for portrait.
 const tanV=Math.tan(fov*RAD*.5)/(ratio>1?ratio:1),tanH=tanV*ratio;
 let range=12000;
 for(const point of samples){
  const z=point.z-height,right=point.x*Math.cos(h)-point.y*Math.sin(h),up=-point.x*Math.sin(h)*Math.sin(p)-point.y*Math.cos(h)*Math.sin(p)+z*Math.cos(p),depth=point.x*Math.sin(h)*Math.cos(p)+point.y*Math.cos(h)*Math.cos(p)+z*Math.sin(p);
  range=Math.max(range,Math.abs(right)/(tanH*.78)-depth,Math.abs(up)/(tanV*.62)-depth);
 }
 return {lon,lat,height,range:Math.ceil(range*1.08),pitch,heading,fov,focusHeightOffset:height-ground,minimumClearance:700,duration:2.8,composition:'archived-route-overview'};
}

export function routePoiLod(route,{range,overview=false,selectedId=null}={}){
 if(!finite(range)||range>70000)return {ids:[],selectedId:null,labelBudget:0,maxMarkers:0};
 const summit=route.pois.find(p=>p.kind==='summit'),base=route.pois.find(p=>p.kind==='camp-poi'&&p.stationMetres===0),upper=route.pois.filter(p=>p.kind==='camp-poi').sort((a,b)=>(b.stationMetres||0)-(a.stationMetres||0))[0];
 const chosen=route.pois.some(p=>p.id===selectedId)?selectedId:summit?.id;
 const ids=range<10000?route.pois.map(p=>p.id):[base?.id,upper?.id,summit?.id,selectedId].filter(Boolean);
 return {ids:[...new Set(ids)],selectedId:chosen,labelBudget:selectedId?2:overview?3:1,maxMarkers:range<10000?4:3};
}
