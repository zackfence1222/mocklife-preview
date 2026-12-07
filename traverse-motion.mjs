import {campExitBearing} from './traverse-camp-exit.mjs?build=khumbu-field-30';
import {stepOnSummitTrack} from './summit-footing.mjs?build=everest-ascent-109';
import {createWallFooting} from './wall-footing-surface.mjs';
import {stageClipPoints,handReachM} from './traverse-clip-points.mjs';
import {nearbySteps,stepOnWall,wallFootPose,wallFootingView} from './wall-footing-motion.mjs';
import {routeCrosswindMps} from './traverse-crosswind.mjs';
import {walkingEnvelope,runningEnvelope,ropeEnvelope,ropeHorizontalMps,advanceLegs,spendRunningEffort} from './traverse-pace.mjs?build=everest-ascent-109';
// Interaction on a real spatial route. Walking remains free; attachment only supports travel beside its own rope or ladder.
import {cap,locateTrail,conditions,followBody,ascentLimit,recoveryAtCamp,turnDown,finishTrail} from './traverse-rules.mjs?build=khumbu-field-30';
const walkingGait=Object.freeze({active:false,reason:null});
export function makeTraverseMotion(g,surface,{summitWalk=false,gateForStage=null}={}){
 const nearest=locateTrail(g.points),gates=[...g.gates,...(g.supports||[])].map(v=>({...v,key:v.kind==='handline'?v.id:v.kind,aux:v.kind==='handline',kind:({icefall:'bridge',face:'rope',wall:'rope',handline:'rope'})[v.kind]||v.kind})).sort((a,b)=>a.startM-b.startM);
 const camps=g.stations,casters=new Map(gates.map(v=>[v.id,v])),r=g.lengthM;
 const clipTarget=gateForStage?stageClipPoints(g,surface,gates):null;
 const wallFooting=createWallFooting(g,gates.find(q=>q.kind==='rope'&&!q.aux));
 // A previously saved attachment finishes under its original rules. The next
 // clip, including a visit from that same save, uses the current tread geometry.
 const usingWallFooting=s=>!!wallFooting&&(s.line?.id!==wallFooting.gateId||s.line.wallFootingVersion===1);
 const terminal=camps.at(-1);
 const dist=(p,q)=>Math.hypot(p[0]-q.x,p[2]-q.z);
 const pos=(n)=>g.at(cap(n,0,r));
 const dir=s=>s.leg==='back'?-1:1;
 function pending(s){const back=s.leg==='back',allowed=gateForStage?.(s);return (back?[...gates].reverse():gates).find(a=>(!gateForStage||a.id===allowed)&&!s.passed[back?'back':'out'].includes(a.key)&&(!back||a.startM<(s.turnM??r)-.25));}
 let exposureAt=null,campGuide=null,registeredGuide=null,objectiveOverride=null;
 function context(s,p,refreshGuide=false){
  const n=nearest(p[0],p[2]),d=dir(s),gate=pending(s),line=s.line&&casters.get(s.line.id);
  const start=gate&&(d>0?gate.startM:gate.endM),end=gate&&(d>0?gate.endM:gate.startM);
  const station=n.stationM;
  const within=gate&&(d>0?station>start+1:station<start-1);
  const gap=gate?dist(p,pos(start)):Infinity;
  const ring=gate&&clipTarget?.(gate.id,p[0],p[2]);
  const canClip=!!(gate&&!line&&(ring?dist(p,ring)<=handReachM:((gap<4.1)||(within&&n.acrossM<2.5&&station>=gate.startM&&station<=gate.endM&&s.leg==='back'&&s.turnM<gate.endM))));
  const atCamp=camps.find(c=>/^(ebc|base|basecamp|c[1-4]|south-col)$/i.test(c.id)&&Math.abs(c.stationM-station)<25&&dist(p,c)<18);
  const atCol=camps.find(c=>c.id==='c4'||/南坳/.test(c.label)),aboveCol=atCol&&station>atCol.stationM+18;
  let next=s.leg==='back'?[...camps].reverse().find(c=>c.stationM<station-20):camps.find(c=>c.stationM>station+20);
  next=next??(s.leg==='back'?camps[0]:terminal);
  if(gate&&gate.kind!=='ridge'&&(within||Math.abs(start-station)<Math.abs(next.stationM-station)))next={...pos(start),label:gate.aux?(gate.label.split(' · ').at(-1)+'绳头'):({bridge:'梯桥绳头',rope:'洛子壁绳头',ridge:'顶脊风口'})[gate.kind],stationM:start};
  if(line)next={...pos(d>0?line.endM:line.startM),label:({bridge:'对岸锚点',rope:d>0?'上方绳锚':'下方绳锚',ridge:'脊上岩肩'})[line.kind],stationM:d>0?line.endM:line.startM};
  const aimAt=line?pos((s.line.at||station)+d*2):within&&!line&&gate&&gate.kind!=='ridge'&&d*(station-start)>4?pos(start):n.acrossM>6?pos(station):pos(station+d*(n.acrossM>3?1.25:2.5));
  const accessibleStation=gate&&station>=gate.startM&&station<=gate.endM?start:station;
  const guide=line||s.leg==='done'?null:registeredGuide?registeredGuide(p,station,n.acrossM,s.leg==='back',refreshGuide,accessibleStation):campGuide&&s.leg==='out'&&station<47?campGuide(p,station,n.acrossM):null;
  if(Number.isFinite(guide?.goalStation))next={...pos(guide.goalStation),label:guide.label||(s.leg==='back'?'大本营':'营地外的路旗'),stationM:guide.goalStation};
  const bearing=guide?.bearing??Math.atan2(aimAt.x-p[0],aimAt.z-p[2]);
  let nearStation=null,nearDist=38;for(const camp of camps){const span=Math.abs(camp.stationM-station);if(span<nearDist){nearStation=camp;nearDist=span;}}
  const previous=[...camps].reverse().find(c=>c.stationM<=station+2);
  const env=conditions(s,p[1],station,g);if(exposureAt&&!line&&(!gate||station<gate.startM-13||station>gate.endM+13||n.acrossM>6)){env.exposure=exposureAt(p[0],p[2]);env.wind*=env.exposure;}
  const aisle=guide?.points?{points:guide.points,endStation:guide.endStation,mode:guide.mode,complete:guide.complete,waiting:!!guide.waiting}:null;
  let leftM=aisle?guide.walkM+Math.abs(next.stationM-guide.endStation):line?Math.abs((s.line.at??station)-next.stationM):n.acrossM+Math.abs(next.stationM-station);
  const ov=objectiveOverride&&s.leg==='out'?objectiveOverride(s,p,station):null;
  if(ov&&Number.isFinite(ov.stationM)){
   const ovPt=Array.isArray(ov.pos)&&Number.isFinite(ov.pos[0])&&Number.isFinite(ov.pos[2])?{x:ov.pos[0],y:Number.isFinite(ov.pos[1])?ov.pos[1]:pos(ov.stationM).y,z:ov.pos[2],stationM:ov.stationM}:pos(ov.stationM);
   next={...ovPt,label:ov.label||next.label,stationM:ov.stationM};
   leftM=Number.isFinite(ov.distM)?Math.max(0,ov.distM):Math.max(0,Math.round(ov.stationM-station));
  }
  return {...n,d,gate,line,start,end,gap,canClip,atCamp,aboveCol,next,nearStation,previous,bearing,point:aimAt,campPath:aisle,leftM,env,
   footing:wallFootingView(wallFooting,s,s.line?.at??station)};
 }
 function action(s,p,a){
  clearMovement();
  const c=context(s,p);
  if(s.leg==='done')return '';
  if(a==='assist'){finishTrail(s,'assisted');return 'assisted';}
  if(a==='back'){if(turnDown(s,c.stationM)){if(s.line)s.line.dir=-1;return 'return';}return '';}
  if(a==='rest'&&c.atCamp&&!s.line){return recoveryAtCamp(s,c.atCamp)?'rest':'rested';}
  if(a==='oxygen'&&(s.body.onOxygen||c.atCamp?.id==='c4'||s.body.oxygenL>0&&p[1]>7500)){
   if(s.body.oxygenL<=0)return 'empty';s.body.onOxygen=!s.body.onOxygen;return s.body.onOxygen?'mask':'nomask';}
  if(a==='secure'&&c.canClip&&c.gate){
   let origin=c.start;if(s.leg==='back'&&s.turnM<c.gate.endM)origin=cap(c.stationM,c.gate.startM,c.gate.endM);
   s.line={id:c.gate.id,at:origin,dir:c.d,side:0,load:0,arrest:0,safe:origin,steady:0,approach:true};
   if(c.gate.id===wallFooting?.gateId)s.line.wallFootingVersion=1;
   s.low=false;return 'clipped';}
  if(a==='low'&&c.line?.kind==='ridge'){s.low=!s.low;return s.low?'low':'up';}
  return '';
 }
 let paceProbe=null,walkFrame=null,gait=walkingGait,commandedMps=0;
 function clearMovement(){paceProbe=null;walkFrame=null;gait=walkingGait;commandedMps=0;}
 function motion(s,p,u,v,mag,pace,dt,contact,worldGround,stick,canOccupy){
  const profile=s.snapshot.paceProfile?.version===1?s.snapshot.paceProfile:null;
  const resting=mag<=.10,wantsRun=!resting&&stick?.run===true&&stick.y>.10;
  const previousGait=gait;
  gait=walkingGait;commandedMps=0;
  walkFrame={profile,resting,packKg:s.snapshot.packKg??10,running:false};
  const c=context(s,p),d=c.d,walk=s.leg==='out'||s.leg==='back'||(summitWalk&&s.leg==='summit');
  if(!walk)return {after:p,kind:null,msg:null};
  const restricted=!!ascentLimit(s,c);
  const line=c.line;
  let msg=null;if(line){
   if(wantsRun)gait={active:false,reason:'rope'};
   const l=s.line,local=pos(l.at),yaw=Number.isFinite(local.yaw)?local.yaw:Math.atan2(pos(l.at+1).x-pos(l.at-1).x,pos(l.at+1).z-pos(l.at-1).z);
   const f=[Math.sin(yaw),Math.cos(yaw)],right=[f[1],-f[0]];
   const longitudinal=stick?cap(stick.y*d,-1,1):cap(u*f[0]+v*f[1],-1,1),lateral=stick?cap(-stick.x*d,-1,1):u*right[0]+v*right[1];
   if(l.approach){const q=pos(l.at),gap=dist(p,q);
    if(gap>.12){const step=Math.min(.82*dt,gap);return {after:contact.attachedStep(p[0]+(q.x-p[0])*step/gap,p[2]+(q.z-p[2])*step/gap,worldGround,dt),kind:line.kind,msg:null};}
    l.approach=false;}
   if(l.id===wallFooting?.gateId&&usingWallFooting(s)&&nearbySteps(wallFooting,l.at)){
    const baseMps=profile?ropeEnvelope(profile,s.body,'rope',false):.44*(s.body.arms<70?1:.65);
    const step=stepOnWall({field:wallFooting,s,along:longitudinal,lateral,baseMps,dt,resting,restricted,contact,ground:worldGround});
    walkFrame.footEffort=step.effort;
    return step;
   }
   if(line.kind==='rope'){
    l.side=cap(l.side+lateral*dt*.18,-.19,.19);
    if(mag<.15)l.steady+=dt;else l.steady=0;
   }else{
    const exposed=line.kind==='ridge'?(s.low?.18:.42):.65;
    const reserve=(s.snapshot.body==='agile'?1.16:1)*(1+(s.snapshot.loadout?.totals?.iceGripBonus||0)*.012);
    const wind=routeCrosswindMps(s.seconds,l.at,c.env.wind)*(line.kind==='ridge'?.0045:.010)*exposed/reserve;
    l.side=cap(l.side+(mag>.12?wind+lateral*.42:-l.side*2.8)*dt,-.6,.6);
   }
   if(l.arrest>0){l.arrest-=dt;l.side*=Math.exp(-dt*3);
    l.at+=cap(l.safe-l.at,-.6*dt,.6*dt);
   }else if(Math.abs(l.side)>(line.kind==='bridge'?.235:line.kind==='ridge'?.72:.44)){
    l.arrest=2.2;l.side*=.55;s.protections++;s.body.stamina=Math.max(0,s.body.stamina-1);msg='caught';
   }else {
    const slopeSample=pos(l.at+longitudinal*.8),slope=cap(Math.abs(slopeSample.y-local.y),0,2);
    const paceScale=Number.isFinite(stick?.paceMult)?cap(stick.paceMult,.35,1.65):1;
    const base=(profile?ropeEnvelope(profile,s.body,line.kind,s.low):line.kind==='bridge'?.54:line.kind==='rope'?.44*(s.body.arms<70?1:.65):s.low?1.15:1.65)*paceScale;
    const add=restricted&&longitudinal>0?0:longitudinal*ropeHorizontalMps(base,slope)*dt;
    l.at=cap(l.at+add,line.startM,line.endM);
    if(Math.abs(l.side)<.13&&(Math.abs(l.at-l.safe)>1.55||mag<.10))l.safe=l.at;
   }
   const q=pos(l.at),side=l.side,px=q.x+right[0]*side,pz=q.z+right[1]*side;
   const support=(x,z)=>line.kind==='bridge'?(surface.bridgeSupport?.(x,z)??worldGround(x,z)):worldGround(x,z);
   const after=contact.attachedStep(px,pz,support,dt);
   if(l.arrest<=0&&Math.abs(l.at-(d>0?line.endM:line.startM))<.035&&longitudinal*d>.12){
    const passed=s.passed[s.leg];if(!passed.includes(line.key))passed.push(line.key);
    s.line=null;s.low=false;msg='crossed:'+line.kind;
   }
   return {after,kind:line.kind,msg};
  }
  let runReason=null;
  if(!resting&&(profile||wantsRun)){
    const n=Math.hypot(u,v),ux=n?u/n:0,uz=n?v/n:0;
    if(!paceProbe||paceProbe.id!==s.id||wantsRun!==paceProbe.forRun||s.seconds<paceProbe.t||s.seconds-paceProbe.t>.30||ux*paceProbe.u+uz*paceProbe.v<.91||Math.hypot(p[0]-paceProbe.x,p[2]-paceProbe.z)>(wantsRun?.40:.72)){
      const ahead=worldGround(p[0]+ux*.95,p[2]+uz*.95),here=worldGround(p[0],p[2]);
      const crossGrade=wantsRun?(worldGround(p[0]+uz*.55,p[2]-ux*.55)-worldGround(p[0]-uz*.55,p[2]+ux*.55))/1.10:0;
      paceProbe={id:s.id,t:s.seconds,u:ux,v:uz,x:p[0],z:p[2],forRun:wantsRun,grade:(ahead-here)/.95,crossGrade,surface:surface.materialAt(p[0],p[2],p[1],0).id};
    }
    const terrain={...paceProbe,altitude:p[1],packKg:walkFrame.packKg,grip:s.snapshot.loadout?.totals?.iceGripBonus||0};
    const walkPaceMult=Number.isFinite(stick?.paceMult)?cap(stick.paceMult,.35,2.5):1;
    if(profile){
      const envelope=walkingEnvelope(profile,s.body,{...terrain,grade:Number.isFinite(terrain.grade)?terrain.grade:0});
      pace=cap(envelope.mps*walkPaceMult,.17,3.65);s.gaitLimited=envelope.reason==='leg-stop';
    }
    if(wantsRun){
      const atRope=c.acrossM<4.2&&gates.some(gate=>c.stationM>gate.startM-4.1&&c.stationM<gate.endM+4.1);
      const run=runningEnvelope(pace,profile,s.body,{...terrain,atRope});
      pace=cap(run.mps,.17,4.2);runReason=run.reason;
    }
  }else if(profile&&s.body.stamina>=4.2)s.gaitLimited=false;
  const uphill=restricted?pos(c.stationM+1):null,downhill=restricted?pos(c.stationM-1):null;
  const nearGate=c.gate&&c.gate.kind!=='ridge'&&c.acrossM<4&&c.stationM>c.gate.startM-2&&c.stationM<c.gate.endM+2;
  // Check the horizontal sweep computed by the capsule at each fixed physics step.
  // This includes terrain deflection and fractional time accumulated between render frames.
  let blocked=null;
  function allowStep(fromX,fromZ,toX,toZ){
   if(restricted&&(toX-fromX)*(uphill.x-downhill.x)+(toZ-fromZ)*(uphill.z-downhill.z)>1e-7){
    blocked=s.body.cold>=88?'condition':'altitude';return false;
   }
   const pieces=Math.max(1,Math.ceil(Math.hypot(toX-fromX,toZ-fromZ)/.04));
   for(let i=1;i<=pieces;i++){
    const t=i/pieces,x=fromX+(toX-fromX)*t,z=fromZ+(toZ-fromZ)*t;
    if(canOccupy&&!canOccupy(x,z)){blocked='obstacle';return false;}
    if(nearGate){
     const next=nearest(x,z);
     if(next.acrossM<2.8&&(next.stationM-c.start)*d>-.14&&(next.stationM-c.end)*d<.14){
      const from=nearest(fromX,fromZ);
      if(from.acrossM>=2.8||(next.stationM-from.stationM)*d>1e-6){blocked='rope';return false;}
     }
    }
   }
   return true;
  }
  const gpx=Number.isFinite(stick?.gustPushX)?stick.gustPushX:0;
  const gpz=Number.isFinite(stick?.gustPushZ)?stick.gustPushZ:0;
  const hasGust=Math.abs(gpx)>1e-4||Math.abs(gpz)>1e-4;
  commandedMps=pace*mag;
  const planted=summitWalk?stepOnSummitTrack(c,p,stick,u,v,pace,dt,contact,pos,allowStep):null;
  let after;
  if(planted){
    if(hasGust&&allowStep(planted[0],planted[2],planted[0]+gpx*dt,planted[2]+gpz*dt)){
      after=contact.attachedStep(planted[0]+gpx*dt,planted[2]+gpz*dt,contact.support,dt);
    }else after=planted;
  }else{
    after=contact.move((u*pace+gpx)*dt,(v*pace+gpz)*dt,dt,allowStep);
  }
  if(wantsRun){
    const progress=(after[0]-p[0])*u+(after[2]-p[2])*v;
    walkFrame.running=!runReason&&progress>.00001;
    if(!runReason)runReason=blocked;
    if(!runReason&&!walkFrame.running&&contact.stats?.simulated===false)gait=previousGait;
    else gait=runReason?{active:false,reason:runReason}:{active:walkFrame.running,reason:walkFrame.running?null:'obstacle'};
  }
  return {after,kind:null,msg};
 }
 function state(s,p,after,dt,kind){
  if(s.leg==='done')return null;
  if(s.leg==='summit'&&!summitWalk){
   s.seconds+=dt;const c=context(s,after);followBody(s,c.env,dt,0,0,null,false);
   if(s.body.cold>=100){s.reason='cold';finishTrail(s,'assisted');return 'assisted';}
   return null;
  }
  s.seconds+=dt;
  const c=context(s,after),moving=Math.hypot(after[0]-p[0],after[2]-p[2]),m=s.lastMeasured||p;
  const dm=Math.hypot(after[0]-m[0],after[2]-m[2]);if(!s.lastMeasured)s.lastMeasured=p.slice();
  if(dm>=.24){const dh=after[1]-m[1];s.distanceM+=Math.hypot(dm,dh);s.ascentM+=Math.max(0,dh);s.descentM+=Math.max(0,-dh);s.lastMeasured=after.slice();}
  s.highestStationM=Math.max(s.highestStationM,c.stationM);
  const rise=moving?cap(after[1]-p[1],-moving*2,moving*2):0;
  if(walkFrame?.profile)advanceLegs(walkFrame.profile,s.body,dt,moving,rise,walkFrame.resting,walkFrame.packKg,kind);
  const stalled=s.gaitLimited&&!walkFrame?.resting&&moving===0,staminaAtStop=s.body.stamina;
  followBody(s,c.env,dt,moving,rise,kind,s.line!=null);
  const footEffort=walkFrame?.footEffort;
  if(footEffort){
   s.body.arms=cap(s.body.arms+footEffort.arms,0,100);
   s.body.legs=cap((s.body.legs??0)+footEffort.legs,0,100);
   s.body.stamina=cap(s.body.stamina+footEffort.stamina,0,100);
  }
  if(walkFrame?.running)spendRunningEffort(walkFrame.profile,s.body,moving,rise,walkFrame.packKg);
  if(stalled)s.body.stamina=Math.min(s.body.stamina,staminaAtStop);
  if(s.body.cold>=100){s.reason='cold';finishTrail(s,'assisted');return 'assisted';}
  if(c.atCamp&&!s.visits.includes(c.atCamp.label))s.visits.push(c.atCamp.label);
  if(s.leg==='summit'){
   if(c.stationM<r-15&&c.acrossM<4&&turnDown(s,r))return 'return';
   return null;
  }
  if(c.d>0&&c.gate?.kind==='ridge'&&c.stationM>=c.gate.endM-2&&!s.passed.out.includes(c.gate.key)){s.passed.out.push(c.gate.key);}
  if(c.d>0&&!s.line&&(!c.gate||c.gate.kind==='ridge')&&(dist(after,terminal)<(summitWalk?9.0:4.5)||(c.stationM>=r-9.0&&c.acrossM<12)||(after[1]>=8845.2&&c.stationM>=r-24))){
   if(c.gate?.kind==='ridge'&&!s.passed.out.includes(c.gate.key))s.passed.out.push(c.gate.key);
   s.summit=true;s.leg='summit';s.visits.push('珠峰');return 'summit';
  }
  if(c.d<0&&!s.line&&!c.gate&&dist(after,camps[0])<4.0){finishTrail(s,s.summit?'complete':'retreated');return 'home';}
  return null;
 }
 return {context,action,motion,state,nearest,clearMovement,clipTarget,wallFooting,usingWallFooting,footPose:s=>wallFootPose(wallFooting,s.line),get gait(){return gait;},get commandedMps(){return commandedMps;},setExposureSampler(f){exposureAt=f;},setObjectiveOverride(f){objectiveOverride=typeof f==='function'?f:null;},gates,camps,at:pos,setCampObjects(check,guideFactory){if(guideFactory)registeredGuide=guideFactory(check);else campGuide=campExitBearing(pos,check);}};
}
