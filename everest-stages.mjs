import {advanceLegs, walkingEnvelope} from './traverse-pace.mjs?build=khumbu-stride-31';
import {conditions, followBody} from './traverse-rules.mjs?build=khumbu-field-30';

// Only local approaches are playable. Connections elapse on the route map, not on the odometer.
export const stageSaveKey = 'mocklife-everest-local-stages-v1';
export const stages = Object.freeze([
  {id:'camp', name:'大本营', station:'base', radius:110, gate:null, approach:0},
  {id:'icefall', name:'昆布梯桥', station:'bridge-start', radius:54, gate:'icefall', approach:7.4},
  {id:'wall', name:'洛子壁脚', station:'face-foot', radius:78, gate:'face', approach:8.6}
]);
export const selectedGate = session => stages.find(a=>a.id===session.stageId)?.gate ?? null;

export function createStageRoute(trip){
  const {g,rules}=trip;
  const locations=stages.map(def=>{
    const site=g.stations.find(p=>p.id===def.station);
    const gate=def.gate ? rules.gates.find(p=>p.id===def.gate) : null;
    if(!site || (def.gate && !gate)) throw Error('分段路线缺少现场落点');
    const start=rules.at(gate?.startM ?? site.stationM),end=rules.at(gate?.endM ?? site.stationM);
    const dx=end.x-start.x,dz=end.z-start.z,len=Math.hypot(dx,dz);
    const spot=gate?{x:start.x-dx/len*def.approach,z:start.z-dz/len*def.approach}:start;
    return {...def,start,end,spot,gateInfo:gate,stationM:site.stationM,
      yaw:gate?Math.atan2(dx,dz):start.yaw, pitch:def.id==='wall'?.17:def.id==='icefall'?-.035:.075};
  });
  const indexOf=s=>locations.findIndex(q=>q.id===s.stageId);
  function edge(s,x,z){
    const v=locations[indexOf(s)],dx=v.end.x-v.start.x,dz=v.end.z-v.start.z;
    const t=Math.max(0,Math.min(1,((x-v.start.x)*dx+(z-v.start.z)*dz)/(dx*dx+dz*dz||1)));
    return v.radius-Math.hypot(x-v.start.x-t*dx,z-v.start.z-t*dz);
  }
  function action(s){
    const i=indexOf(s),loc=locations[i];
    if(!loc || s.stageFinished || s.line || s.leg!=='out')return null;
    if(loc.gateInfo && !s.passed.out.includes(loc.gateInfo.key))return null;
    const next=locations[i+1];
    return next?{key:'stage-next',label:'前往'+next.name}:{key:'stage-end',label:'结束这段试走'};
  }
  function reachableRing(s,p){
    const loc=locations[indexOf(s)];
    if(!loc?.gateInfo||s.line||s.passed.out.includes(loc.gateInfo.key))return null;
    return rules.clipTarget(loc.gateInfo.id,p[0],p[2]);
  }
  function localBearing(s,p){const q=reachableRing(s,p);return q?Math.atan2(q.x-p[0],q.z-p[2]):null;}
  function view(s,p,j){
    const i=indexOf(s),v=locations[i];
    j.name=v.name;j.stageName=v.name;j.stageIndex=i;j.stageAction=null;
    if(s.leg!=='out')return;
    const q=reachableRing(s,p);
    if(q){
      j.bearing=Math.atan2(q.x-p[0],q.z-p[2]);j.leftM=Math.hypot(q.x-p[0],q.z-p[2]);
      j.targetStationM=v.gateInfo.startM;j.goal=v.id==='icefall'?'梯桥绳头':'洛子壁绳头';j.campPath=null;
      if(!j.primary&&!j.cue&&j.leftM<4)j.cue=v.id==='wall'?'沿脚印走近绳端':'走近桥头的保险绳';
    }
    const next=action(s);
    const danger=['oxygen','turn-safely','descent-plan'].includes(j.primary?.key)||s.body.cold>=88;
    j.stageAction=danger?null:next;
    if(j.primary?.key==='turn-safely'){j.primary={key:'stage-shelter',label:'停止上行'};j.cue='身体已不宜继续上行，可以在这里收步';}
    if(s.stageFinished){j.primary=null;j.cue=null;}
    if(!j.cue && edge(s,p[0],p[2])<7)j.cue='已到这处现场的边缘，可以回头看看';
  }
  function plan(s,p){
    if(action(s)?.key!=='stage-next')return null;
    const i=indexOf(s),destination=locations[i+1],start=g.nearest(p[0],p[2]).stationM;
    const end=g.nearest(destination.spot.x,destination.spot.z).stationM;
    const sim={...s,body:{...s.body}},snap=s.snapshot,profile=snap.paceProfile;
    const packKg=snap.packKg??10,grip=snap.loadout?.totals?.iceGripBonus??0;
    let metres=0;
    // Integrate the actual, registered centreline on its walking surface, including ascent and local weather.
    for(let n=start;n<end;n+=18){
      const m=Math.min(n+18,end),a=g.at(n),b=g.at(m),mid=g.at((n+m)/2);
      const span=m-n,rise=b.y-a.y;
      const surfaceM=trip.summit.distances(m,true).remainingSurfaceM-trip.summit.distances(n,true).remainingSurfaceM;
      const env=conditions(sim,mid.y,(n+m)/2,g);
      const speed=profile?walkingEnvelope(profile,sim.body,{grade:rise/span,surface:trip.surface.materialAt(mid.x,mid.z,mid.y,0).id,altitude:mid.y,packKg,grip}).mps:snap.paceMps;
      if(!(speed>0)||sim.body.cold>=88)return {blocked:'当前体况不足以走过这段山路，可以留在这里或结束试走。'};
      const dt=surfaceM/speed;sim.seconds+=dt;metres+=surfaceM;
      if(profile)advanceLegs(profile,sim.body,dt,span,rise,false,packKg,null);
      followBody(sim,env,dt,span,rise,null,false);
    }
    if(sim.body.cold>=88)return {blocked:'路上受冷会过重，可以留在这里或结束试走。'};
    return {from:locations[i].name,to:destination.name,fromId:s.stageId,toId:destination.id,start,end,metres,
      seconds:sim.seconds-s.seconds,body:sim.body,oxygenUsedL:sim.oxygenUsedL,destination};
  }
  function arrive(s,leg){
    if(!leg||leg.blocked||s.stageId!==leg.fromId||action(s)?.key!=='stage-next')return false;
    s.seconds+=leg.seconds;s.body=leg.body;s.oxygenUsedL=leg.oxygenUsedL;
    s.stageTravelM=(s.stageTravelM||0)+leg.metres;
    s.stageId=leg.toId;s.lastMeasured=null;s.low=false;s.gaitLimited=false;
    return true;
  }
  return {locations,action,view,plan,arrive,edge,localBearing};
}
