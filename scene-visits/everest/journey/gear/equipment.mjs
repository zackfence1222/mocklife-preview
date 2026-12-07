// Expedition equipment game parameters. These are not measured outdoor ratings.
// Item weights are additions/replacements relative to the included 8 kg safety
// kit. BASE_EQUIPMENT is added exactly once, never once per slot or per preset.
// The included safety kit also supplies the field headlamp. Its existing 8 kg
// baseline is unchanged; no battery capacity or runtime rating is invented.
export const CATALOG_VERSION = 'expedition-equipment-v1';
const deepFreeze=value=>{
  if(value&&typeof value==='object'&&!Object.isFrozen(value)){
    Object.values(value).forEach(deepFreeze);Object.freeze(value);
  }
  return value;
};
const clone=value=>JSON.parse(JSON.stringify(value));
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const own=(object,key)=>Object.hasOwn(object,key);
const cleanText=(value,fallback,limit=80)=>typeof value==='string'&&value.trim()?value.trim().slice(0,limit):fallback;
export const BASE_EQUIPMENT=deepFreeze({name:'基础安全装备',weightKg:8,bulk:0,rigidity:0,insulation:55,iceGripBonus:0,oxygenSeconds:0,climbEfficiency:1});

export const SLOTS=deepFreeze([
  {id:'shell',name:'保温外层',label:'外层',required:true,sceneTags:['alpine','city']},
  {id:'footwear',name:'足部抓地',label:'足部',required:true,sceneTags:['alpine','city']},
  {id:'gloves',name:'手部保护',label:'手套',required:true,sceneTags:['alpine','city']},
  {id:'iceTool',name:'攀登工具',label:'冰镐',required:true,sceneTags:['alpine']},
  {id:'oxygen',name:'供氧储备',label:'供氧',required:true,sceneTags:['alpine']},
]);
const item=(id,slotId,name,description,benefit,tradeoff,effects,extra={})=>({
  id,slotId,name,description,benefit,tradeoff,sceneTags:['alpine'],weightKg:effects.weightKg,
  effects:{weightKg:0,bulk:0,rigidity:0,insulation:0,iceGripBonus:0,oxygenSeconds:0,climbEfficiency:1,...effects},
  minimumStrength:0,minimumSkill:{},...extra,
});
export const ITEMS=deepFreeze(Object.fromEntries([
  item('storm-shell','shell','防寒外层','为高处停步与等风保留暖意。','高处受冷更慢','增加负重与动作负担',{weightKg:.8,bulk:3,rigidity:2,insulation:20}),
  item('light-shell','shell','轻量防风层','轻装行进，减少外层牵制。','更轻，转身更灵活','保温较弱，要减少久等',{weightKg:.3,bulk:1,insulation:5},{sceneTags:['alpine','city']}),
  item('expedition-shell','shell','极寒羽绒层','更厚的保温层，用动作余量换取暖意。','保温储备更高','更重、更蓬松',{weightKg:1.5,bulk:4,rigidity:3,insulation:30}),
  item('snow-soles','footwear','标准雪地底','基础雪地鞋的稳定配置。','负担适中','没有额外冰面抓地加成',{weightKg:.25,bulk:1,rigidity:1}),
  item('technical-crampons','footwear','技术冰爪','硬冰路段的抓地选择。','冰面抓地 +20','脚部更重、动作更受限',{weightKg:.4,bulk:2,rigidity:2,iceGripBonus:20}),
  item('light-traction','footwear','轻便防滑底','轻量的防滑配置，适合持续行进。','轻便，冰面抓地 +8','抓地弱于技术冰爪',{weightKg:.1,iceGripBonus:8},{sceneTags:['alpine','city']}),
  item('insulated-gloves','gloves','保温手套','兼顾基础操作与手部保温。','增加保温余量','略增关节与体积负担',{weightKg:.2,bulk:1,rigidity:1,insulation:5}),
  item('dexterity-gloves','gloves','灵巧手套','让手部动作更自由。','轻便，手部牵制少','没有额外保温加成',{weightKg:.05},{sceneTags:['alpine','city']}),
  item('expedition-mitts','gloves','加厚连指手套','更厚的手部防护。','手部保温更强','体积更大、操作更受限',{weightKg:.35,bulk:2,rigidity:2,insulation:10}),
  item('basic-axe','iceTool','基础冰镐','按基础动作一步一步上移。','攀爬耗力保持基准','比轻型工具更重',{weightKg:.25,bulk:1,rigidity:2},{minimumStrength:50,minimumSkill:{iceTool:1}}),
  item('compact-axe','iceTool','轻型行进冰镐','以较少负重换取行进灵活性。','工具更轻','攀爬耗力 ×1.08',{weightKg:.12,rigidity:1,climbEfficiency:1.08},{minimumStrength:50,minimumSkill:{iceTool:1}}),
  item('technical-axe','iceTool','技术冰镐','需要力量与熟练冰镐动作的技术工具。','攀爬耗力 ×0.88','更重；需力量70、冰镐熟练',{weightKg:.55,bulk:2,rigidity:2,climbEfficiency:.88},{minimumStrength:70,minimumSkill:{iceTool:2}}),
  item('standard-oxygen','oxygen','标准供氧','进入冲顶雪坡后开始消耗。','170秒操作预算','承担标准储备重量',{weightKg:.5,bulk:1,rigidity:1,oxygenSeconds:170}),
  item('compact-oxygen','oxygen','轻量供氧','为短时行动减少携带负担。','更轻、占用更少','仅125秒操作预算',{weightKg:.25,oxygenSeconds:125}),
  item('reserve-oxygen','oxygen','长程供氧','为等风、重试与返回留更多余量。','230秒操作预算','额外负重与体积',{weightKg:1.15,bulk:2,rigidity:1,oxygenSeconds:230}),
].map(row=>[row.id,row])));

