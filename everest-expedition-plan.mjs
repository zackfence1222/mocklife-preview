// Pure preparation planning; no scene loader, engine or network dependency.
import {getCapabilities} from './rules.mjs?build=v21.2-20261105-route-stories';
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
export const EXPEDITION_PLANNING_ASSUMPTIONS=freeze({
 healthyResources:{stamina:100,fatigue:0,coldLoad:0},
 slopeTurnFactor:1.2,tightMarginSeconds:25,oxygenSecondsPerActiveSecond:1,
 posture:'upright',
 excludes:['actual fatigue and cold','wind and waiting','observation','protection and mistakes','low posture and off-route travel'],
});

// BEGIN GENERATED EXPEDITION PLAN
export const EVEREST_EXPEDITION_PLAN=freeze({
  "schemaVersion": 1,
  "routeProfile": "everest-open-v16",
  "routeId": "everest-south-col",
  "contentVersion": "everest-south-col-dem-1x50-contact-v1",
  "sourceSha256": "bba6e3b1f44e286b37fae16aeb857ebd13bc5f69aca7334f3d7b381fd89d2650",
  "manifestSha256": "3fe057a06adf37844ec4ef9120cd7e528c75ab03cc7059e7377007e634d2dade",
  "uniformScale": 0.02,
  "rulesVersion": 4,
  "coverage": {
    "label": "南坳以上及返回",
    "sectionId": "c4-summit",
    "fromNodeId": "576713400",
    "turnaroundNodeId": "164979149",
    "returnNodeId": "576713400",
    "sourceStationRangeM": [
      11985.575816268196,
      13848.452
    ],
    "gameStationRangeM": [
      239.71151632536393,
      276.96904
    ],
    "horizontalOneWayM": 36.70245620556909,
    "path3dOneWayM": 41.39058440768358,
    "horizontalRoundTripM": 73.40491241113818,
    "path3dRoundTripM": 82.78116881536717,
    "distanceBasis": "clipped current manifest route geometry; horizontal game metres, not source map metres"
  },
  "assumptions": {
    "healthyResources": {
      "stamina": 100,
      "fatigue": 0,
      "coldLoad": 0
    },
    "slopeTurnFactor": 1.2,
    "tightMarginSeconds": 25,
    "oxygenSecondsPerActiveSecond": 1,
    "posture": "upright",
    "excludes": [
      "actual fatigue and cold",
      "wind and waiting",
      "observation",
      "protection and mistakes",
      "low posture and off-route travel"
    ],
    "baseHorizontalSpeedMps": 1,
    "returnReserveSeconds": 12
  },
  "planningLabel": "南坳以上及返回的乐观规划下限"
});
// END GENERATED EXPEDITION PLAN

/** Build only at bake/test time. Runtime reads the small generated object. */
export function createExpeditionPlanningData(manifest,{manifestSha256,baseSpeedMps,returnReserveSeconds,rulesVersion}={}){
 const upper=manifest?.sections?.find(section=>section.id==='c4-summit'),route=manifest?.route;
 if(!upper||!route||route.points.length!==route.distances.length)throw Error('完整南坳规划缺少真实上部路线');
 const [start,end]=upper.gameRangeM;
 if(!(Number.isFinite(start)&&Number.isFinite(end)&&start<end&&start>=route.distances[0]&&end<=route.distances.at(-1)))throw Error('南坳规划区间不在当前路线内');
 if(!/^[a-f0-9]{64}$/.test(manifestSha256||'')||!Number.isFinite(baseSpeedMps)||baseSpeedMps<=0||!Number.isFinite(returnReserveSeconds)||returnReserveSeconds<0)throw Error('南坳规划缺少版本或速度/储备假设');
 let horizontalOneWayM=0,path3dOneWayM=0;
 for(let i=1;i<route.points.length;i++){
  const aStation=route.distances[i-1],bStation=route.distances[i],lo=Math.max(start,aStation),hi=Math.min(end,bStation);
  if(hi<=lo)continue;
  const fraction=(hi-lo)/(bStation-aStation),a=route.points[i-1],b=route.points[i],delta=b.map((value,k)=>(value-a[k])*fraction);
  horizontalOneWayM+=Math.hypot(delta[0],delta[2]);path3dOneWayM+=Math.hypot(...delta);
 }
 if(!(horizontalOneWayM>0&&path3dOneWayM>=horizontalOneWayM))throw Error('南坳规划长度无效');
 return {
  schemaVersion:1,routeProfile:'everest-open-v16',routeId:manifest.routeId,contentVersion:manifest.contentVersion,
  sourceSha256:manifest.sourceSha256,manifestSha256,uniformScale:manifest.frame.scale,rulesVersion,
  coverage:{label:'南坳以上及返回',sectionId:upper.id,fromNodeId:upper.fromId,turnaroundNodeId:upper.toId,returnNodeId:upper.fromId,
   sourceStationRangeM:[...upper.sourceRangeM],gameStationRangeM:[...upper.gameRangeM],
   horizontalOneWayM,path3dOneWayM,horizontalRoundTripM:horizontalOneWayM*2,path3dRoundTripM:path3dOneWayM*2,
   distanceBasis:'clipped current manifest route geometry; horizontal game metres, not source map metres'},
  assumptions:{...EXPEDITION_PLANNING_ASSUMPTIONS,baseHorizontalSpeedMps:baseSpeedMps,returnReserveSeconds},
  planningLabel:'南坳以上及返回的乐观规划下限',
 };
}

/**
 * A fresh healthy-body planning gate, not a prediction or completion promise.
 * Speed is horizontal: use horizontal route length, then the explicit 20%
 * slope/turn allowance and reserve. Actual field/weather/resources stay in model.
 */
export function assessEverestExpeditionOxygen(body,gear){
 const plan=EVEREST_EXPEDITION_PLAN;
 const capability=getCapabilities(body,gear,plan.assumptions.healthyResources);
 const speedMps=plan.assumptions.baseHorizontalSpeedMps*capability.speedMultiplier,budgetSeconds=gear.oxygenSeconds;
 if(!Number.isFinite(speedMps)||speedMps<=0||!Number.isFinite(budgetSeconds)||budgetSeconds<0)throw TypeError('供氧规划需要完整身体、负重与装备容量');
 const movingSeconds=plan.coverage.horizontalRoundTripM/speedMps*plan.assumptions.slopeTurnFactor;
 const minimumSeconds=movingSeconds+plan.assumptions.returnReserveSeconds,marginSeconds=budgetSeconds-minimumSeconds;
 return {minimumSeconds,budgetSeconds,marginSeconds,infeasible:budgetSeconds<minimumSeconds-1e-6,tight:marginSeconds<plan.assumptions.tightMarginSeconds,
  routeProfile:plan.routeProfile,planningLabel:plan.planningLabel,coverage:plan.coverage,
  planningAssumptions:plan.assumptions,healthySpeedMps:speedMps,movingSeconds,
  routeId:plan.routeId,contentVersion:plan.contentVersion,sourceSha256:plan.sourceSha256};
}
