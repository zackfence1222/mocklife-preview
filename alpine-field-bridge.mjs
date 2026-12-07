// Experimental game support, not a physiology or rope dynamics model.
// All times are active seconds. Wind is the original game's bridgeWind curve.
import {environment} from './model.mjs?build=khumbu-field-30';
import {getCapabilities,clamp} from './rules.mjs?build=v21.2-20261105-route-stories';
import {challengeLocal,challengeWorld} from './passage-everest-journey-challenges.mjs?build=everest-required-passages-v1';
export const TIDE_BRIDGE_RULES=Object.freeze({id:'tide-bridge-live-2',nearRadiusM:7,braceStaminaPerSecond:.32,braceFatiguePerSecond:.018,landingRechargePerSecond:1.4,lullRechargePerSecond:.25});
function bridgeSite(s){
 const site=s.manifest.challenges.find(c=>c.kind==='bridge');
 if(!site)return null;
 const p=s.pose.position;
 return s.challenge?.id===site.id||Math.hypot(p[0]-site.position[0],p[2]-site.position[2])<=TIDE_BRIDGE_RULES.nearRadiusM?site:null;
}
export function tideBridgeWeather(s,base,climateSeconds=s.activeSeconds*.25){
 const site=bridgeSite(s);if(!site)return base;
 const actual=environment(s.snapshot,'bridge',climateSeconds,-1),later=environment(s.snapshot,'bridge',climateSeconds+.5,-1);
 const strength=Math.abs(actual.wind),trend=Math.abs(later.wind)-strength;
 const phase=trend>1?'building':strength<6?'lull':trend< -1?'easing':'gust';
 return {...base,wind:actual.wind,bridgeSignal:{kind:'original-bridge-wind',siteId:site.id,phase,windMps:actual.wind,strength:clamp(strength/24,0,1),trendMps:trend,activeSeconds:s.activeSeconds,precipitation:false}};
}
export function bridgeSupportCapacity(s){
 const b=s.snapshot.body,g=s.snapshot.gear;
 const capacity=3.2+(b.balance-50)*.025+(b.strength-50)*.008-(g.weightKg-10)*.11-s.resources.fatigue*.008;
 return clamp(capacity,2.5,5);
}
export function getTideBridgeBalance(s,input={x:0,y:0},weather){
 const c=s.challenge;if(c?.kind!=='bridge'||c.centering||c.recovering)return null;
 const site=s.manifest.challenges.find(site=>site.id===c.id),p=s.pose.position,local=challengeLocal(site,p[0],p[2]);
 const onDeck=local.v>.08&&local.v<site.lengthM-.08;
 const support=c.bridgeSupport;
 if(!support)throw Error('实验梯桥缺少有限支撑状态');
 const wind=(weather??tideBridgeWeather(s,{})).wind,capability=getCapabilities(s.snapshot.body,s.snapshot.gear,s.resources);
 const attempting=s.phase==='active'&&!s.postureChange&&s.posture==='low'&&Math.hypot(input.x||0,input.y||0)<.12&&onDeck;
 const bracing=attempting&&support.remainingSeconds>0;
 const load=clamp(Math.abs(wind)/24*.6+Math.abs(local.u)/(site.centerLateralHalfWidthM+.1)*.4,0,1);
 const v=clamp(local.v,0,site.lengthM),y=site.entryHeightM+(site.exitHeightM-site.entryHeightM)*v/site.lengthM;
 return {kind:'finite-handline-support',onDeck,attempting,bracing,exhausted:attempting&&!bracing,remainingSeconds:support.remainingSeconds,capacitySeconds:support.capacitySeconds,reserveRatio:support.remainingSeconds/support.capacitySeconds,loadRatio:load,windMps:wind,offsetM:local.u,alongM:local.v,correctionStrength:capability.correctionStrength,forward:site.localFrame.forward,right:site.localFrame.right,handTarget:challengeWorld(site,-.52,y+.94,v),simulated:true};
}
export function stepTideBridgeSupport(s,dt,input,weather){
 const c=s.challenge;if(c?.kind!=='bridge'||c.centering||c.recovering)return;
 const q=getTideBridgeBalance(s,input,weather),r=c.bridgeSupport;
 if(q.bracing){
  r.remainingSeconds=Math.max(0,r.remainingSeconds-dt*clamp(Math.abs(q.windMps)/12,.35,2));
  s.resources.fatigue=Math.min(100,s.resources.fatigue+TIDE_BRIDGE_RULES.braceFatiguePerSecond*dt);
  s.resources.stamina=clamp(s.resources.stamina-TIDE_BRIDGE_RULES.braceStaminaPerSecond*dt,0,100-.5*s.resources.fatigue);
 }else if(!q.onDeck)r.remainingSeconds=Math.min(r.capacitySeconds,r.remainingSeconds+TIDE_BRIDGE_RULES.landingRechargePerSecond*dt);
 else if(Math.abs(q.windMps)<6&&Math.hypot(input?.x||0,input?.y||0)>=.12)r.remainingSeconds=Math.min(r.capacitySeconds,r.remainingSeconds+TIDE_BRIDGE_RULES.lullRechargePerSecond*dt);
}
export function tideBridgeSafetyLine(line,balance){
 if(!line||!balance)return line;
 return {...line,phase:balance.bracing?'gripping':line.phase,taut:line.taut||balance.bracing,loadRatio:balance.bracing?1:balance.loadRatio*.72};
}
