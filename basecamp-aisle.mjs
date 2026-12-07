// The compass and the close map follow the same walkable bends. Everything here
// is a suggestion to the walker. Steering and the camera stay under player input.
import {findCampDetour} from './basecamp-detour.mjs';
export function createCampAisleGuide(frame,route,occupied){
 // Cover the actual moraine approach on both legs. Retain the named flag at 74 m.
 const approachEnd=164, samples=[];
 for(let station=0;station<=approachEnd;station+=4){const p=route.at(station);samples.push(frame.local(p.x,p.z));}
 const xs=samples.map(p=>p[0]),zs=samples.map(p=>p[1]);
 const minX=Math.floor(Math.min(-39,...xs.map(x=>x-18))),maxX=Math.ceil(Math.max(39,...xs.map(x=>x+18)));
 const minZ=Math.floor(Math.min(-59,...zs.map(z=>z-18))),maxZ=Math.ceil(Math.max(34,...zs.map(z=>z+18)));
 const width=maxX-minX+1,depth=maxZ-minZ+1,total=width*depth;
 const exit=route.at(74),outer=route.at(approachEnd),entry=route.at(0),dirs=[[-1,0],[0,-1],[1,0],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
 let cells=null;const fields=new Map();let cache=null,path=null,joinStation=null;
 const crumbs=[];
 const id=(x,z)=>(z-minZ)*width+x-minX;
 const inside=(x,z)=>x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ;
 function free(x,z){
  if(!inside(x,z))return false;
  const k=id(x,z);
  if(!cells[k]){
   const [wx,wz]=frame.world(x,z);
   // A clear footprint on the steep back of the moraine still may be impassable.
   // Sample the same local relief as the capsule. Leave clearance below its 48° ascent limit.
   const y=frame.walkingHeight(x,z),span=.6;
   const steep=[[span,0],[-span,0],[0,span],[0,-span]].some(([dx,dz])=>Math.abs(frame.walkingHeight(x+dx,z+dz)-y)>.45);
   cells[k]=steep||occupied(wx,wz)||occupied(wx+.26,wz)||occupied(wx-.26,wz)||occupied(wx,wz+.26)||occupied(wx,wz-.26)?1:2;
  }
  return cells[k]===2;
 }
 function visible(x,z,gx,gz){
  const dx=gx-x,dz=gz-z,length=Math.hypot(dx,dz);
  if(length<.12)return false;
  const n=Math.ceil(length/.18),sideX=-dz/length,sideZ=dx/length;
  // A raster cell may be clear even when the segment cuts a rotated tent
  // corner. Sweep the true segment, widening from the walker outwards so a
  // walker already next to a tent can receive a direction away from it.
  for(let along=.02;along<Math.min(.2,length);along+=.035){
   const [wx,wz]=frame.world(x+dx*along/length,z+dz*along/length);
   if(occupied(wx,wz))return false;
  }
  let previousY=frame.walkingHeight(x,z);
  for(let j=1;j<=n;j++){
   const t=j/n,ax=x+dx*t,az=z+dz*t;
   // The terrain under this straight leg need not match the nearest metre-grid
   // cell. A few centimetres of ordinary capsule drift must not erase a bend.
   const y=frame.walkingHeight(ax,az);
   if(!Number.isFinite(y)||y-previousY>length/n*1.05+.012)return false;
   previousY=y;
   const margin=Math.min(.36,length*t*.48);
   for(const offset of [0,margin,-margin]){
    const [wx,wz]=frame.world(ax+sideX*offset,az+sideZ*offset);
    if(occupied(wx,wz))return false;
   }
  }
  return true;
 }
 function field(key){
  if(fields.has(key))return fields.get(key);
  if(!cells)cells=new Uint8Array(total);
  const dest=key===0?entry:key===1?exit:outer,[fx,fz]=frame.local(dest.x,dest.z);
  const ox=Math.round(fx),oz=Math.round(fz),distance=new Int16Array(total).fill(-1);
  if(!free(ox,oz))return null;
  const q=new Int32Array(total),next=new Int32Array(total).fill(-1);let first=0,last=1;q[0]=id(ox,oz);distance[q[0]]=0;
  while(first<last){
   const k=q[first++],x=k%width+minX,z=Math.floor(k/width)+minZ;
   for(const [dx,dz] of dirs){
    const a=x+dx,b=z+dz;if(!inside(a,b))continue;const i=id(a,b);
    if(distance[i]>=0||!free(a,b)||(dx&&dz&&(!free(x,b)||!free(a,z))))continue;
    distance[i]=distance[k]+1;next[i]=k;q[last++]=i;
   }
  }
  const result={distance,next};fields.set(key,result);return result;
 }
 // Find an accessible entry to the field, including saves partway outside the
 // usual aisle. A field cell never becomes a compass target until the sweep from
 // the player's actual position has been checked.
 function choosePath(lx,lz,key,goal){
  const graph=field(key);if(!graph)return null;
  const ix=Math.round(lx),iz=Math.round(lz),[gx,gz]=frame.local(goal.x,goal.z);
  const start=[lx,lz],end=[gx,gz];
  if(Math.hypot(gx-lx,gz-lz)<.12||visible(lx,lz,gx,gz))return [start,end];
  let best=-1,score=Infinity;
  for(let z=iz-5;z<=iz+5;z++)for(let x=ix-5;x<=ix+5;x++){
   const span=Math.hypot(x-lx,z-lz);if(span>5.3||!inside(x,z))continue;
   const k=id(x,z),cost=graph.distance[k];if(cost<0)continue;
   const merit=cost+Math.abs(x-1)*.045-span*.017;
   if(merit<score&&visible(lx,lz,x,z)){score=merit;best=k;}
  }
  if(best<0)return null;
  const chain=[];
  for(let k=best;k>=0;k=graph.next[k])chain.push([k%width+minX,Math.floor(k/width)+minZ]);
  if(Math.hypot(chain.at(-1)[0]-gx,chain.at(-1)[1]-gz)>.12)chain.push(end);
  const stops=[start];let first=0;
  while(first<chain.length){
   const [x,z]=stops.at(-1);let chosen=-1;
   for(let i=first;i<chain.length;i++){
    const [xx,zz]=chain[i];
    // A sight line can reopen beyond a blocked near vertex. Limit work to
    // twenty metres, well past the player's next turn on the close map.
    if(Math.hypot(xx-x,zz-z)>20)break;
    if(visible(x,z,xx,zz))chosen=i;
   }
   if(chosen<0)return null;
   stops.push(chain[chosen]);first=chosen+1;
  }
  return stops;
 }
 function distanceFromLeg(x,z,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
 }
 function nextClearFootstep(here,dest){
  const yaw=Math.atan2(dest[0]-here[0],dest[1]-here[1]);
  // Extremely narrow openings can fall between even the fine search nodes.
  // Offer only a step that was swept from the exact feet, then plan again there.
  for(const reach of [2.4,1.2,.6,.3])for(let i=0;i<=24;i++){
   const turn=(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12,a=yaw+turn;
   const q=[here[0]+reach*Math.sin(a),here[1]+reach*Math.cos(a)];
   if(visible(...here,...q))return q;
  }
  return null;
 }
 return (p,station,across,back,refresh=false,accessibleStation=station)=>{
  const [lx,lz]=frame.local(p[0],p[2]),here=[lx,lz],previous=crumbs.at(-1);
  const walked=previous?Math.hypot(lx-previous[0],lz-previous[1]):Infinity;
  if(walked>4)crumbs.length=0;
  if(walked>.8){crumbs.push(here);if(crumbs.length>160)crumbs.shift();}
  const near=station<approachEnd-2&&Math.hypot(p[0]-entry.x,p[2]-entry.z)<190;
  const detached=!near&&across>(joinStation==null?9:4);
  if(!near&&!detached){path=null;cache=null;joinStation=null;return null;}
  if(detached&&(joinStation==null||Math.abs(joinStation-accessibleStation)>25))joinStation=accessibleStation;
  if(near)joinStation=null;
  const key=detached?'join/'+joinStation:back?0:station<72?1:2;
  if(!refresh&&cache&&cache.key===key&&Math.hypot(p[0]-cache.x,p[2]-cache.z)<(cache.result.narrow ? .12 : .45)
      &&(!cache.retryAt||performance.now()<cache.retryAt))return cache.result;
  const goal=detached?route.at(joinStation):key===0?entry:key===1?exit:outer;
  const dest=frame.local(goal.x,goal.z);
  let atBlockedCorner=false;
  if(path?.key===key){
   const stops=path.stops;
   // A corner is passed only once the next straight leg clears the same
   // footprint. This keeps the painted bend steady while the walker approaches.
   while(stops.length>2&&Math.hypot(lx-stops[1][0],lz-stops[1][1])<2&&visible(lx,lz,...stops[2]))stops.shift();
   const toCorner=Math.hypot(lx-stops[1][0],lz-stops[1][1]);
   atBlockedCorner=stops.length>2&&toCorner<.85;
   if(atBlockedCorner||!path.complete&&stops.length===2&&toCorner<2.5
      ||distanceFromLeg(lx,lz,stops[0],stops[1])>1.4
      ||toCorner>.25&&!visible(lx,lz,...stops[1]))path=null;
  }
  if(!path||path.key!==key){
   path=null;
   const aisle=!atBlockedCorner&&!detached&&inside(Math.round(lx),Math.round(lz))&&choosePath(lx,lz,key,goal);
   if(aisle)path={key,stops:aisle,complete:true};
   else{
    const span=Math.hypot(dest[0]-lx,dest[1]-lz),ratio=Math.min(1,50/(span||1));
    const leg=[lx+(dest[0]-lx)*ratio,lz+(dest[1]-lz)*ratio];
    let detour=findCampDetour(here,leg,visible);
    if(!detour)detour=findCampDetour(here,leg,visible,{step:.45,padding:8,maxNodes:1800});
    if(detour)path={key,stops:detour.stops,complete:detour.complete&&ratio===1};
    else{
     // In a narrow gap that has just been blocked by the moving rope party,
     // the approach footprint remains a measured way back out.
     const last=crumbs.slice(0,-1).reverse().find(q=>Math.hypot(lx-q[0],lz-q[1])>=1&&visible(lx,lz,...q));
     const step=last||nextClearFootstep(here,dest);
     if(step)path={key,stops:[here,step],complete:false,narrow:true};
    }
    if(!path){
     // If another body currently seals the only opening, retry while standing
     // still. Do not aim through the obstruction to a distant destination.
     const place={x:p[0],z:p[2]},result={points:[place,place],bearing:cache?.result.bearing??0,
      walkM:0,endStation:station,goalStation:station,complete:true,mode:detached?'rejoin':'camp',label:'留步观察通道',narrow:true,waiting:true};
     cache={key,x:p[0],z:p[2],result,retryAt:performance.now()+600};return result;
    }
   }
  }
  const points=[{x:p[0],z:p[2]}];let walkM=0;
  for(const stop of path.stops.slice(1)){
   const [x,z]=frame.world(...stop),last=points.at(-1);walkM+=Math.hypot(x-last.x,z-last.z);points.push({x,z});
  }
  const target=points[1],end=points.at(-1),endStation=detached?joinStation:key===0?0:key===1?74:approachEnd;
  if(!path.complete)walkM+=Math.hypot(goal.x-end.x,goal.z-end.z);
  const result={bearing:Math.atan2(target.x-p[0],target.z-p[2]),points,walkM,endStation,goalStation:endStation,
   complete:path.complete,narrow:path.narrow,mode:detached?'rejoin':'camp',label:detached?'接回沿山步道':key===0?'大本营':key===1?'营地外的路旗':'营外步道'};
  cache={key,x:p[0],z:p[2],result};return result;
 };
}
