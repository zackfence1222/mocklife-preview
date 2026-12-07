import {gasLoadout,totalGasL} from './alpine-body-interaction.mjs?build=everest-interaction-20261109-f4';
import {metricAirTemperature} from './alpine-air-temperature.mjs';
import {validWallAttachment} from './wall-footing-motion.mjs';
import {getParticipant} from './participant.mjs?build=khumbu-field-30';
// One terrain contact, one clock and one save for EBC → summit → EBC. Distances and altitude are metres.
export const ROUTE_VERSION='south-col-1m-20261110-v1', SOUTH_KEY='mocklife-south-col-metric-v1';
export const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
export const GATE_NAMES={bridge:'昆布冰隙',rope:'洛子壁固定绳',ridge:'东南山脊'};
export const STEPS={bridge:'沿梯跨过冰隙',rope:'循绳攀冰',ridge:'沿脊过风口'};
export function departingBody(loadout){
 const litres=totalGasL(gasLoadout(loadout));
 return {stamina:95,cold:0,arms:2,oxygenL:litres,capacityL:litres,onOxygen:false};
}
export function beginTrail(snapshot){
 return {version:ROUTE_VERSION,id:'south-'+(globalThis.crypto?.randomUUID?.()??Date.now()),leg:'out',seconds:0,distanceM:0,ascentM:0,descentM:0,highestStationM:0,
  snapshot,oxygenUsedL:0,body:departingBody(snapshot.loadout),passed:{out:[],back:[]},visits:[],rests:{},line:null,low:false,protections:0,summit:false,turnM:null,outcome:null};
}
export function unpackTrail(raw,allowed){
 if(!raw)return {status:'empty'};
 try{const v=JSON.parse(raw),s=v.session,c=v.view,p=v.position,b=s.body;
 if(v.version!==ROUTE_VERSION||s.version!==v.version||typeof s.id!=='string'||!['out','summit','back','done'].includes(s.leg)||
 !s.snapshot?.date||!Number.isFinite(s.snapshot.hour)||!p?.every(Number.isFinite)||p.length!==3||!allowed(p[0],p[2])||
 ![c.yaw,c.pitch,c.zoom,s.seconds,s.distanceM,s.highestStationM,b.stamina,b.cold,b.arms,b.oxygenL,b.capacityL].every(Number.isFinite)||
 !s.passed||!Array.isArray(s.passed.out)||!Array.isArray(s.passed.back)||!Array.isArray(s.visits)||!s.rests)throw Error('format');
 if(s.line&&(!Number.isFinite(s.line.at)||typeof s.line.id!=='string'||!validWallAttachment(s.line)))throw Error('attachment');
 if(b.oxygenL<=.001){b.oxygenL=0;b.onOxygen=false;}
 return {status:'ok',session:s,view:c,position:p};}catch{return {status:'invalid'};}
}
// Spatial index only speeds up the nearest-segment query; there is no magnet on the walking controls.
export function locateTrail(points){
 const cell=48,bins=new Map(),key=(a,b)=>a+':'+b;let lx=Infinity,lz=Infinity,last=null;
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];
  for(let x=Math.floor(Math.min(a.x,b.x)/cell);x<=Math.floor(Math.max(a.x,b.x)/cell);x++)
    for(let z=Math.floor(Math.min(a.z,b.z)/cell);z<=Math.floor(Math.max(a.z,b.z)/cell);z++){const k=key(x,z);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(i);}}
 return function nearest(x,z){if(x===lx&&z===lz)return last;let d=Infinity,stationM=0;
  function scan(i){const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,t=cap(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
   const e=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;if(e<d){d=e;stationM=a.stationM+t*(b.stationM-a.stationM);}}
  const cx=Math.floor(x/cell),cz=Math.floor(z/cell);
  for(let i=cx-1;i<=cx+1;i++)for(let j=cz-1;j<=cz+1;j++){const ids=bins.get(key(i,j));if(ids)for(const n of ids)scan(n);}
  if(d>cell**2){for(let i=1;i<points.length;i++)scan(i);}
  lx=x;lz=z;return last={stationM,acrossM:Math.sqrt(d)};
 };}
