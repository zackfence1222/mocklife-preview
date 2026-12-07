// Executable design rehearsal, not an implementation of the visual/mobile game.
// All numbers are game parameters; active seconds, no physiological prediction.
import { BODY_PROFILES, GEAR_LOADOUTS, clamp, getCapabilities } from './rules.mjs?build=v21.2-20261105-route-stories';
import {getJourneyClimate, normalizeDeparture} from './journey-time.mjs?build=khumbu-field-30';
import {getParticipant,getWallTechnique} from './participant.mjs?build=v21.2-20261105-route-stories';
export { BODY_PROFILES, GEAR_LOADOUTS, getCapabilities };
export const DT = 0.05;
export const MAP = Object.freeze({
  approach: { length:16, slope:8, exposure:.5, rest:[0,8] },
  basin: { length:40, slope:15, exposure:1, rest:[0,18] },
  snow: { length:40, slope:25, exposure:1, rest:[0,20] },
  bridge: { length:18 }, ridge: { length:12, checkpoints:[0,6,12] },
  wall: [ {slope:55,span:.76}, {slope:45,span:.76}, {slope:60,span:.76} ],
  patch: {start:20,end:24,slope:42,looseness:10},
});
export const FORECASTS = {
  clear: {temp:{approach:-18,bridge:-22,basin:-20,wall:-25,camp:-25,snow:-30,ridge:-38},
    wind:{approach:6,basin:8,wall:8,snow:12}, multiplier:1},
  cold: {temp:{approach:-36,bridge:-36,basin:-40,wall:-42,camp:-35,snow:-48,ridge:-48},
    wind:{approach:8,basin:12,wall:10,snow:16}, multiplier:1.15},
};
// A departure includes weather AND an initial surface report. They are separate
// inputs: a cold day does not mathematically imply a rougher ice surface.
export const SURFACE_REPORTS = {clear:{wall:[50,62,50],patch:50},cold:{wall:[62,62,62],patch:62}};
export const DEFAULT_CONFIG = {coldRateCap:.28, oxygen:170, bridgeWind:1, ridgeStrong:28,
  ridgeSupport:12, campSeconds:8, wallNearAmount:4, wallFarAmount:4.4, slowGripRelief:12};
export const RIDGE_SAFETY = Object.freeze({landingSeconds:.6,protectionSeconds:3,returnMarginSeconds:5});
export const MOVEMENT = Object.freeze({walkSpeed:.7,ridgeSpeed:.8,slopeSpeedPenalty:.004,minimumSlopeFactor:.65});
export const BRIDGE_GAIT = Object.freeze({poseSeconds:20,stepSeconds:1,swingStart:.16,plantPhase:.85});
export const RIDGE_POSTURES = Object.freeze({
  upright:Object.freeze({id:'upright',label:'直立快走',speedFactor:1,windExposure:1,effort:1}),
  low:Object.freeze({id:'low',label:'低姿慢行',speedFactor:.65,windExposure:.55,effort:.8}),
});
export const RIDGE_POSTURE_CHANGE_SECONDS=.4;
export function getRidgePosture(run,requested){
  const enabled=run?.config?.ridgePosture===true;
  const selected=enabled&&run?.local?.posture==='low'?'low':'upright';
  const id=enabled&&['upright','low'].includes(requested)?requested:selected;
  const transitionSeconds=!enabled?0:id!==selected?RIDGE_POSTURE_CHANGE_SECONDS:Math.max(0,run?.local?.postureChangeLeft??0);
  return {...RIDGE_POSTURES[id],transitionSeconds,transitioning:transitionSeconds>1e-8,
    fromId:run?.local?.postureFrom??selected,
    transitionProgress:clamp(1-transitionSeconds/RIDGE_POSTURE_CHANGE_SECONDS,0,1)};
}
export function getBridgeFooting(run){
  if(run?.stage!=='bridge'||run.config.bridgeFootsteps!==true)return null;
  const poseTime=clamp(run.p/MAP.bridge.length,0,1)*BRIDGE_GAIT.poseSeconds;
  const step=Math.min(Math.floor(poseTime/BRIDGE_GAIT.stepSeconds+1e-9),19);
  const phase=poseTime/BRIDGE_GAIT.stepSeconds-step;
  const swing=phase>BRIDGE_GAIT.swingStart+1e-8&&phase<BRIDGE_GAIT.plantPhase-1e-8;
  return {poseTime,step,phase,footSide:step%2?'right':'left',swing,
    finishingStep:Number.isFinite(run.local.finishTo)&&run.local.finishTo>run.p+1e-8,
    settled:!swing&&Math.abs(run.local.x??0)<.35&&Math.abs(run.local.v??0)<.15,
    offset:run.local.x??0,velocity:run.local.v??0,plantCount:run.local.plantCount??0,
    lastLandingId:run.local.lastLandingId??null,lastLandingAt:run.local.lastLandingAt??null,
    lastLanding:run.local.lastLanding??null};
}
// An optimistic lower bound, not a forecast of a player's actual completion.
// Even a fresh body must cross the oxygen-enabled snow slope and both ridge
// segments, save the first flag, and pass the final segment's return check.
export function assessDepartureOxygen(body,gear){
  const speed=getCapabilities(body,gear,{stamina:100,fatigue:0,coldLoad:0}).speedMultiplier;
  const snowSeconds=MAP.snow.length/(MOVEMENT.walkSpeed*speed*Math.max(MOVEMENT.minimumSlopeFactor,1-MOVEMENT.slopeSpeedPenalty*MAP.snow.slope));
  const ridgeSeconds=MAP.ridge.length/(MOVEMENT.ridgeSpeed*speed);
  const returnAtSummit=returnSeconds({oxygenEnabled:true},'ridge',MAP.ridge.length);
  const minimum=snowSeconds+ridgeSeconds+RIDGE_SAFETY.landingSeconds+RIDGE_SAFETY.protectionSeconds+returnAtSummit+RIDGE_SAFETY.returnMarginSeconds;
  const budget=gear.oxygenSeconds??DEFAULT_CONFIG.oxygen;
  return {minimumSeconds:minimum,budgetSeconds:budget,marginSeconds:budget-minimum,infeasible:budget<minimum-1e-6,tight:budget-minimum<25};
}
const isImmersive=run=>run.config.gameplayProfile==='immersive-v4';
export function bridgeWind(t) {
  t=((t%24)+24)%24;
  return t<4?10:t<6?10+(t-4)*6:t<11?22:t<14?22-(t-11)*12:t<20?-14:-14+(t-20)*6;
}
export function ridgeWind(t,strong=28) {
  t=((t%36)+36)%36;
  return t<5?strong:t<8?strong-(t-5)*(strong-6)/3:t<26?6:t<29?6+(t-26)*(strong-6)/3:strong;
}
export function environment(run,stage=run.stage,t=run.time,position=run.p) {
  const f=FORECASTS[run.forecast];
  const climate=getJourneyClimate(run,t);
  let wind=f.wind[stage]??0;
  if(stage==='bridge')wind=bridgeWind(t+run.offset)*f.multiplier*run.config.bridgeWind;
  if(stage==='ridge')wind=ridgeWind(t+run.offset,run.config.ridgeStrong)*f.multiplier;
  wind*=climate.windMultiplier;
  const baseWind=wind;
  let windZone='sheltered',windWarning=false,windWarningText='',nextGustSeconds=null,ridgeExposure=0,windGustPhase=null;
  if(stage==='ridge'&&isImmersive(run)){
    const bands=[[2,4.5],[8,10.5]],band=bands.find(([start,end])=>position>=start-.8&&position<end+.5);
    if(band){const [start,end]=band;ridgeExposure=Math.min(clamp((position-(start-.8))/.8,0,1),clamp((end+.5-position)/.5,0,1));
      windZone=position<start?'approach':'exposed';}
    const phase=((t+run.offset)%36+36)%36;
    nextGustSeconds=phase>=8&&phase<26?26-phase:0;
    windGustPhase=nextGustSeconds===0?'gust':nextGustSeconds<=2?'warning':'calm';
    const pulse=clamp((Math.abs(baseWind)/(f.multiplier*climate.windMultiplier)-6)/Math.max(.1,run.config.ridgeStrong-6),0,1);
    const localWind=run.config.ridgeWindFloor+(Math.max(run.config.ridgeWindFloor,run.config.ridgeWindPeak*climate.windMultiplier)-run.config.ridgeWindFloor)*pulse;
    wind=(position<6?1:-1)*(Math.abs(baseWind)+(Math.max(Math.abs(baseWind),localWind)-Math.abs(baseWind))*ridgeExposure);
    const ahead=bands.find(([start])=>start>position),nearAhead=ahead&&ahead[0]-position<=1.2;
    windWarning=windZone!=='sheltered'||!!nearAhead||windGustPhase!=='calm';
    const stopHint=run.config.ridgePosture===true?'松手原地支撑；低姿需单独切换':'松手可压低身体';
    windWarningText=windZone==='exposed'?`暴露风口 · 向${wind>0?'左':'右'}逆风拖动，${stopHint}`:
      windZone==='approach'||nearAhead?'前方暴露风口 · 留意飘雪和旗帜，先准备逆风支撑':
      windGustPhase==='gust'?`阵风正在扫过，${stopHint}`:windWarning?`阵风即将增强，${stopHint}`:'';
  }
  const onPatch=stage==='basin'&&position>=MAP.patch.start&&position<MAP.patch.end&&!run.patchDone;
  return {temp:(f.temp[stage]??f.temp.ridge)+run.temperatureOffset+climate.temperatureDelta,wind,
    baseWind,windZone,windWarning,windWarningText,nextGustSeconds,ridgeExposure,windGustPhase,
    light:climate.light,daylight:climate.daylight,windTimeMultiplier:climate.windMultiplier,
    exposure:MAP[stage]?.exposure??(stage==='wall'?.7:1),slope:onPatch?MAP.patch.slope:MAP[stage]?.slope??0,
    surfaceGrip:onPatch?SURFACE_REPORTS[run.surfaceReport].patch:65,
    ice:onPatch,looseness:onPatch?MAP.patch.looseness:0};
}
export function coldRate(run,env) {
  const demand=clamp((10-env.temp)*1.6+.8*Math.abs(env.wind)*env.exposure,0,100);
  return clamp((demand-run.gear.insulation)/100,-.08,run.config.coldRateCap);
}
const ACTIONS={ walk:[.14,.035],balanceWalk:[.18,.06],climb:[.5,.10],
  traverse:[.25,.08],brace:[.08,.015],hang:[.03,0],rest:[0,0],return:[.091,.02275] };
