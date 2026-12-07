import {physicalSurfaceHeight} from './passage-landform-surface.mjs?build=everest-required-passages-v1';
// One immutable geographic frame, one uniformly scaled game world.
// Height interpolation uses the same SW–NE cell diagonal as the rendered mesh.
import {planJourneyChallenges,challengeTerrainHeight,challengeSupportHeight,challengePoseAt,nearestChallengePath} from './passage-everest-journey-challenges.mjs?build=everest-required-passages-v1';
export const JOURNEY_CONTENT_VERSION='everest-south-col-landforms-v2';
export const JOURNEY_SCALE=1/50;
export const SOURCE_SHA256='bba6e3b1f44e286b37fae16aeb857ebd13bc5f69aca7334f3d7b381fd89d2650';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};

export function createSourceDEM(source){
 const n=source.size,stepX=source.width/(n-1),stepZ=source.depth/(n-1);
 if(n<2||source.heights.length!==n*n||!source.heights.every(Number.isFinite))throw Error('珠峰DEM网格不完整');
 const bounds={minX:source.minX,maxX:source.minX+source.width,minZ:source.minZ,maxZ:source.minZ+source.depth};
 function height(x,z,heights=source.heights){
  if(x<bounds.minX||x>bounds.maxX||z<bounds.minZ||z>bounds.maxZ)return null;
  const u=(x-bounds.minX)/stepX,v=(z-bounds.minZ)/stepZ,c=Math.min(n-2,Math.floor(u)),r=Math.min(n-2,Math.floor(v)),fx=u-c,fz=v-r;
  const a=heights[r*n+c],b=heights[r*n+c+1],d=heights[(r+1)*n+c],e=heights[(r+1)*n+c+1];
  return fx+fz<=1?a+fx*(b-a)+fz*(d-a):e+(1-fz)*(b-e)+(1-fx)*(d-e);
 }
 function slope(x,z){const a=height(x-1,z),b=height(x+1,z),c=height(x,z-1),d=height(x,z+1);return [a,b,c,d].includes(null)?null:Math.atan(Math.hypot((b-a)/2,(d-c)/2))*180/Math.PI;}
 return {bounds,size:n,stepX,stepZ,height,slope};
}

export function nearestJourneyRoute(route,x,z){
 let best={distance:Infinity,sourceStationM:0,gameStationM:0,position:route.points[0].slice(),segment:0,t:0};
 for(let i=1;i<route.points.length;i++){
  const a=route.points[i-1],b=route.points[i],dx=b[0]-a[0],dz=b[2]-a[2],ll=dx*dx+dz*dz;if(ll<1e-12)continue;
  const t=clamp(((x-a[0])*dx+(z-a[2])*dz)/ll,0,1),px=mix(a[0],b[0],t),pz=mix(a[2],b[2],t),distance=Math.hypot(x-px,z-pz);
  if(distance<best.distance)best={distance,sourceStationM:mix(route.sourceStations[i-1],route.sourceStations[i],t),gameStationM:mix(route.distances[i-1],route.distances[i],t),position:a.map((v,k)=>mix(v,b[k],t)),segment:i-1,t};
 }
 return best;
}
export function journeyRouteAt(route,gameStationM){
 const d=clamp(gameStationM,0,route.lengthM);let i=1;while(i<route.distances.length-1&&route.distances[i]<d)i++;
 const a=route.points[i-1],b=route.points[i],t=(d-route.distances[i-1])/(route.distances[i]-route.distances[i-1]||1);
 return {position:a.map((v,k)=>mix(v,b[k],t)),facing:Math.atan2(b[0]-a[0],b[2]-a[2]),gameStationM:d,sourceStationM:mix(route.sourceStations[i-1],route.sourceStations[i],t)};
}

