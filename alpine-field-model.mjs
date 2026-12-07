import {TIDE_BRIDGE_RULES,tideBridgeWeather,bridgeSupportCapacity,getTideBridgeBalance,stepTideBridgeSupport,tideBridgeSafetyLine} from './alpine-field-bridge.mjs?build=khumbu-field-30';
import {nextPassage,missingBeforeCamp,navigationFacts,withinRopehead,shouldClipAtEntrance,inPassagePreview,validatePassageHistory,stepUnsecuredDescent} from './passage-field-lab-mandatory-passages.mjs?build=everest-required-passages-v1';
// Full-field rules. Only the collision motor reports motion. Route station is
// navigation metadata and is never proof that a player crossed a challenge.
import {makeRun,environment,resourceStep,MAP,RIDGE_POSTURE_CHANGE_SECONDS} from './model.mjs?build=khumbu-field-30';
import {getCapabilities,clamp} from './rules.mjs?build=v21.2-20261105-route-stories';
import {challengeLocal,nearestChallengePath} from './passage-everest-journey-challenges.mjs?build=everest-required-passages-v1';
import {getJourneyTime} from './journey-time.mjs?build=khumbu-field-30';
import {getEverestAchievement} from './everest-achievement.mjs?build=v21.2-20261105-route-stories';
import {CHALLENGE_LINKAGE_RULES,getChallengeControl,getChallengeDrift,getWeatherFlow,getSafetyLine,wallMovementMode} from './alpine-field-challenges.mjs?build=khumbu-field-30';
import {sampleRouteEnvironment,ROUTE_CLIMATE_RATE} from './alpine-route-environment.mjs?build=khumbu-field-30';

