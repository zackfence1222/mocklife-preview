// Synthetic gameplay calibration. Capacities are task-specific, not medical estimates.
// State values 0..100; force N, lengths m, mass kg, gas equivalent free volume L.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const BODY_PRESETS=Object.freeze({
 light:Object.freeze({id:'light',name:'轻体重 · 均衡',massKg:55,statureM:1.65,stepRiseM:.48,legSupportN:1000,ropeGripN:230,endurance:1,thermalTolerance:1}),
 legs:Object.freeze({id:'legs',name:'腿部优势',massKg:82,statureM:1.82,stepRiseM:.60,legSupportN:1350,ropeGripN:240,endurance:1.15,thermalTolerance:1.1}),
 arms:Object.freeze({id:'arms',name:'握持优势',massKg:78,statureM:1.76,stepRiseM:.50,legSupportN:1000,ropeGripN:360,endurance:.95,thermalTolerance:1}),
});
export function bodyPreset(id,legacyBodyId){return BODY_PRESETS[id]||BODY_PRESETS[legacyBodyId==='agile'?'light':'legs'];}
export function gasLoadout(equipment){
 const id=equipment?.slots?.oxygen||equipment?.appearance?.slots?.oxygen||'standard-oxygen';
 const amounts=id==='reserve-oxygen'?[350,350]:id==='compact-oxygen'?[300]:[450];
 return {flowLpm:2,currentId:'departure-0',bottles:amounts.map((litres,i)=>({id:'departure-'+i,capacityL:litres,remainingL:litres})),enabled:false,switching:null,noSupplySeconds:0};
}
export const totalGasL=gas=>gas.bottles.reduce((n,b)=>n+b.remainingL,0);
export const currentBottle=gas=>gas.bottles.find(b=>b.id===gas.currentId);
export function createBodyState(snapshot,id){
 return {body:structuredClone(bodyPreset(id,snapshot.bodyId)),armFatigue:10,legFatigue:10,heatLoad:0,ventOpen:false,
  gas:gasLoadout(snapshot.equipmentSnapshot),severeReasons:[],upwardLimited:false,stableSeconds:0,pendingTask:null,
  lastTask:'stand',restRemainingSeconds:null,restEndReason:null,stocks:{},footprints:[],footstepDistanceM:0,footstepSide:0};
}
export function taskCapacity(snapshot,resources,bodyState){
 const b=bodyState.body,arm=bodyState.armFatigue/100,leg=bodyState.legFatigue/100;
 const thermal=clamp(Math.max(resources.coldLoad,bodyState.heatLoad)-40,0,40)/200;
 const weightKg=b.massKg+snapshot.gear.weightKg;
 return {weightKg,stepRiseM:b.stepRiseM*(1-.35*leg)*(1-thermal),legSupportN:b.legSupportN*(1-.6*leg)*(1-thermal),
  ropeGripN:b.ropeGripN*(1-.6*arm)*(1-thermal),upwardLimited:bodyState.upwardLimited};
}
export function assessFoothold(snapshot,resources,bodyState,option){
 if(!option?.targetPosition||!Number.isFinite(option.verticalRiseM))return {allowed:false,reason:'此处没有登记的脚点'};
 const cap=taskCapacity(snapshot,resources,bodyState),far=option.kind==='far',factor=cap.weightKg/80;
 const required={riseM:Math.abs(option.verticalRiseM),legN:(far?850:680)*factor,gripN:(far?220:155)*factor};
 const reason=bodyState.severeReasons.length?'当前严重状态只允许回到落点':cap.upwardLimited?'先退到雪台恢复体力':bodyState.armFatigue>=85?'手臂疲劳，需要卸载':required.riseM>cap.stepRiseM?'抬腿幅度不足':required.legN>cap.legSupportN?'腿部承重不足':required.gripN>cap.ropeGripN?'握持余力不足':null;
 return {allowed:!reason,reason,required,current:cap};
}
export function thermalExposure(env,{effort=0,ventOpen=false,insulation=80,sheltered=false}={}){
 const wind=sheltered?Math.min(1,Math.abs(env.wind||0)):Math.abs(env.wind||0),temp=sheltered?Math.max(-3,env.temp):env.temp;
 const solar=sheltered?0:env.solarWm2||0,ins=(insulation/80)*(ventOpen?.35:1);
 return -temp/20+wind/10-solar/800-.7*effort-1.5*ins;
}
export function stepBodyInteraction(s,env,action,dt,{movedM=0,riseM=0,stable=false,groundContact=stable,campShelter=false,brace=false}={}){
 const b=s.interaction,r=s.resources,p=b.body;
 const loadRatio=s.snapshot.gear.weightKg/(s.snapshot.body.carryCapacityKg||18);
 const effort={walk:.65,balanceWalk:.8,traverse:.9,climb:1.45,hang:.6,brace:brace?.65:.12,rest:0}[action]??.12;
 const moving=['walk','balanceWalk','traverse','climb'].includes(action);
 const ascent=dt>0?Math.min(.8,Math.max(0,riseM/dt)):.0;
 const demand=effort*(1+.35*loadRatio)*(env.ambientLoadFactor||1)*(1+ascent*.5)/p.endurance;
 const resting=action==='rest';
 // Per-minute calibration permits multi-minute walking, not per-frame depletion.
 r.stamina=clamp(r.stamina+(brace?-19.2:resting?3.7:!moving&&action!=='hang'?1.1:-demand*2.5)*dt/60,0,100);
 b.legFatigue=clamp(b.legFatigue+(resting?(campShelter?-.9:-.12):moving?demand*.9:-.12)*dt/60,0,100);
 b.armFatigue=clamp(b.armFatigue+(brace?1.08:resting?(campShelter?-.9:-.25):action==='climb'?demand*1.8:action==='hang'?1.25:-.25)*dt/60,0,100);
 r.fatigue=Math.max(b.legFatigue,b.armFatigue);
 r.stamina=Math.min(r.stamina,100-r.fatigue*.25);
 const exposure=thermalExposure(env,{effort,ventOpen:b.ventOpen,insulation:s.snapshot.gear.insulation,sheltered:campShelter});
 const coldRate=exposure>.5?.9*(exposure-.5)/p.thermalTolerance:-.4;
 const heatRate=exposure<-.5?.9*(-exposure-.5)/p.thermalTolerance:-.4;
 r.coldLoad=clamp(r.coldLoad+coldRate*dt/60,0,100);b.heatLoad=clamp(b.heatLoad+heatRate*dt/60,0,100);
 if(b.gas.enabled){const bottle=currentBottle(b.gas),usage=b.gas.flowLpm*dt/60;if(bottle) bottle.remainingL=Math.max(0,bottle.remainingL-usage);if(!bottle||bottle.remainingL<=0)b.gas.noSupplySeconds+=dt;}
 r.oxygenSeconds=totalGasL(b.gas)/b.gas.flowLpm*60;
 s.oxygenEnabled=b.gas.enabled;b.lastTask=action;
 if(r.stamina<=5||b.legFatigue>=85)b.upwardLimited=true;
 if(b.upwardLimited&&r.stamina>15&&b.legFatigue<80)b.upwardLimited=false;
 b.stableSeconds=stable?b.stableSeconds+dt:0;
 for(const reason of [r.coldLoad>=80?'cold':null,b.heatLoad>=80?'heat':null,s.oxygenEnabled&&totalGasL(b.gas)<=0?'gas':null])if(reason&&!b.severeReasons.includes(reason))b.severeReasons.push(reason);
 // Session tracks are recorded only on measured snow contact after motion, never by time.
 if(movedM>0&&groundContact&&env.surfaceKind==='snow'){
  b.footstepDistanceM+=movedM;
  if(b.footstepDistanceM>=.5){b.footstepDistanceM%=.5;b.footprints.push({position:[...s.pose.position],facing:s.pose.facing,side:b.footstepSide++%2,time:s.activeSeconds});if(b.footprints.length>1200)b.footprints.shift();}
 }
}
export function validateBodyState(b){
 if(!b||!BODY_PRESETS[b.body?.id]||!['armFatigue','legFatigue','heatLoad'].every(k=>Number.isFinite(b[k])&&b[k]>=0&&b[k]<=100)||typeof b.ventOpen!=='boolean'||!Array.isArray(b.severeReasons)||!b.severeReasons.every(k=>['cold','heat','gas'].includes(k)))throw Error('身体交互存档无效');
 const preset=BODY_PRESETS[b.body.id];if(Object.entries(preset).some(([k,v])=>b.body[k]!==v))throw Error('身体基础档案与本版预设不符');
 if(!Number.isFinite(b.stableSeconds)||b.stableSeconds<0||!Number.isInteger(b.footstepSide)||b.footstepSide<0||!Number.isFinite(b.footstepDistanceM)||b.footstepDistanceM<0||b.footstepDistanceM>=.5||!b.stocks||typeof b.stocks!=='object')throw Error('身体历史状态无效');
 const g=b.gas;if(!g||g.flowLpm!==2||typeof g.enabled!=='boolean'||!Array.isArray(g.bottles)||!g.bottles.length||new Set(g.bottles.map(x=>x.id)).size!==g.bottles.length||!currentBottle(g)||g.bottles.some(x=>!(x.capacityL>0)||!Number.isFinite(x.remainingL)||x.remainingL<0||x.remainingL>x.capacityL))throw Error('气瓶库存无效');
 if(!Array.isArray(b.footprints)||b.footprints.length>1200||b.footprints.some(f=>!Array.isArray(f.position)||f.position.length!==3||!f.position.every(Number.isFinite)))throw Error('足迹记录无效');
 return true;
}
