// Shared, display-only resource HUD. Game rules and resource updates stay with
// the expedition model. Call sync after the legacy HUD writes its numeric IDs.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(value,fallback=0)=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))?Number(value):fallback;
const number=n=>String(Math.round(n));
const pct=n=>`${Math.round(clamp(n,0,1)*10000)/100}%`;
const icon=name=>`<svg class="gv-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${{
 stamina:'<path d="m13 2-8 12h6l-1 8 9-13h-7Z"/>',
 cold:'<path d="M14 14.5V5a3 3 0 0 0-6 0v9.5a5 5 0 1 0 6 0Z"/><path d="M11 8v9m6-9h3m-3 4h2"/><circle cx="11" cy="18" r="1.5"/>',
 oxygen:'<rect x="7" y="6" width="10" height="15" rx="3"/><path d="M10 6V3h4v3m-5 6h6m-4-9V1m5 2h3"/>',
 }[name]}</svg>`;

export function mapGameVitals({stamina=95,staminaCap,fatigue=10,coldLoad=0,oxygenSeconds=0,oxygenCapacity=0,oxygenEnabled=false}={}){
 const tired=clamp(finite(fatigue,10),0,100),cap=clamp(finite(staminaCap,100-.5*tired),0,100),energy=clamp(finite(stamina,95),0,100),cold=clamp(finite(coldLoad),0,80);
 const energyLevel=energy<=10?'danger':energy<30?'warning':'normal',energyState=energy<=10?'快耗尽':energy<30?'偏低':'充足';
 const coldLevel=cold>=65?'danger':cold>=40?'warning':cold>=20?'watch':'normal',coldState=cold>=65?'危险':cold>=40?'受影响':cold>=20?'变冷':'暖和';
 const enabled=oxygenEnabled===true,seconds=Math.max(0,finite(oxygenSeconds)),capacity=Math.max(0,finite(oxygenCapacity)),knownCapacity=capacity>0;
 const oxygenLevel=seconds<=15?'danger':seconds<45?'warning':'normal',oxygenState=!knownCapacity?'预算待确认':seconds<=0?'已耗尽':seconds<=15?'快用尽':seconds<45?'偏低':'供氧中';
 return {
  stamina:{value:energy,cap,fatigue:tired,ratio:energy/100,capRatio:cap/100,lockedRatio:(100-cap)/100,level:energyLevel,state:energyState,
   valueText:`剩余 ${number(energy)}`,capText:`恢复上限 ${number(cap)}`,fillWidth:pct(energy/100),capWidth:pct(cap/100),lockedWidth:pct((100-cap)/100),
   ariaLabel:`体力 ${number(energy)}，当前可恢复上限 ${number(cap)}，疲劳 ${number(tired)}。${energyState}。斜纹区域因疲劳暂不可恢复，点按查看身体详情。`},
  cold:{value:cold,ratio:cold/80,level:coldLevel,state:coldState,valueText:`${number(cold)} / 80`,fillWidth:pct(cold/80),thresholdText:cold>=80?'已到停止线':'停止线',
   ariaLabel:`当前受冷积累 ${number(cold)} / 80，越高越危险。${coldState}。${cold>=80?'已到停止线。':cold>=40?'受冷已影响动作。':''}点按查看身体详情。`},
  oxygen:{enabled,seconds,capacity,knownCapacity,ratio:knownCapacity?clamp(seconds/capacity,0,1):0,level:oxygenLevel,state:oxygenState,
   timeText:`${Math.ceil(seconds)}秒`,fillWidth:pct(knownCapacity?seconds/capacity:0),
   ariaLabel:enabled?`供氧剩余 ${Math.ceil(seconds)} 秒，${knownCapacity?`本局装备总预算 ${number(capacity)} 秒`:'装备容量尚未确认'}。${oxygenState}，点按查看身体详情。`:'供氧未启用。'},
 };
}

function actionMarkup(attribute){
 const value=String(attribute??'data-action="body"').trim();
 if(!/^data-(?:action|snow)=(?:"[a-z][a-z0-9-]*"|'[a-z][a-z0-9-]*')$/.test(value))throw new TypeError('actionAttribute must be data-action="body" or data-snow="vitals" style markup');
 return value;
}