export const PRESETS=deepFreeze({
  warm:{id:'warm',name:'保温方案',description:'优先照顾风寒中的等待，承担更多行动负担。',benefit:'保温80，供氧170秒',tradeoff:'总重10kg，额外冰面抓地为0',slots:{shell:'storm-shell',footwear:'snow-soles',gloves:'insulated-gloves',iceTool:'basic-axe',oxygen:'standard-oxygen'}},
  light:{id:'light',name:'轻快方案',description:'轻装前进，需要更紧凑地安排停步与冲顶。',benefit:'总重8.82kg，体积负担更少',tradeoff:'保温60，供氧125秒，攀爬耗力×1.08',slots:{shell:'light-shell',footwear:'light-traction',gloves:'dexterity-gloves',iceTool:'compact-axe',oxygen:'compact-oxygen'}},
  grip:{id:'grip',name:'冰面方案',description:'用抓地与动作支撑面对冰片和冰壁。',benefit:'冰面抓地+20，供氧170秒',tradeoff:'保温60，高处不要久等',slots:{shell:'light-shell',footwear:'technical-crampons',gloves:'dexterity-gloves',iceTool:'basic-axe',oxygen:'standard-oxygen'}},
});

function sceneTags(environment={}){
  const raw=environment?.sceneTags;
  if(raw===undefined)return ['alpine'];
  const tags=Array.isArray(raw)?raw:typeof raw==='string'?[raw]:[];
  return [...new Set(tags.filter(tag=>typeof tag==='string'&&tag.trim()).map(tag=>tag.trim()))];
}
const fitsScene=(definition,tags)=>definition.sceneTags.includes('*')||definition.sceneTags.some(tag=>tags.includes(tag));
const issue=(code,message,extra={})=>({code,message,...extra});