export function resourceStep(run,resources,action,env,seconds,options={}) {
  const r={...resources},a=getCapabilities(run.body,run.gear,r);
  let [sr,fr]=ACTIONS[action];
  const effort=options.effort??1;
  if(action==='walk'){sr*=1+env.slope/60;fr*=1+env.slope/60;}
  if(action==='climb')sr*=100/(run.body.strength+40)*clamp(run.gear.climbEfficiency??1,.8,1.15);
  sr*=effort;fr*=effort;
  r.fatigue=clamp(r.fatigue+fr*a.fatigueCostMultiplier*seconds,0,100);
  if(action==='rest')r.stamina+=(2+run.body.endurance/50)*seconds;
  r.stamina=clamp(r.stamina-sr*a.staminaCostMultiplier*seconds,0,100-.5*r.fatigue);
  r.coldLoad=clamp(r.coldLoad+coldRate(run,env)*seconds,0,100);
  if(options.oxygen??run.oxygenEnabled){
    // Full-route body/clock calibration changes body seconds only. Oxygen
    // remains an actual active-time budget; legacy callers use one time base.
    const oxygenSeconds=options.oxygenTimeSeconds??seconds;
    if(!Number.isFinite(oxygenSeconds)||oxygenSeconds<0)throw new RangeError('供氧消耗时间必须是非负秒数');
    r.oxygenSeconds=Math.max(0,r.oxygenSeconds-oxygenSeconds);
  }
  return r;
}
function snapshot(run){return {time:+run.time.toFixed(2),stage:run.stage,position:+run.p.toFixed(2),
  ...Object.fromEntries(Object.entries(run.r).map(([k,v])=>[k,+v.toFixed(3)]))};}