export function conditions(s,h,station,ground){
 const t=(s.snapshot.hour+s.seconds/3600)%24,light=Math.sin((t-6)*Math.PI/12),high=cap((h-5350)/3500,0,1);
 const c2=ground.stations.find(x=>x.id==='c2'),foot=ground.stations.find(x=>/wall-foot|wallfoot|face-foot/.test(x.id));const basin=c2&&foot&&station>=c2.stationM-550&&station<foot.stationM;
 const season = s.snapshot.variant==='winter'?-9:0,expect=s.snapshot.forecast==='cold'?-4:0;
 const air=s.snapshot.departure?metricAirTemperature(s.snapshot,s.seconds,h-ground.stations[0].y,basin):-4-high*22+season+expect+light*4.4+(basin?2:0);
 const base=s.snapshot.windMps??6;const wind=(base+high*7)*(basin?.64:1);
 const gust=wind*(1+.30*Math.sin(s.seconds*.23+station*.002)+.16*Math.sin(s.seconds*.76));
 return {hour:t,temperature:air,wind:Math.max(0,gust),altitude:h,high,basin:!!basin};
}
// Gameplay oxygen volume is measured in litres; return decisions use the moving regulator rate.
export const OXYGEN_FLOW=Object.freeze({walking:2,resting:1.2});
export const oxygenWalkMinutes=litres=>Math.max(0,Math.ceil(litres/OXYGEN_FLOW.walking));
export function followBody(s,env,dt,horiz,up,kind,engaged){
 const b=s.body,tot=s.snapshot.loadout?.totals||{},strong=s.snapshot.paceProfile?.version===1 ? (.65+.006*s.snapshot.paceProfile.endurance) : (s.snapshot.body==='endurance'||s.snapshot.body==='durable')?1.12:1;
 const load=1+cap(((tot.weightKg||10)-9)/45,-.08,.26),moving=horiz>.0005;
 const heat=cap((-(env.temperature+6)-((tot.insulation??65)-55)*.16+env.wind*.3)/30,0,1.6);
 b.stamina=cap(b.stamina-(horiz*.0021+Math.max(0,up)*.0081)*load/strong*(1+.19*env.high)+(moving?0:.013*dt),0,100);
 b.cold=cap(b.cold+dt*(heat*(moving?.0021:.0049)-(env.basin?.0016:0)),0,100);
 b.arms=cap(b.arms+(kind==='rope'&&engaged&&moving?horiz*(.23-(tot.iceGripBonus||0)*.002):-.13*dt),0,100);
 if(b.onOxygen&&env.altitude<7400)b.onOxygen=false;
 if(b.onOxygen){const before=b.oxygenL;b.oxygenL=Math.max(0,before-(moving?OXYGEN_FLOW.walking:OXYGEN_FLOW.resting)/60*dt);
  if(Number.isFinite(s.oxygenUsedL))s.oxygenUsedL+=before-b.oxygenL;}
 if(b.oxygenL<=.001){b.oxygenL=0;b.onOxygen=false;}
}
export function turnDown(s,station){if(s.leg==='done'||s.leg==='back')return false;
 s.leg='back';s.turnM=station;s.low=false;if(s.line)s.line.dir=-1;return true;}
export function finishTrail(s,outcome){s.leg='done';s.line=null;s.outcome=outcome;return outcome;}
// Uphill movement and its field prompt must agree; downhill is always allowed.
export function ascentLimit(s,c){
 if(s.body.cold>=88)return 'cold';
 if(c.aboveCol&&s.leg==='out'&&!s.body.onOxygen)return s.body.oxygenL>0?'mask':'empty';
 return null;
}
export function recoveryAtCamp(s,camp){
 const tag=camp.id+'/'+s.leg;if(s.rests[tag])return false;s.rests[tag]=true;s.body.stamina=Math.max(94,s.body.stamina);s.body.arms=0;if(s.snapshot.paceProfile)s.body.legs=Math.max(0,(s.body.legs||0)-21);s.body.cold=Math.max(0,s.body.cold-22);
 s.seconds+=1800;if(camp.id==='c4'||/南坳/.test(camp.label)){s.body.oxygenL=s.body.capacityL;s.body.onOxygen=true;}
 return true;
}
export function trailRecord(s){
 const major=x=>Object.hasOwn(GATE_NAMES,x);const passed=[...s.passed.out.filter(major).map(x=>x+'/out'),...s.passed.back.filter(major).map(x=>x+'/back')];
 const title=s.reason==='cold'?'严寒中由队伍接应':s.outcome==='complete'?'登顶并自行返回大本营':s.outcome==='assisted'?(s.summit?'登顶后由队伍接应':'在途中由队伍接应'):'下撤并自行返回大本营';
 const cfg=s.snapshot,b=s.body,person=getParticipant({bodyId:cfg.body}),kit=cfg.loadout;
 const shell=kit?.items?.find(it=>it.slotId==='shell')?.name,departure=cfg.departure?.time;
 const start=[departure&&departure+' 出发',person.bodyId===cfg.body&&person.bodyName,shell,Number.isFinite(kit?.totals?.weightKg)&&'负重 '+kit.totals.weightKg.toFixed(1)+' kg'].filter(Boolean).join(' · ');
 const distance=s.distanceM<1000?Math.round(s.distanceM)+' 米':(s.distanceM/1000).toFixed(2)+' 公里';
 const oxygen=Number.isFinite(s.oxygenUsedL)?s.oxygenUsedL===0?'全程未用瓶氧':s.oxygenUsedL<1?'用氧不足 1 L':'用氧 '+Math.round(s.oxygenUsedL)+' L':null;
 const resources=[oxygen,'余氧 '+Math.round(b.oxygenL)+' L','体力 '+Math.round(b.stamina)+'%','受冷 '+Math.round(b.cold)+'%'].filter(Boolean).join(' · ');
 const facts=[start,'实走 '+distance+(s.ascentM>=1?' · 累计爬升 '+Math.round(s.ascentM)+' 米':''),'结束时：'+resources,Array.from(new Set(s.visits)).join(' → ')].filter(Boolean);
 return {id:s.id,locationId:'everest',routeId:'nepal-south-col',mode:'south-col-metric',contentVersion:ROUTE_VERSION,time:new Date().toLocaleString('zh-CN'),title,endReason:title,outcome:s.outcome,
  summit:s.summit,seconds:s.seconds,protections:s.protections,practice:null,variant:s.snapshot.variant??'summer',body:s.snapshot.body,
  facts,reviewVersion:1,routeFacts:{passedChallenges:passed,distanceM:s.distanceM},routeChallengeComplete:s.summit&&s.outcome==='complete',qualificationComplete:s.summit&&s.outcome==='complete',
  milestones:{version:1,locationId:'everest',variant:s.snapshot.variant??'summer',practice:false,outcome:s.outcome,settled:true,bridgePassed:s.passed.out.includes('bridge'),wallSegments:s.passed.out.includes('rope')?1:0,summit:s.summit,independentReturn:['complete','retreated'].includes(s.outcome),safeSettled:s.outcome!=='assisted',eligibleJourney:s.summit||s.passed.out.length>0}};
}