// Omitted input means the initial warm preset. Explicit incomplete or corrupt
// input is never silently replaced with a full, apparently valid outfit.
export function normalizeLoadout(input,environment={}){
  if(input===undefined)input='warm';
  let source=input,issues=[];
  if(typeof input==='string'){
    if(own(PRESETS,input))source={...PRESETS[input],presetId:input};
    else {source={};issues.push(issue('unknown-preset',`未找到配装方案：${input.slice(0,80)}`));}
  }
  if(!source||typeof source!=='object'||Array.isArray(source)){
    source={};issues.push(issue('invalid-loadout','配装数据无效，请重新选择装备。'));
  }
  const rawSlots=source.slots&&typeof source.slots==='object'&&!Array.isArray(source.slots)?source.slots:{};
  const slots=Object.fromEntries(SLOTS.map(slot=>[slot.id,null]));
  for(const key of Object.keys(rawSlots)){
    if(!SLOTS.some(slot=>slot.id===key)){issues.push(issue('unknown-slot',`已移除未知装备槽位：${key.slice(0,80)}`,{severity:'warning'}));continue;}
    const id=rawSlots[key];
    if(id===null||id===undefined||id==='')continue;
    if(typeof id!=='string'||!own(ITEMS,id)){
      issues.push(issue('unknown-item',`${SLOTS.find(slot=>slot.id===key).name}的装备已失效，请重新选择。`,{slotId:key}));continue;
    }
    if(ITEMS[id].slotId!==key){issues.push(issue('wrong-slot',`${ITEMS[id].name}不能放入${SLOTS.find(slot=>slot.id===key).name}。`,{slotId:key,itemId:id}));continue;}
    slots[key]=id;
  }
  // Keep an explanation for a cleaned invalid selection until its slot is fixed.
  if(Array.isArray(source.normalizationIssues))for(const previous of source.normalizationIssues){
    if(previous&&['unknown-item','wrong-slot'].includes(previous.code)&&own(slots,previous.slotId)&&!slots[previous.slotId]&&!issues.some(entry=>entry.code===previous.code&&entry.slotId===previous.slotId)){
      issues.push(issue(previous.code,cleanText(previous.message,'装备已失效，请重新选择。',180),{slotId:previous.slotId}));
    }
  }
  const tags=sceneTags(environment);
  for(const slot of SLOTS)if(slot.required&&fitsScene(slot,tags)&&!slots[slot.id])issues.push(issue('missing-slot',`请为${slot.name}选择装备。`,{slotId:slot.id}));
  const presetId=Object.values(PRESETS).find(preset=>SLOTS.every(slot=>slots[slot.id]===preset.slots[slot.id]))?.id??null;
  return {id:cleanText(source.id,presetId||'custom',64),name:cleanText(source.name,presetId?PRESETS[presetId].name:'我的配装',40),presetId,catalogVersion:CATALOG_VERSION,slots,normalizationIssues:issues};
}

export function resolveEquipment(input,environment={}){
  const loadout=normalizeLoadout(input,environment),tags=sceneTags(environment);
  const availableSlots=SLOTS.filter(slot=>fitsScene(slot,tags));
  const availableItems=Object.values(ITEMS).filter(entry=>fitsScene(entry,tags)&&availableSlots.some(slot=>slot.id===entry.slotId));
  const blockers=loadout.normalizationIssues.filter(entry=>entry.severity!=='warning');
  const warnings=loadout.normalizationIssues.filter(entry=>entry.severity==='warning');
  const items=[];
  const totals={...BASE_EQUIPMENT};delete totals.name;
  for(const slot of SLOTS){
    const id=loadout.slots[slot.id];if(!id)continue;
    const entry=ITEMS[id];
    if(!fitsScene(slot,tags)||!fitsScene(entry,tags)){
      blockers.push(issue('scene-mismatch',`${entry.name}不适用于当前场景。`,{slotId:slot.id,itemId:id}));continue;
    }
    items.push(entry);
    for(const key of ['weightKg','bulk','rigidity','insulation','iceGripBonus','oxygenSeconds'])totals[key]+=entry.effects[key];
    totals.climbEfficiency*=entry.effects.climbEfficiency;
  }
  totals.insulation=clamp(totals.insulation,0,90);
  totals.iceGripBonus=clamp(totals.iceGripBonus,0,20);
  totals.climbEfficiency=clamp(totals.climbEfficiency,.85,1.1);
  for(const key of Object.keys(totals))totals[key]=Number(totals[key].toFixed(4));
  if(tags.length===0)blockers.push(issue('missing-scene','场景标签无效，无法判断装备适用范围。'));
  return {loadout,items,totals,blockers,warnings,availableSlots,availableItems,sceneTags:tags};
}