/** Bake from archived source only. No real-world microterrain is inferred. */
export function bakeEverestJourney(source,{preview=null,supportPatches=[],supportTreads=[{sourceRangeM:[13000,13848.452],innerHalfWidthM:1.6,outerHalfWidthM:3.5,gradeFinalLanding:true}]}={}){
 const dem=createSourceDEM(source),first=source.route[0],last=source.route.at(-1),scale=JOURNEY_SCALE;
 const frame={originLatitude:source.originLatitude,originLongitude:source.originLongitude,sourceOrigin:{x:first[0],z:first[1],elevationM:dem.height(first[0],first[1])},scale,axis:{x:'east',y:'up',z:'south'},gameUnit:'metre',sourceUnit:'metre',uniformXYZ:true};
 const toGame=(x,elevationM,z)=>[(x-first[0])*scale,(elevationM-frame.sourceOrigin.elevationM)*scale,(z-first[1])*scale];
 const rawRoute={points:source.route.map(([x,z])=>toGame(x,dem.height(x,z),z)),sourceStations:source.route.map(p=>p[2]),distances:source.route.map(p=>p[2]*scale),lengthM:last[2]*scale,sourceLengthM:last[2]};
 const treads=supportTreads.map(t=>({...t,...(t.gradeFinalLanding?{profile:{startGameStationM:rawRoute.lengthM-7,flatFromGameStationM:rawRoute.lengthM-.8,startSourceHeightM:journeyRouteAt(rawRoute,rawRoute.lengthM-7).position[1]/scale+frame.sourceOrigin.elevationM,goalSourceHeightM:dem.height(last[0],last[1])}}:{})}));
 const challenges=planJourneyChallenges({landmarks:preview?.landmarks,route:rawRoute,nearest:nearestJourneyRoute,routeAt:journeyRouteAt,scale,sourceOrigin:frame.sourceOrigin});
 const patches=supportPatches.map(p=>({...p,kind:'authored-support',sourceLocationStatus:'game-support-not-survey'}));
 function effectiveHeight(x,z){
  const raw=dem.height(x,z);if(raw===null)return null;let y=raw;
  const gameX=(x-first[0])*scale,gameZ=(z-first[1])*scale;
  if(treads.length){const near=nearestJourneyRoute(rawRoute,gameX,gameZ);for(const tread of treads){if(near.sourceStationM<tread.sourceRangeM[0]||near.sourceStationM>tread.sourceRangeM[1])continue;const edgeFade=smooth((near.sourceStationM-tread.sourceRangeM[0])*scale/2),weight=(1-smooth((near.distance-tread.innerHalfWidthM)/(tread.outerHalfWidthM-tread.innerHalfWidthM)))*edgeFade;let target=near.position[1]/scale+frame.sourceOrigin.elevationM;if(tread.profile&&near.gameStationM>=tread.profile.startGameStationM){const p=tread.profile;target=mix(p.startSourceHeightM,p.goalSourceHeightM,clamp((near.gameStationM-p.startGameStationM)/(p.flatFromGameStationM-p.startGameStationM),0,1));}if(weight>0)y=mix(y,target,weight);}}
  for(const patch of patches){const d=Math.hypot((x-patch.sourceX)*scale,(z-patch.sourceZ)*scale),weight=1-smooth((d-patch.innerRadiusM)/(patch.outerRadiusM-patch.innerRadiusM));if(weight>0)y=mix(y,patch.sourceHeightM,weight);}
  for(const challenge of challenges)y=frame.sourceOrigin.elevationM+challengeTerrainHeight(challenge,gameX,gameZ,(y-frame.sourceOrigin.elevationM)*scale)/scale;
  return y;
 }
 const n=dem.size,positions=new Float32Array(n*n*3),uv=new Float32Array(n*n*2),indices=new Uint32Array((n-1)*(n-1)*6);let deltaMax=0,changed=0;
 for(let r=0;r<n;r++)for(let c=0;c<n;c++){
  const k=r*n+c,x=source.minX+c*dem.stepX,z=source.minZ+r*dem.stepZ,raw=source.heights[k],height=effectiveHeight(x,z),p=toGame(x,height,z);
  positions.set(p,k*3);uv.set([c/(n-1),1-r/(n-1)],k*2);const delta=Math.abs(height-raw);if(delta>.001)changed++;deltaMax=Math.max(deltaMax,delta);
 }
 for(let r=0,k=0;r<n-1;r++)for(let c=0;c<n-1;c++){const a=r*n+c,b=a+1,d=a+n,e=d+1;indices.set([a,d,b,b,d,e],k);k+=6;}
 // Query the actual triangulated support, including authored patch vertices.
 const physicalSourceHeights=Array.from({length:n*n},(_,i)=>positions[i*3+1]/scale+frame.sourceOrigin.elevationM);
 const physicalHeight=(x,z)=>dem.height(x,z,physicalSourceHeights);
 for(const c of challenges){
  const before=journeyRouteAt(rawRoute,c.gameRangeM[0]-2),after=journeyRouteAt(rawRoute,c.gameRangeM[1]+2);
  const physical=p=>[p[0],(physicalHeight(p[0]/scale+first[0],p[2]/scale+first[1])-frame.sourceOrigin.elevationM)*scale,p[2]];
  const ramp=(a,b,range)=>{const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz),forward=[dx/length,0,dz/length];return {localFrame:{origin:a,forward,right:[forward[2],0,-forward[0]],up:[0,1,0]},lengthM:length,y0:a[1],y1:b[1],widthM:1.5,points:[a,b],gameRangeM:range};};
  c.ramps=[ramp(physical(before.position),c.entryPose.position,[c.gameRangeM[0]-2,c.gameRangeM[0]]),ramp(c.exitPose.position,physical(after.position),[c.gameRangeM[1],c.gameRangeM[1]+2])];
 }
 // Densify only along the existing segments so displayed/safe poses sample the
 // actual support rather than interpolating Y over a coarse mapped waypoint.
 const points=[],sourceStations=[];
 for(let i=1;i<source.route.length;i++){
  const a=source.route[i-1],b=source.route[i],count=Math.max(1,Math.ceil((b[2]-a[2])/10));
  for(let j=0;j<count;j++){const t=j/count,x=mix(a[0],b[0],t),z=mix(a[1],b[1],t),station=mix(a[2],b[2],t)*scale,challenge=challenges.find(c=>station>=c.gameRangeM[0]&&station<=c.gameRangeM[1]),ramp=challenges.flatMap(c=>c.ramps).find(r=>station>=r.gameRangeM[0]&&station<=r.gameRangeM[1]);points.push(challenge?challengePoseAt(challenge,(station-challenge.gameRangeM[0])/(challenge.gameRangeM[1]-challenge.gameRangeM[0])).position:ramp?ramp.points[0].map((v,k)=>mix(v,ramp.points[1][k],(station-ramp.gameRangeM[0])/(ramp.gameRangeM[1]-ramp.gameRangeM[0]))):toGame(x,physicalHeight(x,z),z));sourceStations.push(mix(a[2],b[2],t));}
 }
 points.push(toGame(last[0],physicalHeight(last[0],last[1]),last[1]));sourceStations.push(last[2]);
 const route={...rawRoute,points,identity:'historical-index-with-declared-game-challenge-support',sourceLocationStatus:'archived-map-line-with-illustrative-challenges',sourceStations,distances:sourceStations.map(s=>s*scale),sourcePointCount:source.route.length,densified:true,stationMeaning:'source horizontal map station times 1:50; actual travel and challenge path lengths are separate',sourceCenterline:rawRoute.points};
 route.length3dM=route.points.reduce((sum,p,i)=>i?sum+Math.hypot(...p.map((v,k)=>v-route.points[i-1][k])):0,0);
 const camps=source.camps.map((p,i)=>{
  const game=toGame(p.x,dem.height(p.x,p.z),p.z),nearest=nearestJourneyRoute(rawRoute,game[0],game[2]),wall=challenges.find(c=>c.kind==='wall'&&nearest.gameStationM>=c.gameRangeM[0]&&nearest.gameStationM<=c.gameRangeM[1]),anchorStation=wall?wall.gameRangeM[1]+.8:nearest.gameStationM,anchor=journeyRouteAt(route,anchorStation);
  const x=anchor.position[0]/scale+first[0],z=anchor.position[2]/scale+first[1],gx=(physicalHeight(x+1,z)-physicalHeight(x-1,z))/2,gz=(physicalHeight(x,z+1)-physicalHeight(x,z-1))/2,standingSlopeDegrees=Math.atan(Math.hypot(gx,gz))*180/Math.PI;
  return {id:p.id,name:p.name,kind:i===source.camps.length-1?'summit':'camp',sourcePOI:{x:p.x,z:p.z,taggedElevationM:p.elevation,demElevationM:dem.height(p.x,p.z)},sourceOffsetM:nearest.distance/scale,sourceStationM:nearest.sourceStationM,sourceAnchorStationM:anchorStation/scale,gameStationM:anchorStation,position:anchor.position,facing:anchor.facing,arrivalRadiusM:i===source.camps.length-1?1:1.5,standingSlopeDegrees,supportStatus:standingSlopeDegrees>25?'steep-dem-checkpoint':'game-standing-support',anchorStatus:'game-route-anchor-not-surveyed-camp-entrance'};
 });
 const sections=camps.slice(0,-1).map((p,i)=>({id:['bc-c1','c1-c2','c2-c3','c3-c4','c4-summit'][i],fromId:p.id,toId:camps[i+1].id,sourceRangeM:[p.sourceStationM,camps[i+1].sourceStationM],gameRangeM:[p.gameStationM,camps[i+1].gameStationM],geometryStatus:'dem-with-declared-simulated-support',traversal:'bidirectional'}));
 const samples=[];for(let d=0;d<=route.lengthM;d+=.2){const p=journeyRouteAt(rawRoute,d).position,x=p[0]/scale+first[0],z=p[2]/scale+first[1],slope=dem.slope(x,z);if(slope===null)throw Error('历史路线超出DEM覆盖');samples.push({sourceStationM:d/scale,slopeDegrees:slope});}
 const unsafe=samples.filter(p=>p.slopeDegrees>48);
 const bounds={minX:(source.minX-first[0])*scale,maxX:(source.minX+source.width-first[0])*scale,minZ:(source.minZ-first[1])*scale,maxZ:(source.minZ+source.depth-first[1])*scale};
 const manifest={schemaVersion:1,contentVersion:JOURNEY_CONTENT_VERSION,routeId:'everest-south-col',variantId:'osm-archive-2026-10-01',sourceSha256:SOURCE_SHA256,frame,route,camps,sections,challenges,spawn:route.points[0],terrain:{size:n,bounds,sourceStepM:[dem.stepX,dem.stepZ],gameStepM:[dem.stepX*scale,dem.stepZ*scale],vertices:n*n,triangles:indices.length/3,positionsUrl:'everest-journey.positions.bin',indicesUrl:'everest-journey.indices.bin',supportPatches:patches,supportTreads:treads.map(t=>({...t,kind:'authored-walking-support',sourceLocationStatus:'game-support-not-survey'})),modifiedVertices:changed,maxSupportChangeSourceM:deltaMax},audit:{routeSamples:samples.length,outsideDEM:0,maxSourceSlopeDegrees:Math.max(...samples.map(p=>p.slopeDegrees)),over48Samples:unsafe.length,over48SourceStations:unsafe.map(p=>p.sourceStationM)},sourceAttribution:'Elevation: Mapzen / USGS / NASA. Historical route: © OpenStreetMap contributors, ODbL 1.0. Historical imagery: Copernicus / CNES / ISA; see everest-source.md.',limitations:['Uniform 1:50 game exercise, not real-world distance or navigation.','DEM and tagged summit altitude are separate.','DEM cannot identify crevasses, ropes or safe climbing microterrain.','Camps and challenge anchors are game locations; historical source POIs remain unchanged.']};
 return {manifest,positions,indices,uv};
}