function event(run,type,detail={}){run.events.push({type,...snapshot(run),...detail});}
export function makeRun(options={}) {
  const config={...DEFAULT_CONFIG,...options.config};
  // Freeze the compiled loadout at departure. Legacy saves keep their own gear.
  const equipmentSnapshot=options.equipmentSnapshot?structuredClone(options.equipmentSnapshot):null;
  if(equipmentSnapshot?.totals?.oxygenSeconds>0)config.oxygen=equipmentSnapshot.totals.oxygenSeconds;
  const participant=getParticipant({bodyId:options.body??'endurance',techniqueId:options.technique??'guided'});
  if(config.gameplayProfile==='immersive-v4'){
    config.wallNearAmount=Math.min(config.wallNearAmount,1.6);
    config.wallFarAmount=Math.min(config.wallFarAmount,2.1);
    config.ridgeSupport=options.config?.ridgeSupport??30;
    config.ridgeWindFloor=options.config?.ridgeWindFloor??38;
    config.ridgeWindPeak=options.config?.ridgeWindPeak??44;
    config.ridgeInstabilityGain=options.config?.ridgeInstabilityGain??.4;
    config.ridgeBraceExposure=options.config?.ridgeBraceExposure??.2;
  }
  const run={body:structuredClone(BODY_PROFILES[options.body??'endurance']),
    gear:structuredClone(equipmentSnapshot?.totals||GEAR_LOADOUTS[options.gear]||GEAR_LOADOUTS.warm),bodyId:options.body??'endurance',gearId:equipmentSnapshot?.id||options.gear||'warm',equipmentSnapshot,
    techniqueId:participant.techniqueId,skills:{...participant.skills},
    forecast:options.forecast??'clear',surfaceReport:options.surfaceReport??options.forecast??'clear',
    offset:options.offset??0,temperatureOffset:options.temperatureOffset??0,
    departure:normalizeDeparture(options.departure),
    config,time:0,stage:'approach',p:0,oxygenEnabled:false,
    r:{stamina:95,fatigue:10,coldLoad:0,oxygenSeconds:config.oxygen,...options.resources},
    events:[],stageEntries:[],phase:'playing',local:{},pending:null,rested:new Set(),
    finished:false,summit:false,outcome:null,protections:0,campClaimed:false,patchDone:false,
    stopReason:null,minStamina:100,maxCold:0,wallChoices:[],ridgeWait:0,rests:0,
    policyMemory:{},paused:false,uiHint:null,restRequest:null,observations:{},criticalReason:null};
  enter(run,'approach'); return run;
}
export function enter(run,stage) {
  run.stage=stage;run.p=0;run.phase='playing';run.local={};run.pending=null;
  if(stage==='bridge')run.local={x:0,v:0,outside:0,land:0,needsRelease:false};
  if(stage==='wall')run.local={group:0,path:null,step:0,amount:0,phase:'select',bearing:0,needsRelease:false};
  if(stage==='ridge')run.local={z:0,saved:0,land:0,departed:false,needsRelease:false};
  if(stage==='snow')run.oxygenEnabled=true;
  run.stageEntries.push(snapshot(run));event(run,'enter',{entered:stage});
}
function criticalReason(run,r=run.r){return r.coldLoad>=80?'cold':run.oxygenEnabled&&r.oxygenSeconds<=0?'oxygen':null;}
function hardStop(run,r=run.r){return criticalReason(run,r)??(r.stamina<3?'stamina':null);}
function enforceCritical(run){
  const reason=run.criticalReason??criticalReason(run);
  if(!reason)return false;
  run.criticalReason=reason;run.stopReason=reason;
  event(run,'criticalState',{reason});finish(run,'assisted');return true;
}
function spend(run,action,dt,env=environment(run),options={}) {
  run.r=resourceStep(run,run.r,action,env,dt,options);run.time+=dt;
  run.minStamina=Math.min(run.minStamina,run.r.stamina);run.maxCold=Math.max(run.maxCold,run.r.coldLoad);
  return !enforceCritical(run);
}
function beginPending(run,kind,seconds,detail={}){run.phase=kind;run.pending={kind,left:seconds,...detail};}
export function protect(run,reason='操作失误',forceReturn=false) {
  if(run.pending||run.finished)return false;
  const failureContext=reason==='梯桥越界'?{kind:'bridge-balance',lean:Math.sign(run.local.x),offset:run.local.x,outsideSeconds:run.local.outside,...(run.config.bridgeFootsteps===true?{footing:getBridgeFooting(run),wind:environment(run).wind}:{})}:
    reason==='山脊失衡'?{kind:'ridge-wind',...run.observations.ridge,instability:run.local.z}:null;
  if(run.stage==='wall')run.local.committed=false;
  run.protections++;
  run.r.fatigue=clamp(run.r.fatigue+2,0,100);
  run.r.stamina=clamp(run.r.stamina-6,0,100-.5*run.r.fatigue);
  event(run,'protection',{reason,failureContext});
  beginPending(run,'protect',3,{forceReturn});return true;
}
function resetAfterProtection(run) {
  if(run.stage==='bridge'){run.p=0;run.local={x:0,v:0,outside:0,land:0,needsRelease:true};}
  if(run.stage==='wall'){Object.assign(run.local,{amount:0,phase:run.local.path?'ready':'select',bearing:0,needsRelease:true,committed:false});}
  if(run.stage==='ridge'){run.p=run.local.saved;Object.assign(run.local,{z:0,land:0,departed:false,needsRelease:true});}
  if(run.stage==='basin'){run.p=MAP.patch.start;run.patchDone=true;run.local={};}
}
export function returnSeconds(run,stage=run.stage,p=run.p) {
  if(!run.oxygenEnabled)return {approach:10,bridge:15,basin:18,wall:20,camp:20}[stage]??20;
  const highDistance=stage==='snow'?p:40+p;
  return 10+20*clamp(highDistance/52,0,1);
}
function returnEnv(run,stage,t=run.time,position=run.p) {
  const e=environment(run,stage,t,position);e.exposure=.5;
  const strong=Math.max(run.config.ridgeStrong*FORECASTS[run.forecast].multiplier*e.windTimeMultiplier,isImmersive(run)?Math.abs(e.wind):0);
  e.wind=run.oxygenEnabled?strong:
    Math.max(Math.abs(e.wind),22*FORECASTS[run.forecast].multiplier*e.windTimeMultiplier);
  return e;
}
export function forecastReturn(run,r=run.r,stage=run.stage,p=run.p,extraSeconds=0,activeSeconds=run.time) {
  let q={...r},maxCold=q.coldLoad,minStamina=q.stamina,minOxygen=q.oxygenSeconds;
  const duration=returnSeconds(run,stage,p)+extraSeconds,env=returnEnv(run,stage,activeSeconds,p),increment=run.departure?DT:.1;
  for(let t=0;t<duration-1e-9;t+=increment){q=resourceStep(run,q,'return',run.departure?returnEnv(run,stage,activeSeconds+t,p):env,Math.min(increment,duration-t));
    maxCold=Math.max(maxCold,q.coldLoad);minStamina=Math.min(minStamina,q.stamina);minOxygen=Math.min(minOxygen,q.oxygenSeconds);}
  return {duration,resources:q,maxCold,minStamina,minOxygen,
    possible:minStamina>=3&&maxCold<80&&(!run.oxygenEnabled||minOxygen>0)};
}
export function canReturn(run,r=run.r,stage=run.stage,p=run.p,buffer=5) {
  const f=forecastReturn(run,r,stage,p,buffer);
  return f.possible&&f.resources.stamina>=5;
}
function isWalkingRestPoint(run){return MAP[run.stage]?.rest?.some(p=>Math.abs(run.p-p)<.001)??false;}
export function canRestHere(run){
  return isWalkingRestPoint(run)||(run.stage==='bridge'&&run.p===0)||
    (run.stage==='wall'&&run.local.step===0&&['select','ready'].includes(run.local.phase));
}
function resolveExhaustion(run){
  if(run.r.stamina>=3)return false;
  if(canRestHere(run)){
    run.uiHint='先在这里休息恢复，或选择下撤';
    if(!run.local.recoveryNeeded){run.local.recoveryNeeded=true;event(run,'recoveryNeeded');}
  }else if(run.stage==='wall'&&run.local.phase==='ready'){
    wallBacktrack(run);event(run,'lowerToRestPoint');
  }else startReturn(run,'体力耗尽且无法到达休息点',true);
  return true;
}
export function canRecoverAtSafety(run) {
  if(!isWalkingRestPoint(run)||run.r.coldLoad>=80||(run.oxygenEnabled&&run.r.oxygenSeconds<=0))return false;
  let q={...run.r};
  for(let t=0;t<10-1e-8;t+=.1)q=resourceStep(run,q,t<2?'brace':'rest',{...environment(run,run.stage,run.time+t),exposure:.2},.1);
  if(!run.departure)return canReturn(run,q);
  const back=forecastReturn(run,q,run.stage,run.p,5,run.time+10);
  return back.possible&&back.resources.stamina>=5;
}
export function startReturn(run,reason='主动下撤',assisted=false) {
  if(run.finished||run.phase==='returning')return;
  if(run.stage==='wall')run.local.committed=false;
  const possible=!assisted&&forecastReturn(run).possible;
  event(run,'returnStarted',{reason,mode:possible?'independent':'assisted'});
  run.stopReason=reason;
  if(!possible){finish(run,'assisted');return;}
  beginPending(run,'returning',returnSeconds(run),{env:returnEnv(run,run.stage),sourceStage:run.stage});
}
function finish(run,mode) {
  run.outcome=run.summit?(mode==='independent'?'complete':'summit_assisted'):(mode==='independent'?'retreated':'assisted');
  run.finished=true;run.phase='result';run.pending=null;event(run,'finish',{outcome:run.outcome});
}
export function requestRetreat(run) {
  if(run.finished||run.phase==='returning')return false;
  if(run.pending){
    if(['rest','camp'].includes(run.pending.kind)){
      run.pending=null;run.phase='playing';startReturn(run,'休整中主动下撤');
    }else run.pending.forceReturn=true;
    return true;
  }
  const exposed=(run.stage==='bridge'&&run.p>0)||(run.stage==='ridge'&&run.p>run.local.saved)||
    (run.stage==='wall'&&run.local.phase==='moving');
  if(exposed){if(run.stage==='wall')run.local.committed=false;beginPending(run,'withdraw',3,{forceReturn:true});event(run,'withdraw');}
  else startReturn(run);return true;
}
export function rest(run,seconds=10) {
  const safe=canRestHere(run);
  if(!safe||run.pending||run.finished||run.r.coldLoad>=80)return false;
  if(run.r.stamina>=100-.5*run.r.fatigue-1e-6)return false;
  beginPending(run,'rest',Math.min(10,seconds),{setupLeft:2});run.rests++;event(run,'restStarted');return true;
}
export function requestRest(run,seconds=10){
  if(rest(run,seconds))return true;
  const next=MAP[run.stage]?.rest?.find(p=>p>run.p+.001);
  if(next===undefined||run.pending||run.finished)return false;
  if(!run.restRequest){run.restRequest={stage:run.stage,position:next,seconds};event(run,'restBooked',{atPosition:next});}
  return true;
}
function pendingStep(run,dt) {
  const p=run.pending;dt=Math.min(dt,p.left);
  let env=p.kind==='returning'&&run.departure?returnEnv(run,p.sourceStage??run.stage):p.env??environment(run),action='brace';
  if(p.kind==='rest'){action=p.setupLeft>0?'brace':'rest';env={...env,exposure:.2};p.setupLeft=Math.max(0,p.setupLeft-dt);}
  if(p.kind==='returning')action='return';
  if(p.kind==='camp'){action='brace';env={...env,exposure:.05};}
  if(p.kind==='retract')action='brace';
  if(p.kind==='rest'&&run.oxygenEnabled){
    const next=resourceStep(run,run.r,action,env,dt);
    const predicted=forecastReturn(run,next,run.stage,run.p,5,run.time+dt).resources;
    // A rest exists to restore stamina. Low stamina itself must not forbid it.
    // Oxygen and exposure continue limiting how long recovery can last.
    if(predicted.coldLoad>=80||predicted.oxygenSeconds<=0){
      run.pending=null;run.phase='playing';startReturn(run,'休息将触及返程余量');return;
    }
  }
  if(!spend(run,action,dt,env))return;p.left-=dt;
  // Only the resource rule runs during recovery; no nested local hazard judging.
  if(p.kind==='rest'&&(run.r.stamina>=100-.5*run.r.fatigue-1e-6||hardStop(run)==='cold'))p.left=0;
  if(p.left>1e-8)return;
  run.pending=null;run.phase='playing';
  if(p.kind==='returning'){finish(run,hardStop(run)?'assisted':'independent');return;}
  if(p.kind==='protect'||p.kind==='withdraw'){
    resetAfterProtection(run);event(run,'recovered');
    if(p.forceReturn)startReturn(run,'保护后结束上行');
    else resolveExhaustion(run);
    return;
  }
  if(p.kind==='rest'){event(run,'restEnded');resolveExhaustion(run);return;}
  if(p.kind==='retract'){run.local.amount=0;run.local.phase='ready';event(run,'retracted');if(p.forceReturn)startReturn(run,'撤回后主动下撤');return;}
  if(p.kind==='backtrack'){run.local={group:run.local.group,path:null,step:0,amount:0,phase:'select',bearing:0};event(run,'groupEntrance');if(p.forceReturn)startReturn(run,'回入口后主动下撤');return;}
  if(p.kind==='camp'){
    if(!run.campClaimed){run.r.fatigue=Math.max(0,run.r.fatigue-3);run.r.coldLoad=Math.max(0,run.r.coldLoad-15);
      run.r.stamina=Math.min(100-.5*run.r.fatigue,run.r.stamina+25);run.campClaimed=true;event(run,'campBenefit');}
    enter(run,'snow');
  }
}
export function wallGestureTarget(run) {
  if(run?.stage!=='wall'||!['near','far'].includes(run.local?.path))return 0;
  const group=run.local.group??0,step=run.local.step??0,far=run.local.path==='far';
  if(group<0||group>=MAP.wall.length||step<0||step>=(far?2:3))return 0;
  const alternating=(group+step)%2===0?-1:1;
  return far?-alternating:alternating;
}
export function wallAssessment(run,path,resources=run.r,group=run.local.group) {
  const m=MAP.wall[group],surface=SURFACE_REPORTS[run.surfaceReport].wall[group];
  const a=getCapabilities(run.body,run.gear,resources,surface,true),far=path==='far';
  const demand=20+.55*m.slope;
  // Small nearby footholds already provide 15 support. In the gesture profile,
  // the fixed rope provides 14 support for the larger move; it never extends
  // the body's reach or overrides a negative remaining grip margin.
  const supportBonus=far?(isImmersive(run)?14:0):15;
  const margin=a.grip+supportBonus-demand-(far?4:0);
  return {reachable:(far?m.span:.55)<=a.maxReach,margin,
    seconds:(far?run.config.wallFarAmount:run.config.wallNearAmount)/a.speedMultiplier,
    effort:far?1.7:1,steps:far?2:3,ability:a,supportBonus,technique:getWallTechnique(run,path)};
}
export function assessWallPath(run,path) {
  let q={...run.r};let time=0;
  for(let step=0;step<(path==='far'?2:3);step++){
    const a=wallAssessment(run,path,q);
    if(!a.reachable||a.margin<0)return {feasible:false,reason:!a.reachable?'够不到':'抓地不足',time,resources:q};
    // Predict the entire group using the same resource rules, includes 0.4s handoff allowance.
    for(let t=0;t<a.seconds+.4-1e-9;t+=.1)q=resourceStep(run,q,'climb',environment(run,'wall',run.time+time+t),Math.min(.1,a.seconds+.4-t),{effort:a.effort});
    for(let t=0;t<a.technique.bearingSeconds-1e-9;t+=.1)q=resourceStep(run,q,'brace',environment(run,'wall',run.time+time+a.seconds+.4+t),Math.min(.1,a.technique.bearingSeconds-t));
    time+=a.seconds+.4+a.technique.bearingSeconds;
    if(q.stamina<8||q.coldLoad>=78)return {feasible:false,reason:'整段余量不足',time,resources:q};
    const end=wallAssessment(run,path,q);
    if(!end.reachable||end.margin<0)return {feasible:false,reason:'后续支点不可行',time,resources:q};
  }
  return {feasible:true,time,resources:q,cost:run.r.stamina-q.stamina};
}
export function wallBacktrack(run) {
  if(run.stage!=='wall'||run.pending||run.local.phase==='select')return false;
  run.local.committed=false;
  beginPending(run,'backtrack',.6+run.local.step*1.5);event(run,'wallBacktrack');return true;
}
export function ridgeBudget(run,options={}) {
  const profile=getRidgePosture(run,options.posture??run.local.posture);
  const fromCurrent=run.config.ridgePosture===true&&(options.fromCurrent??run.local.departed);
  let q={...run.r},p=fromCurrent?run.p:run.local.saved,elapsed=0;
  if(run.config.ridgePosture===true&&profile.transitionSeconds>0){
    const atSaved=Math.abs(p-run.local.saved)<1e-6&&!run.local.departed;
    for(let t=0;t<profile.transitionSeconds-1e-9;t+=DT){
      const dt=Math.min(DT,profile.transitionSeconds-t),env=environment(run,'ridge',run.time+elapsed,p);
      q=resourceStep(run,q,'brace',{...env,exposure:atSaved?.25:isImmersive(run)?run.config.ridgeBraceExposure:1},dt);
      elapsed+=dt;
    }
  }
  while(p<run.local.saved+6-1e-8&&elapsed<60){
    const a=getCapabilities(run.body,run.gear,q);
    p=Math.min(run.local.saved+6,p+MOVEMENT.ridgeSpeed*a.speedMultiplier*profile.speedFactor*.1);
    const env=environment(run,'ridge',run.time+elapsed,p);
    q=resourceStep(run,q,'traverse',{...env,wind:Math.max(Math.abs(env.wind),run.config.ridgeStrong*FORECASTS[run.forecast].multiplier*env.windTimeMultiplier)},.1,{effort:profile.effort});
    elapsed+=.1;
  }
  // One protection cost plus 3 recovery seconds, and 5 seconds of return margin.
  q.fatigue=clamp(q.fatigue+2,0,100);q.stamina=clamp(q.stamina-6,0,100-.5*q.fatigue);
  // A protection is exposed on the ridge until it completes, just like the
  // actual pending protection. Return shelter applies only after that move.
  if(run.departure){
    for(let t=0;t<3-1e-9;t+=DT)q=resourceStep(run,q,'brace',{...returnEnv(run,'ridge',run.time+elapsed+t),exposure:1},DT);
  }else q=resourceStep(run,q,'brace',{...returnEnv(run,'ridge'),exposure:1},3);
  const back=forecastReturn(run,q,'ridge',p,RIDGE_SAFETY.returnMarginSeconds,run.time+elapsed+RIDGE_SAFETY.protectionSeconds);
  const reasons=[];
  if(back.maxCold>=80)reasons.push('cold');
  if(back.minStamina<5)reasons.push('stamina');
  if(back.minOxygen<=0)reasons.push('oxygen');
  return {allowed:reasons.length===0, reasons,moveSeconds:elapsed,
    requiredOxygen:elapsed+RIDGE_SAFETY.protectionSeconds+returnSeconds(run,'ridge',p)+RIDGE_SAFETY.returnMarginSeconds,
    afterReturn:back.resources,...(run.config.ridgePosture===true?{posture:profile.id,speedFactor:profile.speedFactor,effort:profile.effort,windExposure:profile.windExposure,transitionSeconds:profile.transitionSeconds}:{} )};
}
function walkStep(run,input,dt) {
  const m=MAP[run.stage],env=environment(run),a=getCapabilities(run.body,run.gear,run.r);
  if(canRestHere(run)&&run.r.stamina<3){resolveExhaustion(run);spend(run,'hang',dt,{...env,exposure:.2});return;}
  if(run.local.recoveryNeeded){
    if(!run.oxygenEnabled||canReturn(run))run.local.recoveryNeeded=false;
    else if(canRecoverAtSafety(run)){
      run.uiHint='先在安全点休息恢复，再决定继续或下撤';spend(run,'hang',dt,{...env,exposure:.2});return;
    }else {startReturn(run,'已无恢复并返回的余量');return;}
  }
  let mode=input.slow?.65:1;
  const baseGrip=getCapabilities(run.body,run.gear,run.r,env.surfaceGrip,env.ice).grip;
  const baseMargin=baseGrip-(20+.55*env.slope+env.looseness);
  run.observations.footing={baseMargin,currentMargin:baseMargin+(input.slow?run.config.slowGripRelief:0),
    slowRelief:input.slow?run.config.slowGripRelief:0,slope:env.slope,grip:baseGrip,ice:env.ice};
  if(env.ice){
    run.local.patchEvidence??={baseMargin,currentMargin:run.observations.footing.currentMargin,
      slowRelief:run.observations.footing.slowRelief,avoidedBySlow:false};
    if(input.slow&&baseMargin<0&&run.observations.footing.currentMargin>=0)
      Object.assign(run.local.patchEvidence,{baseMargin,currentMargin:run.observations.footing.currentMargin,
        slowRelief:run.config.slowGripRelief,avoidedBySlow:true});
  }
  if(run.stage==='basin'&&!run.patchDone&&run.p>=MAP.patch.start-1e-6){
    const surface=SURFACE_REPORTS[run.surfaceReport].patch;
    const grip=getCapabilities(run.body,run.gear,run.r,surface,true).grip;
    const margin=grip-(20+.55*MAP.patch.slope+MAP.patch.looseness)+(input.slow?run.config.slowGripRelief:0);
    if(margin<0){
      if(!run.local.patch){run.local.patch='auto';run.local.timer=0;event(run,'slipSign',{margin});}
      mode=.65;run.local.timer+=dt;
      if(run.local.patch==='auto'&&run.local.timer>=1){
        if(margin+(input.slow?0:run.config.slowGripRelief)>=3){run.patchDone=true;run.local={};event(run,'slipAutoRecovered');}
        else {run.local={patch:'warning',timer:0};event(run,'slipWarning');}
      } else if(run.local.patch==='warning'&&run.local.timer>=1){
        run.local={patch:'manual',timer:0,x:.65,stable:0,outside:0};event(run,'slipTakeover');
      }
      if(run.local.patch==='manual'){
        run.local.x+=(.12+.012*env.wind+1.2*a.correctionStrength*(input.u??0)-.15*run.local.x)*dt;
        run.local.stable=Math.abs(run.local.x)<=.25?run.local.stable+dt:0;
        run.local.outside=Math.abs(run.local.x)>1?run.local.outside+dt:0;
        if(!spend(run,'brace',dt,env))return;
        if(run.local.stable>=.8){run.patchDone=true;run.local={};event(run,'slipSaved');}
        else if(run.local.timer>=4||run.local.outside>=.6){protect(run,'打滑未稳住');}
        return;
      }
      if(run.local.patch==='warning'){spend(run,'brace',dt,env);return;}
    }else if(run.p>=MAP.patch.end){run.patchDone=true;event(run,'patchPassed',run.local.patchEvidence??{});}
  }
  // Stop exactly at authored rest points, so a policy cannot skip one due to integration step.
  const nextRest=m.rest.find(p=>p>run.p+1e-6),speed=MOVEMENT.walkSpeed*a.speedMultiplier*Math.max(MOVEMENT.minimumSlopeFactor,1-MOVEMENT.slopeSpeedPenalty*env.slope)*mode;
  run.p=Math.min(m.length,nextRest??m.length,run.p+speed*dt);
  if(!spend(run,'walk',dt,env,{effort:mode===.65?.8:1}))return;
  if(run.restRequest&&run.restRequest.stage===run.stage&&Math.abs(run.p-run.restRequest.position)<.001){
    const seconds=run.restRequest.seconds;run.restRequest=null;
    if(rest(run,seconds)){event(run,'bookedRestStarted');return;}
  }
  if(run.oxygenEnabled&&!canReturn(run)){
    if(canRecoverAtSafety(run)){run.local.recoveryNeeded=true;event(run,'recoveryNeeded');}
    else startReturn(run,'返程余量用尽');
    return;
  }
  if(resolveExhaustion(run))return;
  if(run.p>=m.length-1e-9){
    if(run.stage==='approach')enter(run,'bridge');else if(run.stage==='basin')enter(run,'wall');else enter(run,'ridge');
  }
}
function bridgeStep(run,input,dt) {
  if(run.config.bridgeFootsteps===true)return bridgeFootstepStep(run,input,dt);
  const l=run.local,a=getCapabilities(run.body,run.gear,run.r),e=environment(run);
  if(!input.held)l.needsRelease=false;
  if(run.p===0&&run.r.stamina<3){run.uiHint='在桥头休息或下撤';spend(run,'hang',dt,{...e,exposure:.2});return;}
  const held=!!input.held&&!l.needsRelease;
  const moving=held&&run.p<MAP.bridge.length;
  const selfCorrection=.15+(isImmersive(run)?.18*clamp((16-Math.abs(e.wind))/6,0,1):0);
  l.v=held?.012*e.wind+(moving?.04*Math.sin(2*Math.PI*run.time/3):0)+a.correctionStrength*(input.u??0)-selfCorrection*l.x:
    .012*e.wind-(.65+.003*a.balance)*l.x;
  l.x+=l.v*dt;if(moving)run.p=Math.min(MAP.bridge.length,run.p+(isImmersive(run)?.95:.7)*a.speedMultiplier*dt);
  if(!spend(run,moving?'balanceWalk':'brace',dt,e))return;
  l.outside=Math.abs(l.x)>1?l.outside+dt:0;
  if(l.outside>=.6){protect(run,'梯桥越界');return;}
  if(run.r.stamina<3){if(run.p>0)protect(run,'身体停止线',false);else resolveExhaustion(run);return;}
  l.land=run.p>=MAP.bridge.length&&Math.abs(l.x)<=.35&&Math.abs(l.v)<.15?l.land+dt:0;
  if(l.land>=.6){event(run,'bridgePassed');enter(run,'basin');}
}
function bridgeFootstepStep(run,input,dt){
  const l=run.local,a=getCapabilities(run.body,run.gear,run.r),e=environment(run);
  if(!input.held)l.needsRelease=false;
  if(run.p===0&&run.r.stamina<3){run.uiHint='在桥头休息或下撤';spend(run,'hang',dt,{...e,exposure:.2});return;}
  const held=!!input.held&&!l.needsRelease,foot=getBridgeFooting(run);
  if(held)l.finishTo=null;
  else if(foot.swing&&!Number.isFinite(l.finishTo))l.finishTo=(foot.step+BRIDGE_GAIT.plantPhase)/BRIDGE_GAIT.poseSeconds*MAP.bridge.length;
  const moving=run.p<MAP.bridge.length&&(held||(Number.isFinite(l.finishTo)&&l.finishTo>run.p+1e-8));
  const damping=moving?.8+.002*a.balance:1.8+.003*a.balance;
  const spring=moving?.18+.003*a.balance:.65+.003*a.balance;
  l.v+=(.014*e.wind+a.correctionStrength*(input.u??0)-damping*l.v-spring*l.x)*dt;
  const oldPose=foot.poseTime;
  if(moving)run.p=Math.min(MAP.bridge.length,held?MAP.bridge.length:l.finishTo,run.p+.95*a.speedMultiplier*dt);
  const newPose=run.p/MAP.bridge.length*BRIDGE_GAIT.poseSeconds,plants=[];
  for(let i=Math.max(0,Math.floor(oldPose));i<BRIDGE_GAIT.poseSeconds;i++){
    const at=i+BRIDGE_GAIT.plantPhase;if(at>newPose+1e-8)break;
    if(at>oldPose+1e-8){const side=i%2?'right':'left',impulse=(i%2?1:-1)*(.07+.08*a.loadRatio);l.v+=impulse;l.plantCount=(l.plantCount??0)+1;plants.push({step:i,landingNumber:l.plantCount,footSide:side,poseTime:at,activeTime:run.time+dt*(at-oldPose)/Math.max(1e-8,newPose-oldPose),impulse});}
  }
  l.x+=l.v*dt;
  if(Number.isFinite(l.finishTo)&&run.p>=l.finishTo-1e-8)l.finishTo=null;
  run.observations.bridge={...getBridgeFooting(run),moving,held,wind:e.wind,
    outward:Math.abs(l.x)>.5&&l.x*l.v>0,automatic:Math.abs(l.x)<.35};
  if(!spend(run,moving?'balanceWalk':'brace',dt,e))return;
  for(const plant of plants){l.lastLanding={...plant};l.lastLandingId=plant.landingNumber;l.lastLandingAt=plant.activeTime;event(run,'bridgeFootPlant',plant);}
  Object.assign(run.observations.bridge,getBridgeFooting(run));
  l.outside=Math.abs(l.x)>1?l.outside+dt:0;
  if(l.outside>=.6){protect(run,'梯桥越界');return;}
  if(run.r.stamina<3){if(run.p>0)protect(run,'身体停止线',false);else resolveExhaustion(run);return;}
  l.land=run.p>=MAP.bridge.length&&Math.abs(l.x)<=.35&&Math.abs(l.v)<.15?l.land+dt:0;
  if(l.land>=.6){event(run,'bridgePassed');enter(run,'basin');}
}
function wallStep(run,input,dt,commitMove=false) {
  const l=run.local,e=environment(run);
  const reach=isImmersive(run)?(Number.isFinite(input.reach)?clamp(input.reach,0,1):0):1;
  if(!input.held)l.needsRelease=false;
  if(run.r.stamina<3&&['select','ready'].includes(l.phase)){
    resolveExhaustion(run);if(!run.pending&&!run.finished)spend(run,'hang',dt,e);return;
  }
  if(l.needsRelease){spend(run,'hang',dt,e);return;}
  if(l.phase==='select'){
    if(input.path){const check=assessWallPath(run,input.path);
      if(check.feasible){l.path=input.path;l.phase='ready';l.step=0;run.wallChoices.push({group:l.group,path:input.path,time:run.time});event(run,'wallChoice',{group:l.group,path:input.path});}
      else event(run,'invalidPath',{path:input.path,reason:check.reason});}
    spend(run,'hang',dt,e);return;
  }
  if(l.phase==='bearing'){
    if(!spend(run,'brace',dt,e))return;l.bearing+=dt;
    if(run.r.stamina<3){protect(run,'承重时身体停止线',false);return;}
    if(l.bearing>=getWallTechnique(run).bearingSeconds){l.step++;l.amount=0;l.phase='ready';l.bearing=0;l.committed=false;event(run,'footholdSaved',{group:l.group,step:l.step});
      if(l.step>=(l.path==='far'?2:3)){l.group++;event(run,'wallGroupPassed');
        if(l.group>=3){enter(run,'camp');beginPending(run,'camp',run.config.campSeconds);return;}
        Object.assign(l,{path:null,step:0,phase:'select'});
      }}return;
  }
  const a=wallAssessment(run,l.path),target=l.path==='far'?run.config.wallFarAmount:run.config.wallNearAmount;
  if(commitMove&&!l.committed&&['ready','moving'].includes(l.phase)){
    if(a.reachable&&a.margin>=0&&run.r.stamina>8){
      const expected=wallGestureTarget(run),aim=Number.isFinite(input.wallAim)?clamp(input.wallAim,-1,1):0;
      if(run.config.wallDirectionalGestures===true&&expected*aim<a.technique.aimThreshold){
        l.committed=false;beginPending(run,'retract',.6,{aimMiss:true});
        event(run,'wallAimMiss',{expected,aim,group:l.group,step:l.step,technique:a.technique});pendingStep(run,dt);return;
      }
      if(l.phase==='ready')event(run,'wallMove');
      l.committed=true;l.phase='moving';event(run,'wallMoveCommitted',{group:l.group,step:l.step,technique:a.technique});
    }else{
      run.uiHint='当前身体不能完成这一步，休息、回入口或下撤';
      event(run,'wallMoveRejected',{reason:!a.reachable?'够不到':a.margin<0?'抓地不足':'体力不足'});
    }
  }
  if(run.config.wallDirectionalGestures===true&&!l.committed&&['ready','moving'].includes(l.phase)){
    spend(run,'hang',dt,e);return;
  }
  if(l.phase==='ready'){
    if(input.held&&reach>0){if(a.reachable&&a.margin>=0&&run.r.stamina>8){l.phase='moving';event(run,'wallMove');}
      else {run.uiHint='退回本组入口或下撤';if(input.backtrack)wallBacktrack(run);}}
    spend(run,'hang',dt,e);return;
  }
  if(!input.held&&!l.committed){
    if(l.amount>=target){l.phase='bearing';l.bearing=0;event(run,'weightTransfer');}
    else {beginPending(run,'retract',.6);event(run,'earlyRelease');}
    spend(run,'brace',dt,e);return;
  }
  // Contact is visible; holding beyond it keeps effort, without an arbitrary fail countdown.
  const before=l.amount;
  const requestedReach=l.committed?1:reach;
  l.amount=Math.min(target,Math.max(before,Math.min(target*requestedReach,before+a.ability.speedMultiplier*dt)));
  const effortAction=l.amount>before||(requestedReach>=1&&l.amount>=target)?'climb':'hang';
  if(!spend(run,effortAction,dt,e,{effort:a.effort}))return;
  if(before<target&&l.amount>=target)event(run,'footholdContact',{group:l.group,step:l.step});
  if(!a.reachable||a.margin<0||run.r.stamina<3){protect(run,'上移中不能继续',false);return;}
  if(l.committed&&l.amount>=target){l.phase='bearing';l.bearing=0;event(run,'weightTransfer',{automatic:true});}
}
function ridgeStep(run,input,dt) {
  const l=run.local,e=environment(run),a=getCapabilities(run.body,run.gear,run.r);
  if(run.config.ridgePosture===true&&['upright','low'].includes(input.ridgePosture)&&input.ridgePosture!==(l.posture??'upright')&&!(l.postureChangeLeft>1e-8)){
    l.postureFrom=l.posture??'upright';l.posture=input.ridgePosture;l.postureChangeLeft=RIDGE_POSTURE_CHANGE_SECONDS;
    event(run,'ridgePostureChanged',{posture:l.posture,from:l.postureFrom,seconds:RIDGE_POSTURE_CHANGE_SECONDS});
  }
  const profile=getRidgePosture(run);
  if(!input.held)l.needsRelease=false;
  const atSaved=Math.abs(run.p-l.saved)<1e-6&&!l.departed;
  if(atSaved&&!canReturn(run)){startReturn(run,'等待已触及返程余量');return;}
  if(atSaved&&input.held&&!l.needsRelease&&!profile.transitioning){
    const budget=ridgeBudget(run);
    if(!budget.allowed){event(run,'upwardBlocked',{reasons:budget.reasons,oxygenRequired:budget.requiredOxygen,
      afterReturn:budget.afterReturn});startReturn(run,`下一段与返程余量不足 ${budget.reasons.join('/')}`);return;}
    l.departed=true;
  }
  const moving=l.departed&&input.held&&run.p<l.saved+6&&!profile.transitioning;
  const exposure=atSaved&&!moving?.25:isImmersive(run)&&!moving?run.config.ridgeBraceExposure:1;
  const support=a.balance+((input.u??0)*e.wind<0?run.config.ridgeSupport*Math.abs(input.u):0)+(moving?0:18);
  const windExposure=moving?exposure*profile.windExposure:exposure;
  const demand=20+1.2*Math.abs(e.wind)*windExposure+(moving?12:0),margin=support-demand;
  run.observations.ridge={support,demand,margin,exposure,wind:e.wind,...(run.config.ridgePosture===true?{posture:profile.id,windExposure,speedFactor:profile.speedFactor,effort:moving?profile.effort:1}:{})};
  const instabilityGain=isImmersive(run)&&e.ridgeExposure>0?run.config.ridgeInstabilityGain:.12;
  const instabilityRate=margin<0?-instabilityGain*margin:-3;
  l.z=clamp(l.z+(isImmersive(run)?Math.min(4.2,instabilityRate):instabilityRate)*dt,0,10);
  if(moving)run.p=Math.min(l.saved+6,run.p+MOVEMENT.ridgeSpeed*a.speedMultiplier*profile.speedFactor*dt);
  if(atSaved&&!input.held)run.ridgeWait+=dt;
  if(!spend(run,moving?'traverse':'brace',dt,{...e,exposure},{effort:moving?profile.effort:1}))return;
  if(run.config.ridgePosture===true&&profile.transitioning)l.postureChangeLeft=Math.max(0,(l.postureChangeLeft??0)-dt);
  if(l.z>=10||hardStop(run)){protect(run,l.z>=10?'山脊失衡':'高处身体停止线',!!hardStop(run));return;}
  l.land=run.p>=l.saved+6&&l.z<3&&margin>=0?l.land+dt:0;
  if(l.land>=RIDGE_SAFETY.landingSeconds){l.saved+=6;l.departed=false;l.land=0;l.z=0;l.needsRelease=true;event(run,'ridgeCheckpoint',{saved:l.saved});
    if(l.saved>=12){run.summit=true;event(run,'summit');startReturn(run,'登顶后返回');}}
}
export function step(run,input={},dt=DT) {
  if(run.finished||run.paused)return;
  if(enforceCritical(run))return;
  // Observe command edges even while recovering. A gesture performed during a
  // recovery cannot leak into the next foothold once the recovery completes.
  let wallMoveEdge=false;
  if(run.stage==='wall'){
    wallMoveEdge=(isImmersive(run)||run.config.wallDirectionalGestures===true)&&input.wallMove===true&&!run.local.moveRequestLatched;
    run.local.moveRequestLatched=input.wallMove===true;
  }
  if(input.cancelRest&&run.restRequest){run.restRequest=null;event(run,'restBookingCancelled');}
  if(input.retreat)requestRetreat(run);
  if(run.finished)return;
  if(run.pending){pendingStep(run,dt);return;}
  if(input.backtrack&&wallBacktrack(run))return;
  if(input.rest){requestRest(run,input.restSeconds??10);if(run.pending)return;}
  if(['approach','basin','snow'].includes(run.stage))walkStep(run,input,dt);
  else if(run.stage==='bridge')bridgeStep(run,input,dt);
  else if(run.stage==='wall')wallStep(run,input,dt,wallMoveEdge);
  else if(run.stage==='ridge')ridgeStep(run,input,dt);
}
export function viewState(run){
  const bodyState={stamina:run.r.stamina<3?'exhausted':run.r.stamina<30?'low':'available',
    fatigue:run.r.fatigue,staminaCap:100-.5*run.r.fatigue,
    cold:run.r.coldLoad>=80?'critical':run.r.coldLoad>40?'impaired':'within_range',
    oxygen:!run.oxygenEnabled?'inactive':run.r.oxygenSeconds<=0?'empty':'consuming'};
  // Hints are derived from the current state, never a stale message from a prior stage.
  const hint=run.finished?`${run.outcome} ${run.stopReason??''}`:
    run.pending?.kind==='rest'?(run.pending.setupLeft>0?'正在停稳准备休息':'正在恢复体力'):
    run.pending?`正在${run.pending.kind}`:
    run.r.stamina<3?(canRestHere(run)?'可在这里休息恢复或下撤':'体力不足 需要安全回退或协助'):
    run.local.recoveryNeeded&&!canReturn(run)?'先在安全点恢复 再决定是否继续':null;
  const result={bodyState,canRest:canRestHere(run),restRequest:run.restRequest,phase:run.phase,
    hint,footing:['approach','basin','snow'].includes(run.stage)?run.observations.footing??null:null,
    wind:environment(run).wind};
  if(run.stage==='wall')result.wall={canTransfer:run.local.phase==='moving'&&run.local.amount>=
    (run.local.path==='far'?run.config.wallFarAmount:run.config.wallNearAmount),
    phase:run.local.phase,group:run.local.group,savedSteps:run.local.step,committed:!!run.local.committed,gestureDirection:wallGestureTarget(run),
    technique:run.local.path?getWallTechnique(run):null,
    paths:run.finished?null:{near:assessWallPath(run,'near'),far:assessWallPath(run,'far')}};
  if(run.stage==='ridge')result.ridge={instability:run.local.z,saved:run.local.saved,
    needsRelease:run.local.needsRelease,budget:run.finished||run.summit?null:ridgeBudget(run)};
  return result;
}
export function policy(run,options={}) {
  const l=run.local,m=run.policyMemory,a=getCapabilities(run.body,run.gear,run.r),e=environment(run);
  if(run.pending)return {};
  if(l.needsRelease)return {held:false};
  if(options.retreatStage===run.stage)return {retreat:true};
  // Each rest point is used at most once by this controller, not by the game rules.
  const key=`${run.stage}:${run.stage==='wall'?l.group:run.p.toFixed(3)}`;
  const low=options.restEverywhere?100-.5*run.r.fatigue:(run.stage==='snow'?55:run.stage==='wall'?60:45);
  const safe=MAP[run.stage]?.rest?.some(p=>Math.abs(run.p-p)<.001)||run.stage==='bridge'&&run.p===0||run.stage==='wall'&&l.phase==='select';
  if(safe&&!run.rested.has(key)&&run.r.stamina<low-.1){run.rested.add(key);return {rest:true};}
  if(run.stage==='basin'&&l.patch==='manual')return {u:options.failSlip?1:clamp(-1.3*l.x-.3,-1,1)};
  if(['approach','basin','snow'].includes(run.stage))return {slow:options.slowAll||options.slowPatch&&run.stage==='basin'&&run.p>=18&&run.p<25};
  if(run.stage==='bridge'){
    if(run.protections<(options.bridgeFailures??0))return {held:true,u:1};
    if(options.bridgeMode==='hold')return {held:true,u:0};
    if(options.bridgeMode==='releaseOnly')return {held:Math.abs(l.x)<.65,u:0};
    if(run.config.bridgeFootsteps===true){
      if(run.p>=MAP.bridge.length)return {held:false};
      if(Math.abs(l.x)>.7&&l.x*l.v>0)m.bridgeWait=true;
      if(Math.abs(l.x)<.25||l.x*l.v<0&&Math.abs(l.x)<.42)m.bridgeWait=false;
      if(m.bridgeSample===undefined||run.time-m.bridgeSample>=.3){m.bridgeSample=run.time;m.u=clamp(-1.1*l.x-.35*l.v-.008*e.wind,-.85,.85);}
      return {held:!m.bridgeWait,u:options.bridgeMode==='timing'?(Math.abs(l.x)>.75?-Math.sign(l.x)*.5:0):m.u??0};
    }
    // Reactions sample every 0.3 s, and leave a small control error; not perfect feedforward.
    if(m.bridgeSample===undefined||run.time-m.bridgeSample>=.3){m.bridgeSample=run.time;m.u=clamp(-1.1*l.x-.008*e.wind,-.85,.85);}
    return {held:true,u:m.u??0};
  }
  if(run.stage==='wall'){
    const gesture=isImmersive(run)?{reach:1}:{};
    const directional=run.config.wallDirectionalGestures===true;
    if(l.phase==='select'){
      const far=assessWallPath(run,'far'),near=assessWallPath(run,'near');
      if(options.wall==='near'&&near.feasible)return {path:'near'};
      if(options.wall==='far'&&far.feasible)return {path:'far'};
      if(far.feasible&&(run.r.stamina>65||run.r.coldLoad>30))return {path:'far'};
      if(near.feasible)return {path:'near'};
      if(far.feasible)return {path:'far'};
      if(!run.rested.has(key)){run.rested.add(key);return {rest:true};}
      return {retreat:true};
    }
    if(directional&&l.committed)return {};
    if(directional&&['ready','moving'].includes(l.phase)){
      const assessment=wallAssessment(run,l.path);
      return assessment.reachable&&assessment.margin>=0&&run.r.stamina>8?
        {wallMove:true,wallAim:wallGestureTarget(run)}:{backtrack:true};
    }
    if(l.phase==='moving'){
      const target=l.path==='far'?run.config.wallFarAmount:run.config.wallNearAmount;
      if(options.earlyWallRelease&&!m.earlyDone&&l.amount>target*.5){m.earlyDone=true;return {held:false};}
      if(l.amount>=target){
        if(m.contact===undefined)m.contact=run.time;
        if(run.time-m.contact<(options.wallReleaseDelay??.3))return {held:true,...gesture};
        m.contact=undefined;return {held:false};
      }
      return {held:true,...gesture};
    }
    if(l.phase==='ready'){
      const x=wallAssessment(run,l.path);return x.reachable&&x.margin>=0&&run.r.stamina>8?{held:true,...gesture}:{backtrack:true};
    }
    return {};
  }
  if(run.stage==='ridge'){
    const againstWind=isImmersive(run)?-Math.sign(e.wind||1):-1;
    const atSaved=Math.abs(run.p-l.saved)<1e-6&&!l.departed;
    if(options.extraRidgeWait&&atSaved&&!m.waitDone){m.waitStart??=run.time;if(run.time-m.waitStart<options.extraRidgeWait)return {held:false};m.waitDone=true;}
    if(run.config.ridgePosture===true){
      const posture=options.ridge==='low'?'low':['upright','rush','hold'].includes(options.ridge)?'upright':
        a.balance+run.config.ridgeSupport<32+1.2*run.config.ridgeWindFloor?'low':'upright';
      return {held:true,u:options.ridge==='hold'?0:againstWind,ridgePosture:posture};
    }
    if(options.ridge==='rush')return {held:true,u:againstWind};
    if(options.ridge==='hold')return {held:true,u:0};
    const margin=a.balance+run.config.ridgeSupport-(20+1.2*Math.abs(e.wind)+12);
    if(atSaved){return {held:Math.abs(e.wind)<=10||margin>=0,u:againstWind};}
    // Hysteresis prevents a controller from vibrating between hold and brace every frame.
    if(l.z>=5)m.bracing=true;if(l.z<=1)m.bracing=false;
    return {held:!m.bracing,u:againstWind};
  }
  return {};
}
export function simulate(options={},controllerOptions={}) {
  const run=makeRun(options);let iterations=0;
  while(!run.finished&&run.time<(controllerOptions.maxTime??900)&&iterations++<100000)
    step(run,policy(run,controllerOptions));
  if(!run.finished){run.outcome='timeout';event(run,'timeout');}
  return run;
}
export function summarize(run){return {body:run.bodyId,gear:run.gearId,forecast:run.forecast,offset:run.offset,
  outcome:run.outcome,seconds:+run.time.toFixed(1),protections:run.protections,rests:run.rests,
  ridgeWait:+run.ridgeWait.toFixed(1),minStamina:+run.minStamina.toFixed(1),maxCold:+run.maxCold.toFixed(1),
  final:{...snapshot(run)},wall:run.wallChoices.map(x=>x.path).join('/'),stopReason:run.stopReason,
  slip:run.events.filter(e=>['slipTakeover','slipSaved','slipAutoRecovered'].includes(e.type)).map(e=>e.type)};}