function itemRequirements(entry,body={},skills={},tags=['alpine']){
  const blockers=[];
  const slot=SLOTS.find(slot=>slot.id===entry.slotId);
  if(!fitsScene(entry,tags)||!fitsScene(slot,tags))blockers.push(issue('scene-mismatch','不适用于当前场景。',{itemId:entry.id,slotId:entry.slotId}));
  if(entry.minimumStrength>0&&(!finite(body?.strength)||body.strength<entry.minimumStrength))blockers.push(issue('minimum-strength',`需要力量${entry.minimumStrength}，当前${finite(body?.strength)?body.strength:'未配置'}。`,{itemId:entry.id,slotId:entry.slotId,required:entry.minimumStrength,actual:finite(body?.strength)?body.strength:null}));
  for(const [skill,minimum]of Object.entries(entry.minimumSkill)){
    const raw=skills?.[skill];
    const actual=finite(raw)&&Number.isInteger(raw)&&raw>=0&&raw<=3?raw:null;
    if(actual===null||actual<minimum)blockers.push(issue('minimum-skill',`需要${skill==='iceTool'?'冰镐使用':skill}${minimum>=2?'熟练':'入门'}（${minimum}级），当前${actual===null?'未配置':actual+'级'}。`,{itemId:entry.id,slotId:entry.slotId,skillId:skill,required:minimum,actual}));
  }
  return {allowed:blockers.length===0,blockers,reasons:blockers.map(entry=>entry.message)};
}

export function evaluateEquipment(body,skills,input,environment={}){
  const resolved=resolveEquipment(input,environment);
  const itemAvailability=Object.fromEntries(Object.values(ITEMS).map(entry=>[entry.id,itemRequirements(entry,body,skills,resolved.sceneTags)]));
  const blockers=[...resolved.blockers];
  for(const entry of resolved.items)blockers.push(...itemAvailability[entry.id].blockers.filter(issue=>issue.code!=='scene-mismatch'));
  const warnings=[...resolved.warnings];
  const capacity=body?.carryCapacityKg;
  const loadRatio=finite(capacity)&&capacity>0?resolved.totals.weightKg/capacity:null;
  if(loadRatio===null)warnings.push(issue('unknown-load-reference','未配置负重基准，暂不能比较行动负担。'));
  else if(loadRatio>.85)warnings.push(issue('high-load','装备负担较高，会按现有负重规则增加耗力、降低动作表现；仍可出发。',{loadRatio}));
  if(finite(environment?.temperatureMin)&&environment.temperatureMin<-40&&resolved.totals.insulation<75)warnings.push(issue('cold-window','本次风寒较强；保温余量较少，要减少高处等待。'));
  if(finite(environment?.wind)&&environment.wind>30&&resolved.totals.insulation<75)warnings.push(issue('wind-window','强风中停步会增加暴露，请为等风和返回留余量。'));
  return {...resolved,blockers,warnings,allowed:blockers.length===0,loadRatio,itemAvailability};
}

// Validate body/skill eligibility with evaluateEquipment before starting a run.
// This function rejects structurally incomplete outfits and returns a detached,
// deeply immutable snapshot; later editing a saved profile cannot alter a run.
export function createEquipmentSnapshot(input,environment={}){
  const resolved=resolveEquipment(input,environment);
  if(resolved.blockers.length){
    const error=new TypeError(resolved.blockers.map(entry=>entry.message).join(' '));
    error.blockers=clone(resolved.blockers);throw error;
  }
  const {loadout}=resolved;
  return deepFreeze(clone({schemaVersion:1,catalogVersion:CATALOG_VERSION,id:loadout.id,name:loadout.name,presetId:loadout.presetId,sceneTags:resolved.sceneTags,slots:loadout.slots,items:resolved.items,totals:resolved.totals}));
}