/** Public read-only queries use baked physical vertices, never a rail gate. */
export function createJourneyQueries(manifest,source,positions){
 const dem=createSourceDEM(source),{frame,route,terrain}=manifest,scale=frame.scale,o=frame.sourceOrigin,n=terrain.size;
 const physical=Array.from({length:n*n},(_,i)=>positions[i*3+1]/scale+o.elevationM);
 const terrainHeight=physicalSurfaceHeight(manifest,positions,(x,z)=>{const h=dem.height(x/scale+o.x,z/scale+o.z,physical);return h===null?null:(h-o.elevationM)*scale;});
 const ground=(x,z)=>{let y=terrainHeight(x,z);if(y===null)return null;for(const c of manifest.challenges){const h=challengeSupportHeight(c,x,z,terrainHeight);if(h!==null)y=Math.max(y,h);}return y;};
 const sourceAt=(x,z)=>{const sourceX=x/scale+o.x,sourceZ=z/scale+o.z,k=6371008.8*Math.PI/180;return {sourceX,sourceZ,longitude:frame.originLongitude+sourceX/(k*Math.cos(frame.originLatitude*Math.PI/180)),latitude:frame.originLatitude-sourceZ/k,demElevationM:dem.height(sourceX,sourceZ)};};
 function locate(position){
  const nearest=nearestJourneyRoute(route,position[0],position[2]),source=sourceAt(position[0],position[2]),station=nearest.gameStationM;
  const section=manifest.sections.find((s,i)=>station>=s.gameRangeM[0]&&(station<s.gameRangeM[1]||i===manifest.sections.length-1))||manifest.sections[0];
  const nearbyCamp=manifest.camps.map(p=>({...p,distanceM:Math.hypot(position[0]-p.position[0],position[2]-p.position[2]),heightDifferenceM:Math.abs(position[1]-p.position[1])})).filter(p=>p.distanceM<=p.arrivalRadiusM&&p.heightDifferenceM<1).sort((a,b)=>a.distanceM-b.distanceM)[0]||null;
  const nearbyChallenge=manifest.challenges.map(p=>({...p,distanceM:Math.hypot(position[0]-p.position[0],position[2]-p.position[2]),path:nearestChallengePath(p,position)})).filter(p=>station>=p.gameRangeM[0]-2&&station<=p.gameRangeM[1]+2&&Math.min(Math.hypot(...position.map((v,i)=>v-p.entryPose.position[i])),Math.hypot(...position.map((v,i)=>v-p.exitPose.position[i])),p.path.distanceM)<3).sort((a,b)=>a.distanceM-b.distanceM)[0]||null;
  return {...source,gameHeightM:position[1],sourceEquivalentSupportElevationM:o.elevationM+position[1]/scale,gameStationM:station,sourceStationM:nearest.sourceStationM,routeDistanceM:nearest.distance,sectionId:section.id,nearbyCamp,nearbyChallenge};
 }
 return {ground,terrainHeight,sourceAt,locate,routeAt:d=>{const c=manifest.challenges.find(c=>d>=c.gameRangeM[0]&&d<=c.gameRangeM[1]);if(c)return {...challengePoseAt(c,(d-c.gameRangeM[0])/(c.gameRangeM[1]-c.gameRangeM[0])),gameStationM:d,sourceStationM:d/scale};const pose=journeyRouteAt(route,d);pose.position[1]=ground(pose.position[0],pose.position[2]);return pose;}};
}

