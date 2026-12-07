// Pure preparation choices. Appearance/UI consume the same validated item IDs.
import {ITEMS,PRESETS,normalizeLoadout,evaluateEquipment,resolveEquipment} from './equipment.mjs?build=everest-interaction-20261109-f4';
const copy=value=>structuredClone(value);
export function choosePackingItem({loadout,itemId,body,skills,environment={}}){
 const item=ITEMS[itemId];
 if(!item)return {ok:false,reason:'这件装备不存在，原配置已保留。'};
 const before=normalizeLoadout(loadout,environment);
 const next=normalizeLoadout({...before,id:'custom',name:'我的配装',slots:{...before.slots,[item.slotId]:itemId}},environment);
 const assessment=evaluateEquipment(body,skills,next,environment),availability=assessment.itemAvailability[itemId];
 if(!availability.allowed)return {ok:false,reason:availability.reasons.join(' '),blockers:copy(availability.blockers),slotId:item.slotId};
 return {ok:true,loadout:next,previous:before,itemId,slotId:item.slotId,changed:before.slots[item.slotId]!==itemId};
}
export function packingDifference(before,after,environment={}){
 const a=resolveEquipment(before,environment).totals,b=resolveEquipment(after,environment).totals;
 return Object.fromEntries(['weightKg','insulation','iceGripBonus','oxygenSeconds','climbEfficiency'].map(key=>[key,b[key]-a[key]]));
}
export function samePackingSlots(a,b){
 const x=normalizeLoadout(a),y=normalizeLoadout(b);
 return Object.keys(x.slots).every(key=>x.slots[key]===y.slots[key]);
}
export function findPackingSet(id,saved=[]){return PRESETS[id]||saved.find(row=>row.id===id)||null;}
