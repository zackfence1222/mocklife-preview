import {symbol} from './field-symbols.mjs';
import {gasLoadout,totalGasL} from './alpine-body-interaction.mjs?build=everest-interaction-20261109-f4';
import {SLOTS,ITEMS,PRESETS,resolveEquipment,evaluateEquipment} from './equipment.mjs?build=everest-interaction-20261109-f4';
import {renderEquipmentSvg,renderLoadoutSvg} from './equipment-appearance.mjs?build=khumbu-field-30';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=(value,decimals=0)=>Number(value||0).toFixed(decimals);
const readable=value=>typeof value==='string'?value:value?.message||value?.reason||'';
export function gearGlyph(slot){
 const paths={shell:'M8 5 4 7 1 15l4 2 2-5v12h14V12l2 5 4-2-3-8-5-2-5 3Z M10 4l4 4 4-4 M14 9v14',footwear:'M8 3h9v10l7 4v5H4v-7h4Z M5 18h18 M11 6h4 M11 9h4',gloves:'M8 12V5q0-3 2-3t2 3v5-7q2-2 3 0v7-5q2-2 3 0v6-4q2-2 3 0v10q0 6-7 6H11q-3 0-5-5L3 13q1-3 3-1l3 4',iceTool:'M5 6q10-7 18-1l-4 2-5-1-4 17-3-1 4-17 M4 5l1 5',oxygen:'M9 7h10v17H9Z M11 3h6v4 M14 3V1h7v4 M11 11h6 M11 20h6'};
 return `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[slot]||paths.oxygen}"/></svg>`;
}
export function prepareScreen({config,plan}){
 return `<section class="screen packing-wardrobe" aria-label="出发整备">
  <header class="pw-header"><button data-action="detail" aria-label="返回珠峰路线">${symbol('back')}</button><div class="pw-header-tools"><button data-action="loadout-library" aria-label="选择整套装备">${gearGlyph('shell')}<span>整套</span></button><button id="packing-undo-action" data-action="packing-undo" disabled>撤销</button><button data-action="packing-more" aria-label="身体档案与整备工具"><span aria-hidden="true">···</span><span>更多</span></button></div><button data-action="departure-sheet" id="packing-window-time" aria-label="调整出发条件">${esc(config.hour)} ↗</button></header>
  <div class="pw-main"><div class="pw-stage">
   <div class="pw-stage-title"><h1>出发整备</h1><p id="packing-route-season">珠峰南坡 · ${config.variant==='winter'?'冬季':'夏季'}</p><p id="packing-window-summary">${esc(plan.preview.departureLight)} · ${esc(plan.preview.temperatureRange)}</p></div>
   <div class="pw-avatar" id="packing-avatar" aria-label="旋转并查看已选择装备的分身"><span class="packing-avatar-loading">正在展开分身</span></div>
   <div class="pw-avatar-state" id="packing-appearance-state" role="status"></div>
   <button class="pw-inspect" data-action="packing-inspect" aria-pressed="false">穿戴细节</button>
   <div class="pw-slots" id="packing-slots" role="group" aria-label="选择装备部位"></div>
  </div><div class="pw-selection" id="packing-info"></div></div>
  <footer class="pw-footer"><div id="packing-footer-summary" aria-live="polite"></div><button class="game-primary-action pw-depart" data-action="start-journey" id="packing-depart">启程</button></footer>
 </section>`;
}
export function prepareSlots(loadout,environment,selectedSlot='shell'){
 const resolved=resolveEquipment(loadout,environment);
 return resolved.availableSlots.map(slot=>`<button type="button" data-equipment-slot="${esc(slot.id)}" class="pw-slot" aria-pressed="${selectedSlot===slot.id}" aria-label="${esc(slot.label)}，当前${esc(ITEMS[resolved.loadout.slots[slot.id]]?.name||'未选')}，查看可穿戴装备">${gearGlyph(slot.id)}<span>${esc(slot.label)}</span></button>`).join('');
}
function itemFact(item){
 const effects=item.effects;
 if(item.slotId==='shell'||item.slotId==='gloves')return `保温 +${effects.insulation}`;
 if(item.slotId==='oxygen')return `${totalGasL(gasLoadout({slots:{oxygen:item.id}}))} L 储气`;
 if(item.slotId==='iceTool')return `攀爬耗力 ${num(effects.climbEfficiency,2)}×`;
 return `抓地 +${effects.iceGripBonus}`;
}
export function prepareInfo({person,loadout,evaluation,notice='',locked=false,selectedSlot='shell',canUndo=false,inspectionSlot=null}){
 const slot=SLOTS.find(row=>row.id===selectedSlot)||SLOTS[0],items=Object.values(ITEMS).filter(row=>row.slotId===slot.id);
 const availability=evaluation?.itemAvailability||{};
 return `<h2 class="sr-only">${esc(slot.name)}</h2>
  <div class="pw-item-rail" role="group" aria-label="${esc(slot.name)}装备">
   ${items.map(item=>{const selected=loadout.slots[slot.id]===item.id,allowed=availability[item.id]?.allowed!==false;
    return `<button type="button" class="pw-item" data-equipment-candidate="${esc(item.id)}" aria-pressed="${selected}" aria-label="${esc(item.name)}${selected?'，当前选择':''}${allowed?'':', 使用条件尚未满足，查看原因'}" data-available="${allowed}"><span class="pw-item-art">${renderEquipmentSvg(item.id)}</span><strong>${esc(item.name)}</strong><small>${esc(itemFact(item))}</small><span class="pw-item-mark" aria-hidden="true">${selected?'✓':allowed?'':'锁'}</span></button>`;
   }).join('')}
  </div><p class="pw-change" role="status">${esc(notice)}</p>
  ${locked?'<span class="pw-lock-note" id="packing-profile-lock">本局档案已固定；这里调整下次出发。</span>':''}`;
}
export function packingSummary({person,loadout,evaluation:e,access,selectedSlot}){
 const ratio=Math.max(0,e.loadRatio||0),blocker=e.blockers[0];
 const risk=!access.allowed?access.reason:blocker?readable(blocker):null;
 const labels={'cold-window':'保温偏低 · 减少等待','wind-window':'强风暴露 · 留足余量','high-load':'负担较高 · 放慢节奏','oxygen-tight':'供氧偏紧 · 减少停留','unknown-load-reference':'负重基准未知 · 查看档案','upper-condition':'上段需休整 · 查看原因'};
 const warnings=(e.warnings||[]).filter((warning,index,rows)=>rows.findIndex(row=>row.code===warning.code)===index);
 const advisory=warnings.length?`<button class="pw-advisory" data-action="packing-risks" aria-label="查看${warnings.length}项出发预警的原因与应对">${warnings.map(warning=>`<span data-warning="${esc(warning.code)}">${esc(labels[warning.code]||readable(warning))}</span>`).join('')}</button>`:'';
 const target=blocker?.slotId;
 const check=e.oxygenCheck;
 const item=ITEMS[loadout.slots[selectedSlot]];
 const effect=selectedSlot==='footwear'?'冰面抓地 +'+num(e.totals.iceGripBonus)
   :selectedSlot==='shell'||selectedSlot==='gloves'?'整套保温 '+num(e.totals.insulation)
   :selectedSlot==='oxygen'?'储气 '+num(check?.budgetL??totalGasL(gasLoadout(loadout)))+' L'
   :item?itemFact(item):'';
 const fieldFacts=`<span class="pw-current-effect">${gearGlyph(selectedSlot)}${esc(effect)}</span>`;
 return `<div class="pw-weight"><span>随身负重 <strong>${num(e.totals.weightKg,1)} / ${num(person.body.carryCapacityKg)} kg</strong></span><span class="pw-weight-track" aria-hidden="true"><i style="width:${Math.min(100,ratio*100)}%"></i></span></div>
 ${check?.roundTrip?`<button type="button" class="pw-effects" data-action="packing-details" aria-label="查看步速与南坳往返用氧">${fieldFacts}<span class="pw-more-effect">出发预算</span><span aria-hidden="true">›</span></button>`:`<div class="pw-effects">${fieldFacts}</div>`}
 ${risk||advisory?`<div class="pw-state-messages">${risk?`<div class="pw-risk" role="status"><span>${esc(risk)}</span>${target?`<button data-equipment-slot="${esc(target)}">调整${esc(SLOTS.find(slot=>slot.id===target)?.label||'装备')}</button>`:!access.allowed?'<button data-action="route-access">查看条件</button>':''}</div>`:''}${advisory}</div>`:''}`;
}
export function loadoutLibrary({current,saved=[],manage=false}){
 const rows=manage?saved:[...Object.values(PRESETS),...saved];
 return `<div class="atlas-sheet-handle" data-sheet-handle><span></span></div><header class="atlas-sheet-header"><div><h2>${manage?'管理已存方案':'整套试穿'}</h2></div><button class="atlas-close" data-modal="0" aria-label="关闭方案选择">×</button></header><div class="pw-set-body"><div class="pw-set-grid">${rows.map(set=>{const resolved=resolveEquipment(set),selected=SLOTS.every(slot=>current.slots[slot.id]===resolved.loadout.slots[slot.id]);return `<div class="pw-set-wrap"><button class="pw-set" data-loadout-select="${esc(set.id)}" aria-pressed="${selected}"><span class="pw-set-art">${renderLoadoutSvg(set)}</span><strong>${esc(set.name)}</strong><small>${num(resolved.totals.weightKg,1)} kg</small>${selected?'<span class="pw-set-check" aria-hidden="true">✓</span>':''}</button>${manage?`<button data-loadout-remove="${esc(set.id)}" aria-label="移除${esc(set.name)}方案" class="pw-set-remove">移除</button>`:''}</div>`;}).join('')}</div>${manage&&!saved.length?'<p>还没有命名保存的方案。</p>':''}<div class="pw-set-actions"><button data-action="save-loadout">保存当前方案</button><button data-action="manage-loadouts">${manage?'返回整套方案':'管理已存方案'}</button></div></div>`;
}