// Returns children for an outer .game-vitals group. Legacy numeric/bar nodes
// are hidden siblings; old .textContent writes cannot destroy the visual bars.
export function gameVitalsMarkup({actionAttribute='data-action="body"',legacyIds=false}={}){
 const action=actionMarkup(actionAttribute),id=name=>legacyIds?` id="${name}-metric"`:'',legacy=name=>legacyIds?`<strong id="${name}" class="gv-legacy" aria-hidden="true" hidden></strong><span id="${name}-bar" class="gv-legacy" aria-hidden="true" hidden></span>`:'';
 return `<button type="button" class="gv-vital gv-stamina${legacyIds?' metric':''}" data-gv-vital="stamina"${id('stamina')} ${action} aria-label="查看体力与疲劳详情">
  <span class="gv-heading">${icon('stamina')}<span class="gv-label">体力</span><span class="gv-state" data-gv="stamina-state">充足</span></span>
  <span class="gv-track gv-stamina-track" aria-hidden="true"><span class="gv-capacity" data-gv="stamina-capacity"></span><span class="gv-locked" data-gv="stamina-locked"></span><span class="gv-fill" data-gv="stamina-fill"></span><span class="gv-cap-marker" data-gv="stamina-marker"></span></span>
  <span class="gv-meta"><span data-gv="stamina-value">剩余 95</span><span class="gv-cap-copy" data-gv="stamina-cap">恢复上限 95</span></span>${legacy('stamina')}
 </button>
 <button type="button" class="gv-vital gv-cold${legacyIds?' metric':''}" data-gv-vital="cold"${id('cold')} ${action} aria-label="查看受冷积累详情">
  <span class="gv-heading">${icon('cold')}<span class="gv-label">受冷</span><span class="gv-state" data-gv="cold-state">暖和</span></span>
  <span class="gv-track gv-cold-track" aria-hidden="true"><span class="gv-fill" data-gv="cold-fill"></span><span class="gv-cold-effect"></span><span class="gv-cold-danger"></span><span class="gv-stop-marker"></span></span>
  <span class="gv-meta"><span data-gv="cold-value">0 / 80</span><span data-gv="cold-threshold">停止线</span></span>${legacy('cold')}
 </button>
 <button type="button" class="gv-vital gv-oxygen${legacyIds?' metric':''}" data-gv-vital="oxygen"${id('oxygen')} ${action} aria-label="查看供氧预算详情" hidden>
  <span class="gv-heading">${icon('oxygen')}<span class="gv-label">供氧</span><span class="gv-state" data-gv="oxygen-state">供氧中</span></span>
  <span class="gv-track gv-oxygen-track" aria-hidden="true"><span class="gv-fill" data-gv="oxygen-fill"></span></span><span class="gv-oxygen-time" data-gv="oxygen-time">0秒</span>${legacy('oxygen')}
 </button>`;
}

export function syncGameVitals(root,resources={}){
 const state=mapGameVitals(resources),query=key=>root.querySelector(`[data-gv="${key}"]`),text=(key,value)=>{const node=query(key);if(node&&node.textContent!==value)node.textContent=value;},style=(key,property,value)=>query(key)?.style.setProperty(property,value);
 for(const name of ['stamina','cold','oxygen']){const button=root.querySelector(`[data-gv-vital="${name}"]`);if(!button)continue;button.dataset.level=state[name].level;button.setAttribute('aria-label',state[name].ariaLabel);button.classList.toggle('metric-warning',['warning','danger'].includes(state[name].level));}
 text('stamina-state',state.stamina.state);text('stamina-value',state.stamina.valueText);text('stamina-cap',state.stamina.capText);
 style('stamina-fill','width',state.stamina.fillWidth);style('stamina-capacity','width',state.stamina.capWidth);style('stamina-locked','width',state.stamina.lockedWidth);style('stamina-marker','left',state.stamina.capWidth);
 const staminaButton=root.querySelector('[data-gv-vital="stamina"]');if(staminaButton)staminaButton.dataset.fatigue=String(state.stamina.cap<99.5);
 text('cold-state',state.cold.state);text('cold-value',state.cold.valueText);text('cold-threshold',state.cold.thresholdText);style('cold-fill','width',state.cold.fillWidth);
 text('oxygen-state',state.oxygen.state);text('oxygen-time',state.oxygen.timeText);style('oxygen-fill','width',state.oxygen.fillWidth);
 const oxygen=root.querySelector('[data-gv-vital="oxygen"]');if(oxygen){oxygen.hidden=!state.oxygen.enabled;oxygen.classList.toggle('hidden',!state.oxygen.enabled);oxygen.dataset.capacityKnown=String(state.oxygen.knownCapacity);}
 // Keep callers' legacy selectors meaningful, including when no old render ran.
 for(const [name,value]of [['stamina',number(state.stamina.value)],['cold',number(state.cold.value)],['oxygen',state.oxygen.enabled?state.oxygen.timeText:'未启用']]){const node=root.querySelector(`#${name}`);if(node)node.textContent=value;}
 root.classList.toggle('has-oxygen',state.oxygen.enabled);root.dataset.coldState=state.cold.level;
 return state;
}