export const EXPEDITION_RULES=Object.freeze({version:6,routeEnvironmentVersion:1,supplySeconds:8,resourceRate:ROUTE_CLIMATE_RATE,baseSpeedMps:1,lowSpeedFactor:.74,oxygenReserveSeconds:12,bridgeLateralInputFactor:.25,bridgeCenterSpeedMps:.45,landingHorizontalToleranceM:.035,landingHeightToleranceM:.12,bridgeCenterTimeoutSeconds:6,wallStrokeTimeoutSeconds:3,recoveryTimeoutSeconds:20});
const stages={'bc-c1':'approach','c1-c2':'basin','c2-c3':'wall','c3-c4':'snow','c4-summit':'ridge'};
const copy=structuredClone;
const point=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const horizontal=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const inCamp=(p,c)=>horizontal(p,c.position)<=c.arrivalRadiusM&&Math.abs(p[1]-c.position[1])<1;
const unique=(list,id)=>{if(!list.includes(id))list.push(id);};
const byId=(rows,id)=>rows.find(item=>item.id===id)??null;
function attach(state,manifest){
 if(!manifest?.sections?.some(s=>s.id==='c4-summit')||!point(manifest.spawn))throw Error('路线缺少南坳区段或大本营位置');
 Object.defineProperty(state,'manifest',{value:manifest});
 return state;
}
export function createEverestExpedition(manifest,options={}){
 const run=makeRun({...options,config:{...options.config,gameplayProfile:'immersive-v4'}});
 const {body,gear,config,forecast,surfaceReport,offset,temperatureOffset,departure,bodyId,gearId,skills,techniqueId,equipmentSnapshot}=run;
 const pose={contentVersion:manifest.contentVersion,routeId:manifest.routeId,position:[...manifest.spawn],distanceM:0,facing:manifest.camps[0].facing};
 return attach({rulesVersion:EXPEDITION_RULES.version,routeId:manifest.routeId,contentVersion:manifest.contentVersion,
  snapshot:{body,gear,config,forecast,surfaceReport,offset,temperatureOffset,departure,bodyId,gearId,skills,techniqueId,equipmentSnapshot,variant:options.variant??null,routeEnvironmentVersion:EXPEDITION_RULES.routeEnvironmentVersion},
  phase:'ready',direction:'outbound',resumePhase:null,pose,safePose:copy(pose),resources:{...run.r},activeSeconds:0,
  gameStationM:0,sourceStationM:0,routeDistanceM:0,sectionId:manifest.sections[0].id,nearbyCampId:manifest.camps[0].id,
  nearbyChallengeId:null,grounded:true,lastSupport:null,leftBase:false,exploredSections:[],visitedCamps:[manifest.camps[0].id],claimedCamps:[],passedChallenges:[],encounteredChallenges:[],
  challenge:null,landingNotice:null,protections:0,oxygenEnabled:false,summit:false,outcome:null,reason:null,posture:'upright',postureChange:null,pendingSupply:null,observing:false,unsecuredDescentM:0,
 },manifest);
}
function conditions(s){
 const stage=s.challenge?.kind??stages[s.sectionId]??'approach';
 // Legacy wind bands are in challenge coordinates, not in DEM route miles.
 const position=s.challenge?.kind==='ridge'?nearestChallengePath(activeSite(s),s.pose.position).progress*MAP.ridge.length:-1;
 const climateSeconds=s.activeSeconds*EXPEDITION_RULES.resourceRate;
 const legacy=tideBridgeWeather(s,environment(s.snapshot,stage,climateSeconds,position),climateSeconds);
 return s.snapshot.routeEnvironmentVersion===undefined?legacy:sampleRouteEnvironment(s,legacy,climateSeconds);
}
function wallControl(s,site){
 return getChallengeControl(s,site,conditions(s));
}
function speed(s){
 const a=getCapabilities(s.snapshot.body,s.snapshot.gear,s.resources);
 return EXPEDITION_RULES.baseSpeedMps*a.speedMultiplier*(s.posture==='low'?EXPEDITION_RULES.lowSpeedFactor:1);
}
function oxygenBudget(s){
 const upper=s.manifest.sections.find(x=>x.id==='c4-summit').gameRangeM;
 const remaining=s.direction==='returning'?Math.max(0,s.gameStationM-upper[0]):upper[1]-Math.max(s.gameStationM,upper[0])+upper[1]-upper[0];
 // Route station is horizontal. Allow a slope/turn margin, not a promise about
 // off-route wandering, collision delays or observation time.
 return Math.ceil(remaining*1.3/speed(s)+EXPEDITION_RULES.oxygenReserveSeconds);
}
function warning(s){
 if(s.phase==='finished')return {kind:'finished',message:s.reason};
 if(s.challenge?.recoveryBlocked){
  const oxygen=s.oxygenEnabled?`余氧 ${Math.ceil(s.resources.oxygenSeconds)} 秒。`:'';
  return {kind:'rope-blocked',message:`收绳受阻，未能回到本侧落点。${oxygen}`};
 }
 if(s.challenge?.recovering)return {kind:'rope-recovery',message:'安全绳正收回到本侧落点；此前消耗保留。'};
 if(s.resources.coldLoad>=55)return {kind:'cold',message:'受冷正在逼近停止线。下撤或求助，安全营地可补给一次。'};
 if((s.oxygenEnabled||s.nearbyCampId===s.manifest.sections.at(-1).fromId)&&s.resources.oxygenSeconds<oxygenBudget(s))
  return {kind:'oxygen',message:s.summit||s.direction==='returning'?'供氧可能不足以返回南坳。尽快下行，必要时请求接应。':'供氧低于上行后返回南坳的路线估算；可在这里下撤。'};
 if(s.resources.stamina<22)return {kind:'stamina',message:'体力偏低，到有安全支持面的营地休息或开始下撤。'};
 if(s.landingNotice&&s.nearbyChallengeId)return {kind:'landing-setup',message:s.landingNotice};
 return null;
}
function activeSite(s){return byId(s.manifest.challenges,s.challenge?.id??s.nearbyChallengeId);}
function entry(site,direction){return direction==='outbound'?site.entryPose:site.exitPose;}
function canEngage(s){
 const site=activeSite(s);
 return site?.physicalChallengeReady===true&&site===nextPassage(s)&&withinRopehead(s,site);
}
function actions(s,phase=s.phase){
 if(phase==='finished')return [];
 if(phase==='paused')return s.challenge?.recoveryBlocked?[]:['resume'];
 if(phase==='ready')return ['start'];
 if(phase==='summit')return ['return','pause','assist'];
 if(phase==='resting')return s.direction==='outbound'?['stopRest','pause','assist','retreat']:['stopRest','pause','assist'];
 const result=['pause','assist'];
 if(s.challenge?.kind==='wall'&&s.challenge.recoveryBlocked)result.push('retryRecovery');
 if(s.challenge?.recovering||s.challenge?.centering||s.postureChange)return result;
 if(s.direction==='outbound')result.push('retreat');
 if(s.challenge)result.push('disengage');
 if(s.challenge?.kind==='wall'){
   if(wallMovementMode(activeSite(s),s.challenge)==='climb'&&s.challenge.targetIndex===null&&!s.challenge.grip)result.push('wallStep');
   return result;
 }
 if(s.challenge){result.push('posture');return result;}
 if(s.observing){result.push('endObserve');return result;}
 result.push('observe','posture');
 if(canEngage(s))result.push('engage');
 const camp=byId(s.manifest.camps,s.nearbyCampId);
 if(camp?.supportStatus==='game-standing-support'&&camp.kind==='camp'&&s.grounded){
  result.push('rest');
  if(camp.id!==s.manifest.camps[0].id&&!s.claimedCamps.includes(camp.id))result.push('supply');
 }
 return result;
}
function unavailableReason(s,type){
 if(type==='supply'||type==='rest'){
  const camp=byId(s.manifest.camps,s.nearbyCampId);
  if(!camp)return '先亲自走到有安全落脚面的营地。';
  if(camp.supportStatus==='steep-dem-checkpoint')return '这里是陡坡检查点，无法停营休息或领取补给。';
  if(type==='supply'&&s.claimedCamps.includes(camp.id))return '本次往返已在这里领取过补给。';
  if(type==='supply'&&camp.id===s.manifest.camps[0].id)return '大本营的出发装备已装入本局快照。';
 }
 if(type==='engage'){
  const site=activeSite(s);
  if(!site?.physicalChallengeReady)return '附近没有已经接入实体支持面的挑战。';
  if(s.passedChallenges.includes(site.id+'/'+s.direction))return '这个方向已经完成本项挑战。';
  return s.direction==='outbound'?'靠近上行入口并站稳后可以进入。':'靠近返程这一侧的入口并站稳后可以进入。';
 }
 if(type==='resume'&&s.challenge?.recoveryBlocked)return '收绳受阻，请选择现场可用的动作。';
 return '当前阶段或所在位置不能执行该操作。';
}
function finish(s,outcome,reason){s.pendingSupply=null;s.postureChange=null;s.phase='finished';s.outcome=outcome;s.reason=reason;s.challenge=null;s.observing=false;}
// Only argument-free operations exposed by the pause menu are admitted here.
// Validation precedes all mutation, so refusal preserves the frozen session.
function resumeCommands(s){
 if(s.phase!=='paused')return [];
 const available=actions(s,s.resumePhase);
 return ['retreat','return','disengage','retryRecovery','assist'].filter(type=>available.includes(type));
}
export function commandExpedition(s,command){
 const type=command?.type;
 if(type==='resumeWith'){
  if(!resumeCommands(s).includes(command.action))return {ok:false,reason:'暂停前的现场状态不能执行该操作。'};
  s.phase=s.resumePhase;s.resumePhase=null;
  return commandExpedition(s,{type:command.action});
 }
 if(type==='posture'&&s.phase==='active'&&s.postureChange&&[s.posture,s.postureChange.target].includes(command.posture))return {ok:true};
 if(!actions(s).includes(type))return {ok:false,reason:unavailableReason(s,type)};
 switch(type){
  case 'start':s.phase='active';break;
  case 'pause':
   s.resumePhase=s.phase;s.phase='paused';
   if(s.challenge?.kind==='wall'&&!s.challenge.grip){s.challenge.targetIndex=null;s.challenge.strokeTarget=null;}
   break;
  case 'resume':s.phase=s.resumePhase;s.resumePhase=null;break;
  case 'retreat':
  case 'return':
   s.pendingSupply=null;
   if(s.challenge){beginRecovery(s);s.challenge.retreatAfterRecovery=true;}
   else s.direction='returning';
   s.phase='active';s.observing=false;
   break;
  case 'disengage':beginRecovery(s);break;
  case 'retryRecovery':s.challenge.recoveryBlocked=false;s.challenge.recoverySeconds=0;break;
  case 'assist':finish(s,'assisted',s.challenge?.recoveryBlocked?'收绳受阻，已在现场请求接应。':'已请求接应，记录停留位置。');break;
  case 'observe':s.observing=true;break;
  case 'endObserve':s.observing=false;break;
  case 'rest':s.phase='resting';break;
  case 'stopRest':s.pendingSupply=null;s.phase='active';break;
  case 'supply':
   s.pendingSupply={campId:s.nearbyCampId,remainingSeconds:EXPEDITION_RULES.supplySeconds};
   s.phase='resting';break;
  case 'posture':
   if(!['low','upright'].includes(command.posture))return {ok:false,reason:'请选择直立或低姿'};
   if(command.posture!==s.posture)s.postureChange={target:command.posture,remainingSeconds:RIDGE_POSTURE_CHANGE_SECONDS};
   break;
  case 'engage':beginChallenge(s);break;
  case 'wallStep':return wallStep(s,command);
 }
 return {ok:true};
}
function beginChallenge(s){
 const c=activeSite(s),out=s.direction==='outbound';
 s.landingNotice=null;
 s.challenge={id:c.id,kind:c.kind,direction:s.direction,index:out?0:c.pathPoints.length-1,targetIndex:null,
  stride:'short',bridgeSupport:c.kind==='bridge'?{capacitySeconds:bridgeSupportCapacity(s),remainingSeconds:bridgeSupportCapacity(s)}:null,grip:null,recovering:false,centering:c.kind!=='wall',setupSeconds:0,settling:false,recoverySeconds:0,recoveryBlocked:false,retreatAfterRecovery:false,safePosition:[...c.safeRetreatPoses[s.direction].position]};
 unique(s.encounteredChallenges,c.id);
}
function wallStep(s,command){
 const challenge=s.challenge,site=activeSite(s),sign=s.direction==='outbound'?1:-1;
 if(command.direction!==s.direction||!['short','long'].includes(command.stride))return {ok:false,reason:'按当前行程方向沿绳移动，选择小步或大步'};
 const alignment=command.alignment??1,control=wallControl(s,site);
 if(!Number.isFinite(alignment)||alignment < -1||alignment > 1)return {ok:false,reason:'攀爬方向输入无效，当前脚点已保留。'};
 if(alignment<control.alignmentThreshold)return {ok:false,reason:'这次滑动偏离固定绳方向；原脚点保留，对准沿绳方向再移动。'};
 challenge.stride=command.stride;challenge.strokeSeconds=0;challenge.strokeBlocked=false;
 const next=challenge.index+sign,p=s.pose.position,destination=site.pathPoints[next];
 const span=distance(p,destination),stride=CHALLENGE_LINKAGE_RULES.strides[command.stride];
 const stroke=Math.min(span,stride.reachFactor*control.maxReach);
 // The actual foot position is authoritative. Limit each gesture to one short
 // stroke and stop it at a path corner before authorizing a different mode.
 challenge.strokeTarget=p.map((v,k)=>v+(destination[k]-v)*(span?stroke/span:0));
 challenge.targetIndex=next;
 return {ok:true};
}
export function getExpeditionIntent(s,input={x:0,y:0}){
 const intent={movementMode:'hold',speedMps:0,externalVelocity:{x:0,z:0},targetPosition:null,climbPose:false};
 if(s.phase!=='active'||s.observing||s.postureChange&&s.challenge?.kind!=='bridge')return intent;
 const c=s.challenge;
 if(c?.recovering&&c.recoveryBlocked)return {...intent,movementMode:'recover',speedMps:0,targetPosition:[...s.pose.position]};
 if(c?.recovering)return c.settling?{...intent,movementMode:'center',physicalMode:'walk',speedMps:.25,targetPosition:[...c.recoveryPath[0]]}:{...intent,movementMode:'recover',speedMps:1,targetPosition:[...c.recoveryPath[0]]};
 if(c?.centering)return {...intent,movementMode:'center',physicalMode:'walk',speedMps:Math.min(speed(s),EXPEDITION_RULES.bridgeCenterSpeedMps),targetPosition:[...c.safePosition]};
 if(c?.kind==='wall'){
  const site=activeSite(s),mode=wallMovementMode(site,c),control=wallControl(s,site);
  if(mode==='walk'&&!c.grip){
   const next=c.index+(c.direction==='outbound'?1:-1);
   return {...intent,movementMode:'climb',physicalMode:'walk',speedMps:Math.min(1,speed(s)),targetPosition:site.pathPoints[next]};
  }
  const stride=CHALLENGE_LINKAGE_RULES.strides[c.stride];
  // During a grip, authorize a zero-displacement 3-D solve, never unhook by waiting.
  return {...intent,movementMode:'climb',physicalMode:mode,climbPose:mode==='climb',
   speedMps:c.grip?0:stride.speedMps*control.wallSpeedScale,
   targetPosition:c.grip||c.targetIndex===null?[...s.pose.position]:[...c.strokeTarget]};
 }
 intent.movementMode='walk';intent.speedMps=s.postureChange?0:speed(s);
 if(c){
  const site=activeSite(s),local=challengeLocal(site,s.pose.position[0],s.pose.position[2]);
  // On the wide landing the climber can plant both feet while reading or
  // changing posture. The full crosswind resumes over the exposed ladder.
  const exposed=c.kind!=='bridge'||local.v>.08&&local.v<site.lengthM-.08;
  if(exposed){
   const env=conditions(s);
   intent.externalVelocity=getChallengeDrift(s,site,getWeatherFlow(s,env));
   const support=getTideBridgeBalance(s,input,env);
   if(support?.bracing){intent.movementMode="climb";intent.targetPosition=[...s.pose.position];intent.speedMps=0;intent.externalVelocity={x:0,z:0};}
  }
 }
 return intent;
}
// Preserve screen-relative steering at any viewing angle. On the ladder the
// climber takes short lateral steps; this widens thumb travel without moving the
// foot toward the centre or reducing the wind. The field still converts input
// and resolves every displacement against the original capsule/colliders.
export function getExpeditionSteering(s,{x=0,y=0,cameraHeading=0}={}){
 const magnitude=Math.hypot(x,y),factor=magnitude>1?1/magnitude:1;
 if(s.challenge?.kind!=='bridge'||s.challenge.recovering||s.challenge.centering)return {x,y};
 const site=activeSite(s),fx=Math.sin(cameraHeading),fz=Math.cos(cameraHeading);
 const worldX=(-fz*x+fx*y)*factor,worldZ=(fx*x+fz*y)*factor;
 const right=site.localFrame.right,lateral=worldX*right[0]+worldZ*right[2];
 const reduction=lateral*(1-EXPEDITION_RULES.bridgeLateralInputFactor);
 const correctedX=worldX-reduction*right[0],correctedZ=worldZ-reduction*right[2];
 return {x:-fz*correctedX+fx*correctedZ,y:fx*correctedX+fz*correctedZ};
}
function onLanding(s,target){
 return s.grounded&&horizontal(s.pose.position,target)<=EXPEDITION_RULES.landingHorizontalToleranceM&&
  Math.abs(s.pose.position[1]-target[1])<=EXPEDITION_RULES.landingHeightToleranceM;
}
function beginRecovery(s){
 const c=s.challenge,site=activeSite(s),nodes=site.pathPoints;
 s.postureChange=null;c.recovering=true;c.centering=false;c.settling=false;c.recoverySeconds=0;c.recoveryBlocked=false;c.targetIndex=null;c.strokeTarget=null;c.grip=null;
 if(c.kind==='wall'){
  c.recoveryPath=c.direction==='outbound'?nodes.slice(0,c.index+1).reverse():nodes.slice(c.index);
 }else{
  c.recoveryPath=[];
  // If already below the support, first take up the rope outside its edge.
  if(s.pose.position[1]<c.safePosition[1]-.25)
   c.recoveryPath.push([s.pose.position[0],Math.max(...nodes.map(p=>p[1]))+.3,s.pose.position[2]]);
 }
 c.recoveryPath.push(c.safePosition);
}
function beginWallGrip(s,pendingIndex){
 const c=s.challenge,seconds=wallControl(s,activeSite(s)).gripSeconds;
 c.grip={remainingSeconds:seconds,durationSeconds:seconds,pendingIndex};
}
function challengeProgress(s,dt){
 const c=s.challenge,site=activeSite(s),p=s.pose.position;
 if(c.recovering){
  c.recoverySeconds+=dt;
  if(c.recoverySeconds>EXPEDITION_RULES.recoveryTimeoutSeconds){c.recoveryBlocked=true;return;}
  const target=c.recoveryPath[0];
  if(c.recoveryPath.length>1&&distance(p,target)<=.08)c.recoveryPath.shift();
  else if(c.recoveryPath.length===1){
   if(horizontal(p,target)<=.08&&Math.abs(p[1]-target[1])<=.16)c.settling=true;
   if(c.settling&&onLanding(s,target)){
    if(c.retreatAfterRecovery)s.direction='returning';
    s.challenge=null;
   }
  }
  return;
 }
 if(c.centering){
  c.setupSeconds+=dt;
  if(onLanding(s,c.safePosition))c.centering=false;
  else if(c.setupSeconds>EXPEDITION_RULES.bridgeCenterTimeoutSeconds){s.challenge=null;s.landingNotice='绳头未能站稳，退回雪台再接绳。';}
  return;
 }
 const sign=c.direction==='outbound'?1:-1,points=site.pathPoints;
 if(c.kind==='wall'&&c.grip){
  c.grip.remainingSeconds=Math.max(0,c.grip.remainingSeconds-dt);
  if(c.grip.remainingSeconds<=1e-8){
   if(c.grip.pendingIndex!==null)c.index=c.grip.pendingIndex;
   c.grip=null;c.targetIndex=null;c.strokeTarget=null;
   if(c.index===(sign>0?points.length-1:0)){
    unique(s.passedChallenges,c.id+'/'+c.direction);s.challenge=null;
   }
  }
  return;
 }
 if(c.kind!=='wall'){
  const local=challengeLocal(site,p[0],p[2]),deckY=site.entryHeightM+(site.exitHeightM-site.entryHeightM)*clamp(local.v/site.lengthM,0,1);
  if(local.v>0&&local.v<site.lengthM&&(p[1]<deckY-.5||Math.abs(local.u)>site.centerLateralHalfWidthM+.1)){
   beginRecovery(s);s.protections++;
   s.resources.fatigue=Math.min(100,s.resources.fatigue+2);s.resources.stamina=clamp(s.resources.stamina-6,0,100-.5*s.resources.fatigue);
   return;
  }
 }
 if(c.kind==='wall'&&wallMovementMode(site,c)==='walk'){
  const next=c.index+sign,target=points[next];
  if(s.grounded&&horizontal(p,target)<=.12&&Math.abs(p[1]-target[1])<.6){
   c.index=next;
   if(next===(sign>0?points.length-1:0)){
    unique(s.passedChallenges,c.id+'/'+c.direction);
    s.challenge=null;
   }
  }
  return;
 }
 if(c.kind==='wall'&&c.targetIndex===null)return;
 if(c.kind==='wall'){
  // One gesture owns a short, finite movement. Only measured foot contact
  // advances the index; an obstructed stroke never awards the next foothold.
  c.strokeSeconds=(c.strokeSeconds??0)+dt;
  if(c.strokeSeconds>=EXPEDITION_RULES.wallStrokeTimeoutSeconds){
   c.targetIndex=null;c.strokeTarget=null;c.strokeBlocked=true;
   if(s.grounded&&c.index===(sign>0?0:points.length-1)){
    s.challenge=null;s.landingNotice='雪台边缘没有落脚。用摇杆靠近绳头，再挂绳。';
   }
   return;
  }
 }
 if(c.kind!=='wall'&&!s.grounded)return;
 const walkingWall=c.kind==='wall'&&site.pathModes[Math.min(c.index,c.targetIndex)]==='walk';
 const closeTo=(target,limit)=>walkingWall?s.grounded&&horizontal(p,target)<=limit&&Math.abs(p[1]-target[1])<.6:distance(p,target)<=limit;
 // At the lip, horizontal proximity cannot authorize moving into the wall.
 // First clear the top with the actual capsule foot in both travel directions.
 const reachedCorner=target=>closeTo(target,c.kind==='wall'?.12:.22)&&(c.kind!=='wall'||walkingWall||Math.abs(p[1]-target[1])<.018);
 if(c.kind==='wall'&&closeTo(c.strokeTarget,.055)&&!reachedCorner(points[c.targetIndex])){
  if(!walkingWall)beginWallGrip(s,null);
  else {c.targetIndex=null;c.strokeTarget=null;}
  return;
 }
 const last=sign>0?points.length-1:0;
 // Visit the ordered support path with the actual foot pose. A shortcut to the
 // far side cannot award the unvisited middle of a ladder or ridge.
 while(c.index!==last&&reachedCorner(points[c.index+sign])){
  if(c.kind==='wall'&&!walkingWall){beginWallGrip(s,c.index+sign);return;}
  c.index+=sign;
  if(c.index===last){
   unique(s.passedChallenges,c.id+'/'+c.direction);s.challenge=null;return;
  }
  if(c.kind==='wall'&&c.index===c.targetIndex){c.targetIndex=null;c.strokeTarget=null;return;}
 }
}
function acceptMotion(s,m,dt){
 if(!m||m.ready!==true||m.paused||m.droppedTime)return false;
 if(m.contentVersion!==s.contentVersion||m.routeId!==s.routeId)throw Error('运动器路线版本与当前旅程不同');
 if(!point(m.position)||![m.distanceM,m.gameStationM,m.sourceStationM,m.routeDistanceM,m.facing].every(Number.isFinite)||!Object.hasOwn(stages,m.sectionId))throw Error('运动器缺少有效的位置或路线观测');
 if(m.distanceM+.001<s.pose.distanceM)throw Error('运动器累计位移回退，请检查存档恢复顺序');
 if(horizontal(m.position,s.pose.position)>Math.max(.18,dt*3)||Math.abs(m.position[1]-s.pose.position[1])>Math.max(.4,dt*16))throw Error('位置不连续，请先恢复同一份旅程和运动器存档');
 return true;
}
export function stepEverestExpedition(s,motion,dt,input={x:0,y:0}){
 if(!['active','resting','summit'].includes(s.phase)||!Number.isFinite(dt)||dt<=0||dt>.1||!acceptMotion(s,motion,dt))return;
 const previous=s.pose.position,oldStation=s.gameStationM,wasOnRope=s.challenge?.kind==='wall'&&getExpeditionIntent(s).climbPose;
 const wasBelayed=s.challenge?.recovering||s.challenge?.kind==='bridge'&&getTideBridgeBalance(s,input,conditions(s))?.bracing;
 s.pose={routeId:s.routeId,contentVersion:s.contentVersion,position:[...motion.position],facing:motion.facing,distanceM:motion.distanceM};
 s.gameStationM=motion.gameStationM;s.sourceStationM=motion.sourceStationM;s.routeDistanceM=motion.routeDistanceM;
 s.sectionId=motion.sectionId;
 if(motion.grounded)s.lastSupport={time:s.activeSeconds,position:[...motion.position]};
 // The fixed-step motor can alternate contact/no-contact at a settled foot.
 // Keep the just-measured support only across a small spatial/temporal tolerance.
 s.grounded=!!motion.grounded||!!(s.lastSupport&&s.activeSeconds-s.lastSupport.time<.15&&distance(motion.position,s.lastSupport.position)<.075);
 if(wasBelayed)Object.assign(s.pose,{movementMode:'climb',challengeId:s.challenge.id,supportConstraint:'belay'});
 else if(wasOnRope)Object.assign(s.pose,{movementMode:'climb',challengeId:s.challenge.id,supportConstraint:'rope'});
 if(distance(previous,s.pose.position)>.001)unique(s.exploredSections,s.sectionId);
 const camp=byId(s.manifest.camps,motion.nearbyCamp?.id);
 s.nearbyCampId=camp&&s.grounded&&inCamp(motion.position,camp)?camp.id:null;
 s.nearbyChallengeId=byId(s.manifest.challenges,motion.nearbyChallenge?.id)?.id??null;
 const required=nextPassage(s);
 if(!s.challenge&&withinRopehead(s,required))s.nearbyChallengeId=required.id;
 if(s.nearbyChallengeId)unique(s.encounteredChallenges,s.nearbyChallengeId);
 const physicalCamp=byId(s.manifest.camps,s.nearbyCampId);
 const missing=missingBeforeCamp(s,physicalCamp);
 if(missing)s.nearbyCampId=null;
 if(s.nearbyCampId)unique(s.visitedCamps,s.nearbyCampId);
 if(canEngage(s)&&shouldClipAtEntrance(s,activeSite(s),previous,input))beginChallenge(s);
 if(!inCamp(s.pose.position,s.manifest.camps[0]))s.leftBase=true;
 if(s.phase==='resting'&&(!s.nearbyCampId||s.pendingSupply&&s.pendingSupply.campId!==s.nearbyCampId)){
  s.pendingSupply=null;s.phase='active';
 }
 const c4=s.manifest.sections.find(sec=>sec.id==='c4-summit');
 if(s.gameStationM>c4.gameRangeM[0]&&oldStation<=c4.gameRangeM[0])s.oxygenEnabled=true;
 if(s.oxygenEnabled&&s.direction==='returning'&&s.gameStationM<=c4.gameRangeM[0])s.oxygenEnabled=false;
 const env=conditions(s);
 const c=s.challenge,onRouteClimate=s.snapshot.routeEnvironmentVersion!==undefined;
 const onWall=c?.kind==='wall'&&wallMovementMode(activeSite(s),c)==='climb';
 const moved=distance(previous,s.pose.position)>.0001;
 const moving=onRouteClimate?(onWall?moved:s.grounded&&horizontal(previous,s.pose.position)>.0005)&&!s.observing:moved;
 const action=s.pendingSupply||s.postureChange?'brace':s.phase==='resting'?'rest':c?.recovering?'hang':onWall?(moving&&!c.grip?'climb':'hang'):!moving?'brace':c?.kind==='ridge'?'traverse':c?.kind==='bridge'?'balanceWalk':'walk';
 let walkingSlope=env.slope;
 let effort=c?.kind==='wall'&&!c.recovering&&!c.grip&&moving?CHALLENGE_LINKAGE_RULES.strides[c.stride].effort:1;
 if(onRouteClimate){
  // Charge actual motor metres climbed per active second, once. Route-elevation
  // metres describe the surrounding air, not additional steps in the motor.
  // The shared resource model already applies pack, endurance and impairment.
  walkingSlope=0;
  if(['walk','balanceWalk','traverse','climb'].includes(action)){
   const riseMps=Math.max(0,(s.pose.position[1]-previous[1])/dt);
   const ascentEffort=action==='climb'?1:1+Math.min(.35,.35*riseMps);
   effort*=ascentEffort*env.ambientLoadFactor;
  }
 }else if(Number.isFinite(motion.grade)&&moving&&action==='walk'){
  walkingSlope=clamp(Math.atan(Math.abs(motion.grade))*180/Math.PI,0,60);
 }
 s.resources=resourceStep(s.snapshot,s.resources,action,{...env,slope:walkingSlope},dt*EXPEDITION_RULES.resourceRate,{oxygen:s.oxygenEnabled,oxygenTimeSeconds:dt,effort});
 stepTideBridgeSupport(s,dt,input,env);
 s.activeSeconds+=dt;
 if(stepUnsecuredDescent(s,motion,previous)){
  finish(s,'assisted','失足滑落，无法自行回到路线；队伍正在接应。');
  return;
 }
 if(c)challengeProgress(s,dt);
 if(!s.challenge&&s.grounded){
  delete s.pose.supportConstraint;delete s.pose.challengeId;delete s.pose.movementMode;
  if(!s.nearbyChallengeId||s.nearbyCampId)s.safePose=copy(s.pose);
 }
 if(s.resources.coldLoad>=80){finish(s,'assisted','受冷达到停止线，需要接应。');return;}
 if(s.oxygenEnabled&&s.resources.oxygenSeconds<=0){finish(s,'assisted','高处供氧已用尽，需要接应。');return;}
 if(s.resources.stamina<=0){finish(s,'assisted','体力耗尽，无法自行返回。');return;}
 if(s.pendingSupply){
  s.pendingSupply.remainingSeconds-=dt;
  if(s.pendingSupply.remainingSeconds<=1e-7){
   const r=s.resources;r.fatigue=Math.max(0,r.fatigue-3);r.stamina=Math.min(100-.5*r.fatigue,r.stamina+18);
   r.coldLoad=Math.max(0,r.coldLoad-10);s.claimedCamps.push(s.pendingSupply.campId);
   s.pendingSupply=null;s.phase='active';
  }
 }
 if(s.postureChange){
  s.postureChange.remainingSeconds-=dt;
  if(s.postureChange.remainingSeconds<=1e-7){s.posture=s.postureChange.target;s.postureChange=null;}
 }
 if(s.direction==='outbound'&&!s.summit&&s.nearbyCampId===c4.toId){
  s.summit=true;s.postureChange=null;s.phase='summit';s.challenge=null;s.observing=false;
 }
 if(s.direction==='returning'&&s.nearbyCampId===s.manifest.camps[0].id&&!s.challenge)
  finish(s,s.summit?'complete':'retreated',s.summit?'已登顶并亲自返回大本营。':s.leftBase?'已下撤至大本营。':'在大本营结束行程，尚未离开营地。');
}
export function getExpeditionView(s,input={x:0,y:0}){
 const challenge=s.challenge?copy(s.challenge):null,notice=warning(s),env=conditions(s),bridgeBalance=getTideBridgeBalance(s,input,env);
 if(challenge){
  const projection=nearestChallengePath(activeSite(s),s.pose.position);
  if(challenge.kind==='wall'&&!challenge.recovering&&!challenge.grip&&wallMovementMode(activeSite(s),challenge)==='walk'){
   const start=challenge.direction==='outbound'?0:activeSite(s).pathPoints.length-1;
   challenge.wallTransfer=challenge.index===start?'approach':'exit';
  }
  challenge.progress=challenge.direction==='outbound'?projection.progress:1-projection.progress;
  challenge.pathDistanceM=projection.pathDistanceM;challenge.pathLengthM=activeSite(s).pathLengthM;
  challenge.control=getChallengeControl(s,activeSite(s),env);
 }
 return {phase:s.phase,direction:s.direction,activeSeconds:s.activeSeconds,pose:copy(s.pose),resources:{...s.resources},achievement:getEverestAchievement(s),
  environment:env,bridgeSignal:env.bridgeSignal||null,bridgeBalance,weatherFlow:getWeatherFlow(s,env),safetyLine:tideBridgeSafetyLine(getSafetyLine(s,activeSite(s)),bridgeBalance),clock:getJourneyTime(s.snapshot,s.activeSeconds*EXPEDITION_RULES.resourceRate),
  nearbyCamp:byId(s.manifest.camps,s.nearbyCampId),nearbyChallenge:byId(s.manifest.challenges,s.nearbyChallengeId),
  challenge,posture:s.posture,postureChanging:!!s.postureChange,postureRemainingSeconds:s.postureChange?.remainingSeconds??0,
  postureTarget:s.postureChange?.target??null,supplyRemainingSeconds:s.pendingSupply?.remainingSeconds??0,warning:notice?.message??null,warningKind:notice?.kind??null,availableCommands:actions(s),resumeCommands:resumeCommands(s),oxygenEnabled:s.oxygenEnabled,
  oxygenCapacity:s.snapshot.config.oxygen,estimatedOxygenSeconds:oxygenBudget(s),summit:s.summit,outcome:s.outcome,reason:s.reason,
  exploredSections:[...s.exploredSections],encounteredChallenges:[...s.encounteredChallenges],visitedCamps:[...s.visitedCamps],passedChallenges:[...s.passedChallenges],navigationPassages:navigationFacts(s),claimedCamps:[...s.claimedCamps],protections:s.protections,
  gameStationM:s.gameStationM,sourceStationM:s.sourceStationM,routeDistanceM:s.routeDistanceM,sectionId:s.sectionId,distanceM:s.pose.distanceM,observing:s.observing};
}
export function serializeEverestExpedition(s){
 if(inPassagePreview(s))throw Error('测试起点只在当前页面有效。');
 return copy({...s});
}
export function restoreEverestExpedition(manifest,saved){
 const s=copy(saved);
 if(s?.rulesVersion!==EXPEDITION_RULES.version||s.routeId!==manifest.routeId||s.contentVersion!==manifest.contentVersion)throw Error('旅程存档版本不匹配，请保留原记录');
 if(s.snapshot?.routeEnvironmentVersion!==undefined&&s.snapshot.routeEnvironmentVersion!==EXPEDITION_RULES.routeEnvironmentVersion)throw Error('存档的路线环境规则不匹配，请保留原记录');
 if(!['ready','active','resting','summit','paused','finished'].includes(s.phase)||!['outbound','returning'].includes(s.direction))throw Error('旅程状态无效');
 for(const pose of [s.pose,s.safePose]){
  const b=manifest.terrain.bounds;
  if(!pose||pose.contentVersion!==s.contentVersion||pose.routeId!==s.routeId||!point(pose.position)||!Number.isFinite(pose.distanceM)||pose.distanceM<0||!Number.isFinite(pose.facing)
   ||pose.position[0]<b.minX||pose.position[0]>b.maxX||pose.position[2]<b.minZ||pose.position[2]>b.maxZ)throw Error('存档缺少场内的有效位置');
 }
 if(!Number.isFinite(s.gameStationM)||s.gameStationM<0||s.gameStationM>manifest.route.lengthM+.01
  ||!Number.isFinite(s.sourceStationM)||s.sourceStationM<0||s.sourceStationM>manifest.route.sourceLengthM+.01
  ||!Object.hasOwn(stages,s.sectionId)||!['upright','low'].includes(s.posture))throw Error('存档的路线位置或姿态无效');
 if(!['stamina','fatigue','coldLoad','oxygenSeconds'].every(k=>Number.isFinite(s.resources?.[k])&&s.resources[k]>=0)
  ||!Number.isFinite(s.activeSeconds)||s.activeSeconds<0||!['balance','strength','agility','endurance','carryCapacityKg'].every(k=>Number.isFinite(s.snapshot?.body?.[k]))
  ||!['weightKg','bulk','rigidity','insulation','iceGripBonus'].every(k=>Number.isFinite(s.snapshot?.gear?.[k]))
  ||!['iceTool','fixedRope'].every(k=>Number.isInteger(s.snapshot?.skills?.[k])&&s.snapshot.skills[k]>=0&&s.snapshot.skills[k]<=3)
  ||!['clear','cold'].includes(s.snapshot?.surfaceReport)
  ||!['clear','cold'].includes(s.snapshot.forecast)||!(s.snapshot.config?.oxygen>0)||s.resources.oxygenSeconds>s.snapshot.config.oxygen
  ||s.resources.fatigue>100||s.resources.stamina>100||s.resources.coldLoad>100
  ||!['visitedCamps','claimedCamps','passedChallenges','encounteredChallenges','exploredSections'].every(k=>Array.isArray(s[k])))throw Error('存档资源或出发快照损坏');
 const campIds=manifest.camps.map(c=>c.id),challengeIds=manifest.challenges.map(c=>c.id);
 if(!s.visitedCamps.every(id=>campIds.includes(id))||!s.claimedCamps.every(id=>s.visitedCamps.includes(id))
  ||!s.encounteredChallenges.every(id=>challengeIds.includes(id))||!s.exploredSections.every(id=>Object.hasOwn(stages,id))
  ||!s.passedChallenges.every(fact=>challengeIds.some(id=>fact===id+'/outbound'||fact===id+'/returning')))throw Error('存档包含不属于本路线的探索记录');
 validatePassageHistory(s,manifest);
 if(!Number.isFinite(s.unsecuredDescentM)||s.unsecuredDescentM<0)throw Error('存档缺少当前下滑距离');
 const phase=s.phase==='paused'?s.resumePhase:s.phase;
 if(s.pendingSupply&&(phase!=='resting'||s.pendingSupply.campId!==s.nearbyCampId||
  !campIds.includes(s.pendingSupply.campId)||s.claimedCamps.includes(s.pendingSupply.campId)||
  !(s.pendingSupply.remainingSeconds>0&&s.pendingSupply.remainingSeconds<=EXPEDITION_RULES.supplySeconds)))throw Error('存档补给阶段或剩余时间无效');
 if(s.postureChange&&(phase!=='active'||!['upright','low'].includes(s.postureChange.target)||s.postureChange.target===s.posture||
  !(s.postureChange.remainingSeconds>0&&s.postureChange.remainingSeconds<=RIDGE_POSTURE_CHANGE_SECONDS)))throw Error('存档换姿目标或剩余时间无效');
 if(s.phase==='finished'&&!['complete','retreated','assisted'].includes(s.outcome)||s.phase!=='finished'&&s.outcome!==null)throw Error('存档阶段与结局不一致');
 if(s.phase==='summit'&&!s.summit||s.outcome==='complete'&&!s.summit)throw Error('存档缺少登顶事实');
 if(s.challenge){
  const site=byId(manifest.challenges,s.challenge.id);
  if(!site?.physicalChallengeReady||s.challenge.kind!==site.kind||!['outbound','returning'].includes(s.challenge.direction)||s.challenge.recovering&&(!Array.isArray(s.challenge.recoveryPath)||!s.challenge.recoveryPath.length||!s.challenge.recoveryPath.every(point))||!Number.isInteger(s.challenge.index)||!site.pathPoints[s.challenge.index]||!point(s.challenge.safePosition))throw Error('存档挑战缺少当前版本的支持面');
  if(s.challenge.kind==='bridge'&&(!s.challenge.bridgeSupport||!Number.isFinite(s.challenge.bridgeSupport.capacitySeconds)||s.challenge.bridgeSupport.capacitySeconds<2.5||s.challenge.bridgeSupport.capacitySeconds>5||!Number.isFinite(s.challenge.bridgeSupport.remainingSeconds)||s.challenge.bridgeSupport.remainingSeconds<0||s.challenge.bridgeSupport.remainingSeconds>s.challenge.bridgeSupport.capacitySeconds))throw Error('实验存档缺少有效有限支撑余量');
  if(!['short','long'].includes(s.challenge.stride))throw Error('存档缺少有效的攀爬步幅');
  const c=s.challenge;
  if(typeof c.centering!=='boolean'||typeof c.settling!=='boolean'||typeof c.recoveryBlocked!=='boolean'||!Number.isFinite(c.setupSeconds)||c.setupSeconds<0||!Number.isFinite(c.recoverySeconds)||c.recoverySeconds<0||c.centering&&(c.kind==='wall'||c.recovering)||c.settling&&!c.recovering||c.recoveryBlocked&&!c.recovering)throw Error('存档的桥头站稳或保护状态无效');
  if(s.challenge.grip){
   const g=s.challenge.grip,c=s.challenge,next=c.index+(c.direction==='outbound'?1:-1);
   if(c.kind!=='wall'||c.recovering||!(g.durationSeconds>0&&g.durationSeconds<=CHALLENGE_LINKAGE_RULES.maxGripSeconds)||
    !(g.remainingSeconds>0&&g.remainingSeconds<=g.durationSeconds)||
    g.pendingIndex!==null&&g.pendingIndex!==next||c.targetIndex!==next||!point(c.strokeTarget)||wallMovementMode(site,c)!=='climb')throw Error('存档抓稳阶段或剩余时间无效');
  }else {s.challenge.targetIndex=null;s.challenge.strokeTarget=null;}
 }
 if(s.phase==='paused'&&!['ready','active','resting','summit'].includes(s.resumePhase))throw Error('存档暂停返回点无效');
 if(!['paused','finished'].includes(s.phase)){s.resumePhase=s.phase;s.phase='paused';}
 return attach(s,manifest);
}
