import {BODY_METRICS,SKILLS,getSkillInfo} from './participant.mjs?build=v21.2-20261105-route-stories';
import {symbol,tierMarks} from './field-symbols.mjs';
import {renderEquipmentSvg} from './equipment-appearance.mjs?build=khumbu-field-30';

function ropePlate(){
 return '<svg viewBox="0 0 120 76" aria-hidden="true" fill="none" stroke-linecap="round"><g transform="rotate(18 60 38)"><path d="M58 -5q-4 18 2 29m1 23q-4 14 1 34" stroke="#887357" stroke-width="5"/><path d="M58 -5q-4 18 2 29m1 23q-4 14 1 34" stroke="#d3c6a3" stroke-width="2" stroke-dasharray="2 3"/><path d="M53 26q2-12 12-10t8 13l-6 24q-2 10-11 9t-9-11z" stroke="#89999c" stroke-width="5"/><path d="m67 47 4-14" stroke="#d9ae6c" stroke-width="6"/><path d="M53 25q2-11 11-10" stroke="#dbe6e8" stroke-width="2"/></g></svg>';
}
const plates={iceTool:()=>renderEquipmentSvg('basic-axe'),fixedRope:ropePlate};

// Each column is a single selectable preset. The chart and the profile screen
// read the same body attributes, skill tiers, and instrument artwork.
export function presetComparison(person,capabilities,kind){
 const technique=kind==='technique';
 const title=technique?person.techniqueName:person.bodyName;
 const head='<span class="preset-heading"><b>'+title+'</b><i class="preset-check" aria-hidden="true"></i></span>';
 if(technique){
  const tools=SKILLS.filter(skill=>skill.active).map(skill=>{
   const info=getSkillInfo(skill.id,person.skills[skill.id]);
   return '<span class="preset-skill"><span class="preset-tool">'+(plates[skill.id]?.()||symbol('skills'))+'</span><b>'+info.name+'</b><span class="preset-tier">'+tierMarks(info.tier??0)+info.levelLabel+'</span><span class="preset-effect">'+info.sceneEffect.split('。')[0]+'</span></span>';
  });
  return '<span class="preset-column">'+head+tools.join('')+'</span>';
 }
 const gauges=BODY_METRICS.filter(metric=>metric.active&&metric.max&&Number.isFinite(person.body[metric.id])).map(metric=>{
  const value=person.body[metric.id],pct=Math.min(100,Math.max(0,100*value/metric.max));
  return '<span class="preset-measure">'+symbol(metric.id)+'<span>'+metric.name+'</span><b>'+value+'</b><i aria-hidden="true"><u style="width:'+pct+'%"></u></i></span>';
 });
 const load='<span class="preset-load">'+symbol('carryCapacityKg')+'负重基准 <b>'+person.body.carryCapacityKg+' kg</b></span>';
 const pace=capabilities.flatMps?.toFixed(2)??'—',gas=capabilities.roundTrip;
 return '<span class="preset-column">'+head+gauges.join('')+load+'<span class="preset-outlook">同装备 · 大本营平地</span><span class="preset-result">步速 <b>'+pace+' m/s</b></span><span class="preset-result">南坳往返 <b>'+(gas.reason?'需休整':'约 '+Math.ceil(gas.litres)+' L')+'</b></span></span>';

}

export function skillInstruments(person){
 const active=SKILLS.filter(skill=>skill.active);
 return `<header class="instrument-head"><h2>攀登与冰雪</h2><button type="button" class="preset-choice" data-action="technique-settings">${person.techniqueName}<span aria-hidden="true">⌄</span></button></header><div class="technique-plates">${active.map(skill=>{
  const info=getSkillInfo(skill.id,person.skills[skill.id]);return `<button class="technique-plate" data-skill-info="${skill.id}" aria-label="${skill.name}，${info.levelLabel}，查看作用"><span class="technique-object">${plates[skill.id]?.()||symbol('skills')}</span><strong>${skill.name}</strong><span class="technique-rank">${tierMarks(info.tier??0)}${info.levelLabel}</span><small class="technique-where">${info.sceneLabel}</small></button>`;
 }).join('')}</div><details class="future-abilities"><summary>${symbol('lock')}未开放技能</summary><div>${SKILLS.filter(s=>!s.active).map(s=>`<button data-skill-info="${s.id}">${s.name}</button>`).join('')}</div></details>`;
}
export function bodyInstruments(person){
 return `<header class="instrument-head"><h2>基础能力</h2><button class="preset-choice" data-action="body-all">能力说明 <span aria-hidden="true">›</span></button></header><div class="body-instruments">${BODY_METRICS.filter(m=>m.active&&Number.isFinite(person.body[m.id])).map(m=>{
 const v=person.body[m.id],isLoad=m.unit==='kg',unit=isLoad?'kg':'/ 100';
 return `<button data-body-metric="${m.id}" class="body-instrument">${symbol(m.id)}<span>${m.name}</span><strong>${v}<small> ${unit}</small></strong>${isLoad?'':`<span class="body-gauge" aria-hidden="true"><i style="width:${Math.min(100,Math.max(0,v))}%"></i></span>`}</button>`;
 }).join('')}</div>`;
}

