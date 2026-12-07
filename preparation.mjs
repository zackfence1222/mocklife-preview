import {gasLoadout,totalGasL} from './alpine-body-interaction.mjs?build=everest-interaction-20261109-f4';
import {evaluateEquipment} from './equipment.mjs?build=everest-interaction-20261109-f4';
import {assessDepartureOxygen} from './model.mjs?build=khumbu-field-30';
import {ROUTE_VERSION} from './traverse-rules.mjs?build=khumbu-field-30';
import {departureMeasures} from './traverse-departure-plan.mjs';
import {assessEverestExpeditionOxygen} from './everest-expedition-plan.mjs?build=v21.2-20261105-route-stories';

// Compile hardware requirements and the current full-route safety budget in
// one place. Passing is necessary, never a promise of successful summiting.
export function assessPreparation(body,skills,loadout,environment={}){
 const result=evaluateEquipment(body,skills,loadout,environment);
 if(environment.routeProfile===ROUTE_VERSION){
   if(!environment.snapshot?.loadout||!Number.isFinite(environment.snapshot.hour)){
     return {...result,canPractice:result.allowed,oxygenCheck:{roundTrip:null,budgetL:totalGasL(gasLoadout(result.loadout))},
       warnings:[...result.warnings,{code:'departure-missing',message:'选定出发时间和天气后，可估算南坳以上的往返用氧。'}]};
   }
   const oxygenCheck=departureMeasures(environment.snapshot),warnings=[...result.warnings];
   const path=oxygenCheck.roundTrip;
   if(path.reason)warnings.push({code:'upper-condition',message:'在这组身体与天气条件下，南坳上方需要另行休整。抵达营地时按当时状态再判断。'});
   else if(path.short||path.tight)warnings.push({code:'oxygen-tight',message:path.short?
     '按本次装备，南坳补满后仍不足以全程戴罩登顶再回。可以提前折返，或在出发前换瓶。':
     '南坳以上往返的预计余气较少。如果打算在高处戴罩久停，可以缩短停留或提前折返。'});
   return {...result,warnings,oxygenCheck,canPractice:result.allowed};
 }
 const openJourney=environment.routeProfile==='everest-open-v16';
 let oxygenCheck=openJourney?assessEverestExpeditionOxygen(body,result.totals):assessDepartureOxygen(body,result.totals);
 if(openJourney){const gas=gasLoadout(result.loadout),budgetL=totalGasL(gas),minimumL=oxygenCheck.minimumSeconds/60*gas.flowLpm+60;oxygenCheck={...oxygenCheck,budgetL,minimumL,flowLpm:gas.flowLpm,infeasible:budgetL<minimumL,tight:budgetL-minimumL<20};}
 const blockers=[...result.blockers],warnings=[...result.warnings];
 if(oxygenCheck.infeasible)blockers.push({code:'oxygen-lower-bound',slotId:'oxygen',message:openJourney?'供氧不足以覆盖当前身体、负重下“南坳以上及返回”的乐观规划量。请增加供氧储备或减轻负重后再检查。':'这套供氧无法覆盖当前身体、负重下的雪坡、山脊与安全返回。请更换标准／长程供氧，或减轻装备后再检查。'});
 else if(oxygenCheck.tight)warnings.push({code:'oxygen-tight',message:openJourney?'南坳以上及返回的供氧余量很紧，乐观下限尚未计入实际疲劳、等风、观景和失误；首次尝试可选标准或长程供氧。':'供氧余量很紧，理论预算还未计入实际疲劳、等风和失误；首次出发建议标准或长程供氧。'});
 return {...result,blockers,warnings,oxygenCheck,allowed:blockers.length===0,canPractice:result.allowed};
}
