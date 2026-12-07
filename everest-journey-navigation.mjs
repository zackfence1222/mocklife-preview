// Read-only navigation over the existing support. Passed challenge facts bound
// the route section; they never move the player or authorize a second crossing.
import {nearestJourneyRoute} from './everest-journey-geometry.mjs?build=v21.2-20261105-route-stories';
import {challengeLocal} from './everest-journey-challenges.mjs?build=v21.2-20261105-route-stories';

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const horizontal=(a,b)=>Math.hypot(b[0]-a[0],b[2]-a[2]);

// Positions are game XYZ metres; times are model active seconds. Arrival at a
// short waypoint must invalidate the plan even before .7m has been travelled.
export function shouldRefreshJourneyNavigation({position,origin,plan,contextChanged=false,activeSeconds,lastPlanSeconds,blocked=false}){
 if(!origin||contextChanged||horizontal(position,origin)>.7)return true;
 if(plan?.path?.status==='supported'&&plan.target?.walkable===true&&horizontal(position,plan.target.position)<=.45)return true;
 return blocked&&Number.isFinite(activeSeconds)&&Number.isFinite(lastPlanSeconds)&&activeSeconds-lastPlanSeconds>=.6;
}

export function createJourneyNavigation(manifest,queries,{obstructed=()=>false}={}){
 const {route,challenges,camps}=manifest;

 // A nearby bend can project behind a completed crossing. Restrict the source
 // station interval before taking the closest projection, rather than clamping
 // the result of a projection over both banks.
 function nearestInRange(position,minStation,maxStation){
  const points=[queries.routeAt(minStation).position],distances=[minStation];
  for(let i=0;i<route.points.length;i++)if(route.distances[i]>minStation&&route.distances[i]<maxStation){points.push(route.points[i]);distances.push(route.distances[i]);}
  points.push(queries.routeAt(maxStation).position);distances.push(maxStation);
  return nearestJourneyRoute({points,distances,sourceStations:distances},position[0],position[2]);
 }

 function forbidden(x,z,policy={}){
  return challenges.some(challenge=>{
   const local=challengeLocal(challenge,x,z);
   if(policy.sideGate===challenge){
    const beyond=policy.sign>0?local.v>=challenge.lengthM-.3:local.v<=.3;
    // This is a local navigation boundary, not a collider or a movement rail.
    // Once on the exit bank a suggested detour must stay on that bank.
    if(Math.abs(local.u)<6&&!beyond)return true;
   }
   if(local.v<=-.35||local.v>=challenge.lengthM+.35||Math.abs(local.u)>=Math.max(2.1,challenge.widthM/2+.4))return false;
   // Completion occurs at the real foot pose within .22m of the terminal node.
   // Permit only that terminal .3m and its ramp throat to be walked out of.
   return !(policy.exitGate===challenge&&Math.abs(local.u)<=challenge.widthM/2+.25&&
    (policy.sign>0?local.v>=challenge.lengthM-.3:local.v<=.3));
  });
 }

 function segment(a,b,policy={}){
  const length=horizontal(a,b),count=Math.max(1,Math.ceil(length/.35));
  const right=length?[-(b[2]-a[2])/length,(b[0]-a[0])/length]:[1,0];let previous=null;
  for(let i=0;i<=count;i++){
   const t=i/count,x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t;
   if(forbidden(x,z,policy))return false;
   const heights=[-.25,0,.25].map(offset=>queries.ground(x+right[0]*offset,z+right[1]*offset));
   if(heights.some(height=>height===null||!Number.isFinite(height)))return false;
   const exitPoint=policy.exitGate?(policy.sign>0?policy.exitGate.exitPose:policy.exitGate.entryPose).position:null;
   // At the joined deck/ramp corner one shoulder probe can overhang while the
   // capsule has real contact on the other two. Limit this to the terminal
   // .3m; ordinary snow paths still require the full sampled support width.
   const terminalContact=exitPoint&&horizontal([x,heights[1],z],exitPoint)<=.3&&heights.filter(height=>Math.abs(height-heights[1])<=.38).length>=2;
   if(Math.max(...heights)-Math.min(...heights)>.38&&!terminalContact)return false;
   if(previous!==null&&Math.abs(heights[1]-previous)>Math.max(.08,length/count*.78))return false;
   previous=heights[1];
  }
  return !obstructed(a,b);
 }

 function supportedPath(start,goal,policy={}){
  if(Math.abs(start[1]-(queries.ground(start[0],start[2])??Infinity))>1.1)return null;
  if(segment(start,goal,policy))return [start.slice(),goal.slice()];
  const step=.8,radius=Math.min(48,Math.max(10,horizontal(start,goal)+6));
  const size=Math.ceil(radius*2/step)+1,minX=start[0]-radius,minZ=start[2]-radius,cache=new Map();
  const key=(x,z)=>z*size+x;
  const point=(x,z)=>{
   const id=key(x,z);
   if(!cache.has(id)){
    const px=minX+x*step,pz=minZ+z*step,height=queries.ground(px,pz);
    cache.set(id,height===null||!Number.isFinite(height)||forbidden(px,pz,policy)?null:[px,height,pz]);
   }
   return cache.get(id);
  };
  const sx=Math.round(radius/step),sz=sx,first=point(sx,sz);
  if(!first||!segment(start,first,policy))return null;
  const open=[{x:sx,z:sz,cost:0,score:0}],costs=new Map([[key(sx,sz),0]]),parents=new Map();
  let found=null,expanded=0;
  while(open.length&&expanded++<3500){
   let best=0;for(let i=1;i<open.length;i++)if(open[i].score<open[best].score)best=i;
   const node=open.splice(best,1)[0],id=key(node.x,node.z),p=point(node.x,node.z);
   if(node.cost!==costs.get(id))continue;
   if(horizontal(p,goal)<1.3&&segment(p,goal,policy)){found=id;break;}
   for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
    const x=node.x+dx,z=node.z+dz;if(x<0||z<0||x>=size||z>=size)continue;
    const q=point(x,z);if(!q||!segment(p,q,policy))continue;
    const next=key(x,z),cost=node.cost+Math.hypot(...q.map((value,i)=>value-p[i]));
    if(cost>=(costs.get(next)??Infinity))continue;
    costs.set(next,cost);parents.set(next,id);open.push({x,z,cost,score:cost+horizontal(q,goal)});
   }
  }
  if(found===null)return null;
  const path=[goal.slice()];for(let id=found;id!==undefined;id=parents.get(id))path.push(point(id%size,Math.floor(id/size)));
  path.push(start.slice());path.reverse();
  const simple=[path[0]];
  for(let i=0;i<path.length-1;){let j=path.length-1;while(j>i+1&&!segment(path[i],path[j],policy))j--;simple.push(path[j]);i=j;}
  return simple;
 }

 function exitConnection(position,challenge,sign){
  if(!challenge)return null;
  const ramp=challenge.ramps?.[sign>0?1:0];if(!ramp)return null;
  const endpoint=(sign>0?challenge.exitPose:challenge.entryPose).position;
  const goal=ramp.points[sign>0?1:0],local=challengeLocal(challenge,position[0],position[2]);
  const rampLocal=challengeLocal(ramp,position[0],position[2]);
  const terminal=sign>0?local.v>=challenge.lengthM-.3&&local.v<=challenge.lengthM+.45:local.v>=-.45&&local.v<=.3;
  const onTerminal=terminal&&Math.abs(local.u)<=challenge.widthM/2;
  const onRamp=rampLocal.v>=-.15&&rampLocal.v<=ramp.lengthM+.15&&Math.abs(rampLocal.u)<=ramp.widthM/2-.22;
  const leftRamp=sign>0?rampLocal.v>=ramp.lengthM-.4:rampLocal.v<=.4;
  if((!onTerminal&&!onRamp)||leftRamp||Math.abs(position[1]-(queries.ground(position[0],position[2])??Infinity))>.6)return null;
  const policy={sign,exitGate:challenge,sideGate:challenge};
  const beforeEndpoint=sign>0?local.v<challenge.lengthM+.04:local.v>-.04;
  const direct=[position.slice(),goal.slice()],points=[position.slice(),...(beforeEndpoint?[endpoint.slice()]:[]),goal.slice()];
  return {goal,policy,path:segment(position,goal,policy)?direct:points.every((point,i)=>!i||segment(points[i-1],point,policy))?points:null};
 }

 /** position is the actual foot XYZ in game metres. Context contains only
  * model-owned direction/challenge facts and is safe to recreate after restore.
  * gameStationM is the projection in the remaining navigation section;
  * geometricGameStationM preserves the unrestricted observation for diagnosis.
  * A supported result is a conservative surface query, not a traversal claim. */
 function plan(position,context={}){
  const direction=context.direction==='returning'?'returning':'outbound',sign=direction==='returning'?-1:1;
  const geometric=nearestJourneyRoute(route,position[0],position[2]),passed=new Set(context.passedChallenges||[]);
  const completed=challenges.filter(challenge=>passed.has(challenge.id+'/'+direction)).sort((a,b)=>sign*(b.gameStationM-a.gameStationM));
  const lastCompleted=completed[0];
  const progressBoundary=lastCompleted?(sign>0?lastCompleted.gameRangeM[1]:lastCompleted.gameRangeM[0]):(sign>0?0:route.lengthM);
  const initial=nearestInRange(position,sign>0?progressBoundary:0,sign>0?route.lengthM:progressBoundary);
  const camp=direction==='returning'?[...camps].reverse().find(c=>c.gameStationM<initial.gameStationM-.8)||camps[0]:camps.find(c=>c.gameStationM>initial.gameStationM+.8)||camps.at(-1);
  const destination={id:camp.id,name:camp.name,position:camp.position};
  if(context.challengeId){
   const active=challenges.find(challenge=>challenge.id===context.challengeId);
   return {direction,offRouteM:initial.distance,gameStationM:initial.gameStationM,destination,target:active?{kind:'challenge-active',label:active.name,position:position.slice(),walkable:false,challengeId:active.id}:null,path:{status:'challenge-active',points:[],reason:'使用当前地形动作，不提供跨越指令'}};
  }
  const gates=challenges.filter(challenge=>!passed.has(challenge.id+'/'+direction)&&
   (sign>0?challenge.gameRangeM[0]<=camp.gameStationM:passed.has(challenge.id+'/outbound')||challenge.gameRangeM[0]<=initial.gameStationM+.5&&challenge.gameRangeM[1]>=camp.gameStationM))
   .sort((a,b)=>sign*(a.gameStationM-b.gameStationM));
  const gate=gates[0],gateStation=gate?(sign>0?gate.gameRangeM[0]-.8:gate.gameRangeM[1]+.8):null;
  const minStation=sign>0?progressBoundary:gateStation??0,maxStation=sign>0?gateStation??route.lengthM:progressBoundary;
  const validRange=minStation<=maxStation;
  const near=validRange?nearestInRange(position,minStation,maxStation):initial,station=near.gameStationM,offRouteM=near.distance;
  const local=lastCompleted?challengeLocal(lastCompleted,position[0],position[2]):null;
  const onExitBank=local&&(sign>0?local.v>=lastCompleted.lengthM-.3:local.v<=.3)&&horizontal(position,(sign>0?lastCompleted.exitPose:lastCompleted.entryPose).position)<12;
  const policy={sign,sideGate:onExitBank?lastCompleted:null};
  const exit=exitConnection(position,lastCompleted,sign);
  let goal,kind,label,path;
  if(exit){
   goal=exit.goal;kind='challenge-exit';label=sign>0?'沿出口离开':'沿入口返回';path=exit.path;
  }else{
   let next=offRouteM>1.35?station:clamp(station+sign*6,minStation,maxStation);
   goal=queries.routeAt(next).position;
   kind=offRouteM>1.35?'rejoin-route':gate&&Math.abs(next-gateStation)<.01?'challenge-entry':'route-ahead';
   label=kind==='rejoin-route'?'回到路线':kind==='challenge-entry'?`${gate.name}·${sign>0?'上行':'返回'}入口`:sign>0?'前方路点':'返程路点';
   path=validRange?supportedPath(position,goal,policy):null;
   // Prefer travel direction and stay between the completed exit and the next
   // pending entrance. A fallback must never reopen a completed crossing.
   if(!path&&validRange&&kind==='rejoin-route')for(const shift of [3,6,10,-3,-6,-10]){
    const candidateStation=clamp(station+shift*sign,minStation,maxStation);
    if(Math.abs(candidateStation-next)<.01)continue;
    const candidate=queries.routeAt(candidateStation).position,candidatePath=supportedPath(position,candidate,policy);
    if(candidatePath){goal=candidate;path=candidatePath;break;}
   }
  }
  const waypoint=path?.[1]||goal;
  return {direction,offRouteM,gameStationM:station,geometricGameStationM:geometric.gameStationM,routeRangeM:[minStation,maxStation],destination,
   target:{kind,label,position:waypoint.slice(),routePosition:goal.slice(),gameStationM:nearestJourneyRoute(route,goal[0],goal[2]).gameStationM,distanceM:horizontal(position,waypoint),walkable:!!path,challengeId:kind==='challenge-entry'?gate.id:kind==='challenge-exit'?lastCompleted.id:null},
   path:{status:path?'supported':'unavailable',points:path||[],lengthM:path?path.reduce((sum,point,i)=>i?sum+Math.hypot(...point.map((value,k)=>value-path[i-1][k])):0,0):null,traversalVerified:false,reason:path?'在现有支持面上的保守连接；不是现实导航':'未确认可走连接；查看已走路径或返回最近路旗，勿按直线跨越'}};
 }
 return {plan,segmentSupported:segment};
}