// Small simulated details in the shared game frame. These are not copied
// Khumbu tiles or inferred surveyed ice/camp positions. Render and collision
// read these exact same vertices.
export function createJourneyDressing(manifest,ground){
 const iceP=[],iceI=[],tentP=[],tentI=[],objects=[];
 function solid(targetP,targetI,points,triangles){const offset=targetP.length/3;points.forEach(p=>targetP.push(...p));for(let i=0;i<triangles.length;i+=3)targetI.push(triangles[i]+offset,triangles[i+2]+offset,triangles[i+1]+offset);}
 // Three uneven cross-sections within each existing ice footprint: broken
 // shoulders and a tilted crown, instead of the same four-sided flat-topped
 // block. The real terrain and route stay fixed; render and collision share
 // the resulting surface. Local ice morphology is simulated, not surveyed.
 function weatheredIce(corners,variant){
  const points=[],faces=[],ringSize=8;
  const interp=(a,b,t)=>a.map((v,j)=>v+(b[j]-v)*t);
  for(const level of [0,.52,1]){
   for(let k=0;k<4;k++){
    const j=(k+1)%4,low=corners[k],hi=corners[k+4],next=corners[j],nextHi=corners[j+4];
    const edge=[.12+(k%2)*.05,.79+(k%2)*.06];
    for(let l=0;l<2;l++){
     const along=edge[l],bottom=interp(low,next,along),top=interp(hi,nextHi,along);
     const t=level===.52?.46+.10*Math.sin(k*1.88+l*.81+variant):level;
     const p=interp(bottom,top,t);
     if(level===1)p[1]-=.08+.10*(1+Math.sin(k*2.03+variant+l));
     points.push(p);
    }
   }
  }
  for(let r=0;r<2;r++)for(let k=0;k<ringSize;k++){const i=r*ringSize+k,j=r*ringSize+(k+1)%ringSize;faces.push(i,j,j+ringSize,i,j+ringSize,i+ringSize);}
  const crown=points.slice(-ringSize).reduce((a,p)=>a.map((v,j)=>v+p[j]/ringSize),[0,0,0]);
  crown[1]=Math.max(...points.slice(-ringSize).map(p=>p[1]))+.05;
  const tip=points.push(crown)-1;
  for(let k=0;k<ringSize;k++){const j=(k+1)%ringSize;faces.push(2*ringSize+k,2*ringSize+j,tip);if(k>0&&k<ringSize-1)faces.push(0,k+1,k);}
  solid(iceP,iceI,points,faces);
 }
 let seed=0x5e3a7c21;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let station=8;station<94;station+=5.5){
  const pose=journeyRouteAt(manifest.route,station),angle=pose.facing,side=random()>.5?1:-1,offset=side*(3.5+random()*4),x=pose.position[0]+Math.cos(angle)*offset,z=pose.position[2]-Math.sin(angle)*offset;
  const bridge=manifest.challenges.find(site=>site.kind==='bridge');
  if(Math.hypot(x-bridge.position[0],z-bridge.position[2])<37)continue;
  if(manifest.camps.some(c=>Math.hypot(c.position[0]-x,c.position[2]-z)<5))continue;
  const radius=.6+random()*.8,high=.8+random()*1.4,points=[];
  if(nearestJourneyRoute(manifest.route,x,z).distance<radius+1.4)continue;
  for(let k=0;k<4;k++){const a=k*Math.PI/2+.3,px=x+Math.cos(a)*radius,pz=z+Math.sin(a)*radius,gy=ground(px,pz);points.push([px,gy-.06,pz]);}
  for(let k=0;k<4;k++){const p=points[k],lift=high*(.55+random()*.5);points.push([x+(p[0]-x)*(.55+random()*.25),p[1]+lift,z+(p[2]-z)*(.55+random()*.25)]);}
  weatheredIce(points,station*.32);objects.push({kind:'simulated-ice',position:[x,ground(x,z),z],sourceLocationStatus:'game-dressing-not-survey'});
 }
 for(const camp of manifest.camps){
  if(camp.kind==='summit'||camp.supportStatus==='steep-dem-checkpoint')continue;
  const angle=camp.facing,right=[Math.cos(angle),-Math.sin(angle)],forward=[Math.sin(angle),Math.cos(angle)];let x,z;
  for(const side of [-3,3,-4,4,-5,5]){const px=camp.position[0]+right[0]*side,pz=camp.position[2]+right[1]*side;if(nearestJourneyRoute(manifest.route,px,pz).distance>2){x=px;z=pz;break;}}
  if(x===undefined)continue;
  const point=(u,v,lift=0)=>{const px=x+right[0]*u+forward[0]*v,pz=z+right[1]*u+forward[1]*v;return [px,ground(px,pz)+lift,pz];};
  const ends=[-1,1],points=[];for(const v of ends)points.push(point(-1.1,v),point(1.1,v),point(0,v,1.15));
  solid(tentP,tentI,points,[0,1,2,3,5,4,0,2,5,0,5,3,2,1,4,2,4,5]);objects.push({kind:'simulated-tent',campId:camp.id,position:[x,ground(x,z),z],sourceLocationStatus:'game-dressing-not-survey'});
 }
 const vertices=new Float32Array(iceP.length+tentP.length);vertices.set(iceP);vertices.set(tentP,iceP.length);
 const indices=new Uint32Array(iceI.length+tentI.length);indices.set(iceI);indices.set(tentI.map(i=>i+iceP.length/3),iceI.length);
 return {ice:{vertices:new Float32Array(iceP),indices:new Uint32Array(iceI)},tents:{vertices:new Float32Array(tentP),indices:new Uint32Array(tentI)},collider:{vertices,indices},objects,identity:'simulated-near-detail-v1'};
}
