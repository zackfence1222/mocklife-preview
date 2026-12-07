import {assessFoothold,BODY_PRESETS} from './alpine-body-interaction.mjs?build=everest-interaction-20261109-f4';
import {instrumentsMarkup,syncInstruments} from './alpine-expedition-instruments.mjs?build=everest-interaction-20261109-f4';
import {arrivalCamera} from './passage-crossing-arrival.mjs?build=everest-required-passages-v1';
import {journeyRouteAt} from './passage-everest-journey-geometry.mjs?build=everest-required-passages-v1';
import {journeyCameraBasis} from './passage-everest-journey-camera.mjs?build=everest-required-passages-v1';
import {syncTrailMini,disposeTrailMini,mountOverviewTarget} from './field-lab-trail-mini.mjs?build=alpine-field-20261105-r5';
import {enableFilm,warmFilmPoster} from './field-lab-khumbu-film.mjs?build=alpine-field-20261105-r5';
import {beginSummitShot,restoreSummitShot,summitFrame,summitBeatAt,SUMMIT_SHOT_SECONDS} from './khumbu-summit-director.mjs?build=khumbu-k4-20261110';
import {createEverestExpedition,commandExpedition,getExpeditionIntent,getExpeditionSteering,stepEverestExpedition,getExpeditionView,serializeEverestExpedition,restoreEverestExpedition,setExpeditionFootholds} from './alpine-expedition-model.mjs?build=khumbu-field-30';
import {gameVitalsMarkup,syncGameVitals} from './game-vitals.mjs?build=v21.2-20261105-route-stories';
import {soundSwitch,syncSoundSwitches,gameCommand} from './game-controls.mjs?build=v21.2-20261105-route-stories';
import {createExpeditionAudio} from './field-lab-audio-system.mjs?build=khumbu-field-30';

import {createStorybook,storyMarkup,storySightline} from './passage-field-lab-journey-storybook.mjs?build=everest-required-passages-v1';
import {EXPEDITION_SAVE_KEY} from './alpine-field-storage.mjs?build=khumbu-field-30';
export {EXPEDITION_SAVE_KEY};
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const clock=seconds=>`${Math.floor(seconds/60)}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;
function fieldReading(value, unit, digits = 0) {
 if (!Number.isFinite(value)) return '—';
 const rounded = Number(value.toFixed(digits));
 return rounded.toFixed(digits).replace('-', '−') + ' ' + unit;
}
const summitMetres=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
function summitElevation(value) {
 return Number.isFinite(value)?summitMetres.format(value)+' m':'—';
}
const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${{pause:'M9 5v14M15 5v14',menu:'M4 6h16M4 12h16M4 18h16',body:'M8 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0M4 21v-2a8 8 0 0 1 16 0v2',route:'M5 20 9 11l4 3 6-10M4 20h2M18 4h2',settings:'M4 7h16M4 17h16M8 4v6M16 14v6',up:'m6 13 6-6 6 6M12 7v13',down:'m6 11 6 6 6-6M12 4v13'}[name]}"/></svg>`;
const sectionNames={'bc-c1':'昆布冰瀑','c1-c2':'西冰斗','c2-c3':'洛子壁','c3-c4':'通往南坳','c4-summit':'顶峰山脊'};
const challengeNames={bridge:'梯桥',wall:'冰壁',ridge:'山脊'};

/** One presentation/input owner. Rules own resources; the field owns all XYZ. */
export function mountEverestExpedition(host,{options={},saved=null,onExit=()=>{},onRecord=()=>false,storage=globalThis.localStorage}={}){
 const audio=createExpeditionAudio();
 let stories=createStorybook(saved?.stories);let activeStorySight=null;
 const requestedTest=new URLSearchParams(location.search).get('test'),directTest=['bridge','wall','ridge','summit','bottle','cold','heat','gas-empty'].includes(requestedTest)?requestedTest:null;
 const basinSample=requestedTest==='basin'&&!!saved;
 let testSession=!!directTest||basinSample,jumping=false,lastJumpStop=null;
 const listeners=[],keys=new Set(),suppressedKeys=new Set(),stick={x:0,y:0};
 const journeyId=typeof saved?.journeyId==='string'&&saved.journeyId?saved.journeyId:
  globalThis.crypto.randomUUID?.()||Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
 let field=null,state=null,disposed=false,exiting=false,raf=0,lastFrame=null,accumulator=0;
 let braceHeld=false,footMode=false,footDrag=null;
 let lookPointer=null,stickPointer=null,climbPointer=null,climbStride='short',pinch=null;
 const lookPointers=new Map();
 let panelName='loading',noticeTimer=null,noticeScope='global',noticeKind=null,lastSaveAttemptAt=0,recorded=false,previousView=null;
 let camera={lookYaw:0,lookPitch:0,cameraDistance:8.2,cameraMode:'follow',routeVisible:true};
 const audioRun={events:[],config:{},local:{},pending:null,phase:'playing',stage:'approach',time:0,p:0,r:{},body:{},gear:{}};
 let contactDistance=0,contactNumber=0,peakRevealAt=null,contextMarkup=null;
 let summitShot=null;
 const reducedMotion=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
 let terminalSaved=false,recordError='';
 const tideQA=new URLSearchParams(location.search).get('qa')==='1',tideTimeline=[];let tideLoggedAt=-Infinity;
 let campWalk=null,openingCampWalk=false,leavingThree=false,slowLoadTimer=null;

 host.innerHTML=`<section class="everest-expedition" aria-label="珠峰南坡自由行走旅程">
  <div class="ee-scene"></div><div class="ee-shade"></div><div class="ee-look" aria-label="拖动观察；双指调节距离"></div>
  <header class="ee-header"><h1 data-ee-read="location">珠峰南坡</h1><div class="ee-top-actions"><button type="button" class="ee-test-control" data-ee="test-next" aria-label="测试 · 跳到下一环节">测试跳段 <i aria-hidden="true">›</i></button><button type="button" class="ee-icon" data-ee="pause" aria-label="暂停与旅程设置">${icon('pause')}</button></div>
   <div class="ee-site-line"><time data-ee-read="clock">—</time><span>海拔 <b data-ee-read="altitude">—</b></span><span>模拟气温 <b data-ee-read="temperature">—</b></span></div>
  </header>
  <div class="ee-vitals game-vitals" role="group" aria-label="身体与装备余量">${instrumentsMarkup()}</div>
  <button type="button" class="ee-target trail-mini" data-ee="map" aria-label="查看路线图"><svg class="ee-nav-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 13 6-7 6 7M12 6v14"/></svg><span data-ee-read="target"></span><small data-ee-nav-distance></small></button><p class="ee-warning" role="status" hidden></p><p class="ee-toast" role="status" hidden></p>
  <button type="button" class="ee-story-cue" hidden></button>
  <div class="ee-footholds" hidden><svg aria-hidden="true"></svg><button class="ee-foot-handle" aria-label="将脚柄拖到脚点"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M8 3h7l-1 10 5 3v4H5v-4l3-4Z" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></button><p class="ee-foothold-help">拖动脚柄，落在冰沿上</p></div><div class="ee-controls" hidden><div class="ee-stick-wrap"><div class="ee-stick" role="group" tabindex="0" aria-label="移动摇杆，上推前进，下拉后退，左右横移；键盘WASD或方向键"><i class="ee-knob"></i></div><small>移动 · 松手停步</small></div><div class="ee-context"></div></div>
  <section class="ee-panel" role="dialog" aria-modal="true" aria-label="旅程面板"><div class="ee-panel-inner"></div></section>
 </section>`;
 const root=host.querySelector('.everest-expedition'),query=selector=>root.querySelector(selector);
 root.dataset.interactionRules='7';
 const panel=query('.ee-panel'),panelInner=query('.ee-panel-inner'),controls=query('.ee-controls');
 const scene=query('.ee-scene'),look=query('.ee-look'),joystick=query('.ee-stick'),knob=query('.ee-knob'),context=query('.ee-context');
 const listen=(target,type,callback,settings)=>{target.addEventListener(type,callback,settings);listeners.push(()=>target.removeEventListener(type,callback,settings));};
 const view=()=>state?getExpeditionView(state,activeInput()):null;
 const running=()=>state&&['active','resting','summit'].includes(state.phase);
 const heading=title=>`<div class="ee-panel-heading"><h2>${escape(title)}</h2></div>`;
 const action=(label,type,{primary=false,danger=false}={})=>gameCommand({label,action:type.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),scope:'ee',emphasis:primary?'primary':'secondary',danger,className:primary?'ee-primary':'ee-command'});
 const text=(key,value)=>{const node=query(`[data-ee-read="${key}"]`);if(node&&node.textContent!==value)node.textContent=value;};

 function neutral(){
  for(const key of keys)suppressedKeys.add(key);
  const heldFoot=footDrag;keys.clear();braceHeld=false;footDrag=null;stick.x=stick.y=0;knob.style.transform='translate(-50%,-50%)';
  for(const pointer of [stickPointer,lookPointer,climbPointer,heldFoot]){if(pointer)try{pointer.target.releasePointerCapture(pointer.id);}catch{}}
  for(const pointer of lookPointers.values()){try{pointer.target.releasePointerCapture(pointer.id);}catch{}}
  lookPointers.clear();pinch=null;stickPointer=lookPointer=climbPointer=null;
 }
 function toast(message,{scope='global',hideNavigation=false,kind=null}={}){
  if(disposed)return;const node=query('.ee-toast');node.textContent=message;node.hidden=!message;
  if(message&&hideNavigation)root.dataset.passageNotice='true';else delete root.dataset.passageNotice;
  noticeKind=message?kind:null;noticeScope=scope;if(noticeTimer)clearTimeout(noticeTimer);noticeTimer=null;
  if(message)noticeTimer=setTimeout(()=>{if(!disposed){node.hidden=true;delete root.dataset.passageNotice;}noticeTimer=null;},3500);
 }
 function persist(){
  if(testSession||!state||state.phase==='ready')return true;
  lastSaveAttemptAt=state.activeSeconds;
  try{storage.setItem(EXPEDITION_SAVE_KEY,JSON.stringify({schemaVersion:1,journeyId,state:serializeEverestExpedition(state),camera:{...camera,cameraMode:'follow'},summitShot,recorded,stories:stories.snapshot()}));return true;}
  catch{toast('当前浏览器未能保存，请保留页面后重试。');return false;}
 }
 let closeFilm = null, closeOverview = null;
 function stopFilm(){ closeFilm?.(); closeFilm = null; closeOverview?.(); closeOverview=null; }
 function setPanel(name,html){
  stopFilm();query('.ee-warning').hidden=true;query('.ee-footholds').hidden=true;
  if(noticeScope==='scene')toast('');
  neutral();panelName=name;root.dataset.overlay=name;panel.dataset.panel=name;panel.hidden=false;
  for(const node of [query('.ee-header'),query('.ee-vitals'),query('.ee-target'),controls])node.inert=true;panel.setAttribute('aria-label',name==='loading'?'载入路线':'旅程面板');
  panelInner.innerHTML=html;controls.hidden=true;
  if(name==='map')closeOverview=mountOverviewTarget(panelInner,()=>field.getNavigation());
  if(name==='story')closeFilm=enableFilm(panelInner,()=>audio.diagnostics().muted);
  const focus=panelInner.querySelector('h2');focus?.setAttribute('tabindex','-1');focus?.focus({preventScroll:true});
 }
 function hidePanel(){stopFilm();panelName=null;delete root.dataset.overlay;panel.hidden=true;controls.hidden=false;for(const node of [query('.ee-header'),query('.ee-vitals'),query('.ee-target'),controls])node.inert=false;}
 function dispatch(type,extra={},feedback={}){
  if(!state)return false;
  const result=commandExpedition(state,{type,...extra});
  if(!result.ok){toast(result.reason||'现在无法执行这个操作',feedback);return false;}
  neutral();return true;
 }
 function pause(reason){
  if(!state||panelName==='error'||state.phase==='ready'||state.phase==='finished')return;
  if(state.phase!=='paused')dispatch('pause');
  cancelAnimationFrame(raf);raf=0;lastFrame=null;accumulator=0;field?.pause();audio.pause();persist();
  render();openPause(reason);
 }
 function resume(type='resume'){
  if(!dispatch(type))return;
  camera.cameraMode='follow';lastFrame=null;accumulator=0;
  if(state.phase==='ready'){openIntro();return;}
  hidePanel();field.resume();
  audio.unlock().catch(()=>{});render();schedule();persist();
 }
 function openPause(reason='时间与身体消耗已冻结'){
  if(state.phase==='finished'){showResult();return;}
  camera.cameraMode='follow';field?.update(camera);
  const v=view(),can=type=>v.resumeCommands.includes(type);
  const warning=v.warning?`<p class="ee-pause-risk">${escape(v.warning)}</p>`:'';
  const tool=(name,type,symbol)=>`<button type="button" class="ee-tool" data-ee="${type}">${icon(symbol)}<span>${name}</span></button>`;
  const blocked=v.warningKind==='rope-blocked'||v.warningKind==='severe';
  const resumeLabel=v.bodyState.pendingTask?(v.bodyState.pendingTask.kind==='bottle'?'继续换瓶':'继续取物资'):v.challenge?.recovering?'继续收绳':state.resumePhase==='resting'?(v.supplyRemainingSeconds>0?'继续补给':'继续休整'):state.resumePhase==='summit'?'继续峰顶停留':state.direction==='returning'?'继续返程':'继续行走';
  setPanel('pause',heading(v.warningKind==='severe'?'停止行动':'已暂停')+`<div class="ee-panel-body"><p class="ee-meta">${escape(reason)}</p>${warning}`+
   (v.warning&&can('retreat')?action('开始下撤','confirm-retreat',{danger:true}):'')+'</div><div class="ee-pause-fixed">'+
   (blocked?action('请求接应','confirm-assist',{primary:true}):action(resumeLabel,'resume',{primary:true}))+
   (can('retryRecovery')?action('重新收绳','retry-recovery'):'')+
   (blocked?'':testLink('看登顶镜头','test-summit'))+
   `<div class="ee-pause-tools">${tool('身体','body','body')}${tool('路线','route','route')}${tool('更多','options','settings')}</div>`+
   '</div>');
 }
 function openOptions(){
  const v=view(),can=type=>v.resumeCommands.includes(type);
  setPanel('options',`<button class="ee-panel-back" data-ee="pause">← 返回暂停</button>`+heading('旅程选项')+
   `<div class="ee-panel-body">${soundSwitch(!audio.diagnostics().muted,'data-ee="sound"')}`+
   `${can('disengage')?action('收绳回到本侧落点','disengage'):''}`+
   `${can('retreat')?action('开始下撤','confirm-retreat',{danger:true}):''}`+
   `${action(testSession?'结束测试并回到世界':'保存并回到世界','save-exit')}${action('请求接应','confirm-assist',{danger:true})}</div>`);
 }

 function altitudeReading(v){
  const height=v.environment?.altitudeM, peak=field.camps.at(-1)?.sourcePOI?.taggedElevationM;
  if(v.summit&&Number.isFinite(height)&&Number.isFinite(peak)&&Math.abs(height-peak)<1e-6)return summitElevation(peak);
  return fieldReading(height,'m');
 }
 function readBody(){
  const v=view(),r=v.resources,b=v.bodyState,env=v.environment;
  const fatigue=(label,value)=>`<div><label>${label} ${Math.round(value)}</label><meter min="0" max="100" low="40" high="80" optimum="0" value="${value}" aria-label="${label}${Math.round(value)}"></meter></div>`;
  setPanel('body',`<button class="ee-panel-back" data-ee="pause">← 返回暂停</button>`+heading(b.body.name)+`<div class="ee-panel-body">
   <div class="ee-local-fatigue">${fatigue('腿部疲劳',b.legFatigue)}${fatigue('手臂疲劳',b.armFatigue)}</div>
   <dl class="ee-facts"><div><dt>体力</dt><dd>${r.stamina.toFixed(0)} / ${(100-r.fatigue*.25).toFixed(0)}</dd></div><div><dt>冷 / 热负担</dt><dd>${r.coldLoad.toFixed(0)} / ${b.heatLoad.toFixed(0)}</dd></div><div><dt>当前瓶 / 随身余气</dt><dd>${Math.ceil(v.gas.currentL)} / ${Math.ceil(v.gas.totalL)} L</dd></div><div><dt>流量 / 返程预算</dt><dd>${v.gas.flowLpm} L/min · ${Math.ceil(v.gas.returnRequiredL)} L</dd></div></dl>
   <details><summary>当地环境与能力</summary><dl class="ee-facts"><div><dt>海拔 / 气压</dt><dd>${altitudeReading(v)} · ${fieldReading(env.airPressureKPa,'kPa',1)}</dd></div><div><dt>气温 / 风速</dt><dd>${fieldReading(env.temp,'°C')} · ${fieldReading(Math.abs(env.wind),'m/s',1)}</dd></div><div><dt>模拟日照</dt><dd>${fieldReading(env.solarWm2,'W/m²')}</dd></div><div><dt>体重 / 行装</dt><dd>${b.body.massKg} / ${state.snapshot.gear.weightKg.toFixed(1)} kg</dd></div><div><dt>当前抬腿幅度</dt><dd>${fieldReading(v.taskCapacity.stepRiseM,'m',2)}</dd></div></dl><p class="ee-meta">虚拟身体与天气参数用于比较玩法，不是健康预测。气量是统一温压下的等效气体体积，不是血氧。整条路线仍为1:50缩编。</p></details></div>`);
 }
 function readRoute(){
  const v=view(),returning=v.direction==='returning';
  const completed=v.passedChallenges.filter(fact=>fact.endsWith('/'+v.direction)).length;
  const camps=field.camps.map(c=>`<li class="${v.visitedCamps.includes(c.id)?'is-visited':''}"><span>${escape(c.name)}</span><small>${v.visitedCamps.includes(c.id)?'已到达':'尚未到达'}</small></li>`).join('');
  setPanel('route',`<button class="ee-panel-back" data-ee="pause">← 返回暂停</button>`+heading(returning?'沿南坡，回营地':'沿南坡，走出去')+
   `<div class="ee-panel-body"><p>当前${returning?'正在返回大本营':'正在上行'} · 已行走 ${v.distanceM.toFixed(0)} 缩编米</p>`+
   `<p class="ee-meta">${returning?'返程':'上行'}地形 ${completed}/${field.challenges.length} · 安全绳保护 ${v.protections} 次</p>`+
   `<ol class="ee-path-list">${camps}</ol><p class="ee-meta">上行依次经过冰隙、冰壁和山脊；下撤时沿原路返回。</p>`+
   stories.journal()+stories.archive()+action(camera.routeVisible?'隐藏路线辅助':'显示路线辅助','toggle-route')+action('俯瞰整条路线','map')+'</div>');
 }
 function testLink(label,type){return `<button type="button" class="ee-test-shortcut" data-ee="${type}"><small>测试</small> ${label} ↗</button>`;}
 function openIntro(){
  const chosen=state.interaction.body.id;
  setPanel('intro',heading('这一次，亲自上山')+`<div class="ee-panel-body"><p>左杆走路，拖动画面环视。遇到冰隙和冰壁，沿现场绳具通过。</p><div class="ee-physical-profiles" role="group" aria-label="测试身体档案">${Object.values(BODY_PRESETS).map(b=>`<button data-ee-profile="${b.id}" aria-pressed="${b.id===chosen}">${b.name}<small>${b.massKg} kg</small></button>`).join('')}</div><p class="ee-meta">V3 机制试玩 · 现有1:50缩编路线</p><details><summary>这次试玩验证什么</summary><p>腿部与手臂分别疲劳；冰壁可以持续推杆攀爬，也可以停稳拖脚柄选择冰沿。日照、风和通风共同影响冷热。C4戴罩开始供气，有限库存与本趟脚印会保留。</p><p>使用原三维与碰撞管线。全线真实尺度、全周照片重建仍未完成；本版不代表真实攀登能力预测。</p></details></div>`+action('从大本营出发','start',{primary:true})+action('回到路线','exit-route')+testLink('看登顶镜头','test-summit'));
 }
 function openCamp(){
  if(state.phase!=='paused')pause();
  const v=view(),name=v.nearbyCamp?.name||'沿途落脚处';
  if(v.nearbyCamp?.kind!=='camp'){openPause();return;}
  setPanel('camp',`<button class="ee-panel-back" data-ee="pause">← 返回暂停</button>`+heading(name)+`<div class="ee-panel-body"><div class="ee-stock-grid">${(v.resumeCommands.includes('supply')?v.campStock:[]).map(item=>`<button data-ee-stock="${escape(item.id)}"><span aria-hidden="true">${item.kind==='gas'?'▥':'♨'}</span>${escape(item.name)}<small>${item.kind==='gas'?item.capacityL+' L':'恢复部分体力'} · +${item.weightKg} kg</small></button>`).join('')}</div><p class="ee-meta">${v.resumeCommands.includes('supply')?'取用需10秒，物资本趟只可领取一次。':'行装已随身带好。'}</p></div>`+(v.resumeCommands.includes('rest')?action('营地休整','rest',{primary:true}):'')+(v.resumeCommands.includes('stopOxygen')?action('摘罩 · 停止供气','stopOxygen'):'')+(v.resumeCommands.includes('swapBottle')?action('换备用气瓶','swapBottle'):'')+action('回到现场','resume'));
 }
 function restMenu(){
  if(state.phase!=='paused')pause();
  setPanel('rest-menu',heading('休整多久？')+`<div class="ee-panel-body"><p class="ee-meta">跳过等待，逐段演算身体与天气；风险恶化会提前停止。</p><div class="ee-rest-times">${[1,5,15].map(n=>`<button data-ee-rest-seconds="${n*60}">${n} 分钟</button>`).join('')}</div></div>`+action('返回现场','resume',{primary:true}));
 }
 function confirm(kind){
  if(state.phase!=='paused')pause();
  const retreat=kind==='retreat';
  setPanel('confirm',heading(retreat?'现在开始下撤？':'请求队伍接应？')+`<div class="ee-panel-body"><p>${retreat?'保留当前身体和装备余量，亲自沿路线回到大本营。':'记录当前位置与实际原因，以需要接应结束本局；不会写成已自行返回。'}</p></div>`+action(retreat?'开始下撤':'确认请求接应',retreat?'retreat':'assist',{primary:true})+action('返回暂停','pause'));
 }
 function showPeak(v){
  const title=testSession?'峰顶预览':'抵达珠峰';
  const moment=summitShot?.time?escape(summitShot.time)+' · '+escape(summitShot.light):'当前 '+escape(v.clock.time);
  setPanel('summit',`<div class="ee-summit-inscription"><p class="ee-summit-place">珠峰南坡 <span>／</span> ${summitElevation(field.camps.at(-1)?.sourcePOI?.taggedElevationM)}</p><h2>${title}</h2><p class="ee-summit-time">${moment}</p></div><div class="ee-summit-lower"><p class="ee-peak-budget" data-ee-read="summit-budget"></p><div class="ee-peak-actions">`+action('返回南坳','return',{primary:true})+`<button class="ee-icon" type="button" data-ee="pause" aria-label="暂停峰顶停留">${icon('pause')}</button></div></div>`);
 }
 function commitResult(){
  if(testSession){terminalSaved=true;return true;}
  if(terminalSaved)return true;
  // Save a replayable terminal envelope and its ID before the history write.
  if(!recorded){
   if(!persist()){recordError='本局结果暂未存入浏览器，请保留此页后重试。';return false;}
   try{recorded=onRecord(view(),serializeEverestExpedition(state),{journeyId})===true;}catch{recorded=false;}
   if(!recorded){recordError='本局已保留，旅程记录未写入。请重试保存。';return false;}
  }
  terminalSaved=persist();
  recordError=terminalSaved?'':'旅程记录已写入，保存标记未更新。请重试保存。';
  return terminalSaved;
 }
 function showResult(){
  const v=view(),complete=v.outcome==='complete',returned=v.outcome==='retreated'&&state.leftBase;
  const challengeCount=direction=>field.challenges.filter(c=>v.passedChallenges.includes(c.id+'/'+direction)).length;
  setPanel('result',heading(testSession?'测试 · 旅程结算':complete?'珠峰往返，完成':returned?'你已回到大本营':'这一程，停在这里')+`<div class="ee-panel-body"><p>${escape(testSession&&complete?'返营结算演示；跳过的路段不计入经历。':v.reason||'本次旅程已结束。')}</p><p class="ee-meta">标准上行地形 ${v.achievement.count}/${v.achievement.total}${v.achievement.qualificationComplete?' · 标准路线资格已完成':v.achievement.missing.length?' · 尚缺'+escape(v.achievement.missing.map(site=>site.label).join('、')):' · 尚需登顶并独立返营'}。</p>${stories.journal()}<details><summary>展开旅程记录</summary><dl class="ee-facts"><div><dt>活动时间</dt><dd>${clock(v.activeSeconds)}</dd></div><div><dt>实际经过</dt><dd>${v.distanceM.toFixed(0)} 缩编米</dd></div><div><dt>上行挑战</dt><dd>${challengeCount('outbound')} / ${field.challenges.length}</dd></div><div><dt>返程挑战</dt><dd>${challengeCount('returning')} / ${field.challenges.length}</dd></div><div><dt>顶峰里程碑</dt><dd>${v.summit?'已抵达':'未抵达'}</dd></div></dl></details><p class="ee-meta">${testSession?'测试跳转，本段未写入旅程记录。':terminalSaved?'这段经历已保存。':escape(recordError)}</p></div>`+(terminalSaved?action('回到世界','exit-world',{primary:true}):action('重试保存','retry-record',{primary:true}))+action('留在这里看看','stay'));
 }

 function render(){
  if(!state||disposed)return;const v=view(),r=v.resources;
  // Public read-only QA facts; commands never read this presentation attribute.
  root.dataset.expedition=JSON.stringify({rulesVersion:state.rulesVersion,phase:v.phase,direction:v.direction,challenge:v.challenge?{id:v.challenge.id,centering:v.challenge.centering,recovering:v.challenge.recovering,settling:v.challenge.settling,safePosition:v.challenge.safePosition}:null,protections:v.protections,passedChallenges:v.passedChallenges,activeSeconds:v.activeSeconds,resources:v.resources});
  stories.recordCrossings(v,previousView);
  const story=stories.update(v,field.sections),cue=query('.ee-story-cue');
  if (story?.id==='khumbu-icefall-doctors') warmFilmPoster();
  if(cue){
   const foot=v.pose.position;
   const atCrossing=field.challenges.some(site=>{
     const frame=site.localFrame,dx=foot[0]-frame.origin[0],dz=foot[2]-frame.origin[2];
     const along=dx*frame.forward[0]+dz*frame.forward[2],side=dx*frame.right[0]+dz*frame.right[2];
     return Math.abs(side)<14 && along>=-12 && along<=site.lengthM+7;
   });
   cue.hidden=!story||!!panelName||atCrossing||!!v.nearbyCamp||!!v.warningKind;
   if(story&&cue.dataset.eeStory!==story.id){cue.dataset.eeStory=story.id;cue.textContent=story.year+' · 路上纪事 ↗';cue.setAttribute('aria-label',story.title+'，阅读路上纪事');}
  }
  const locationLabel=v.nearbyChallenge?.name||v.nearbyCamp?.name||sectionNames[v.sectionId]||'珠峰南坡';
  const shortLocation=v.nearbyChallenge?({bridge:'昆布梯桥',wall:'洛子壁',ridge:'顶峰山脊'}[v.nearbyChallenge.kind]):locationLabel;
  text('location',v.direction==='returning'?shortLocation+' · 返程':locationLabel);
  text('clock',`${v.clock.time||'—'} · ${v.clock.lightLabel||''}`);
  text('altitude',altitudeReading(v));
  text('temperature',fieldReading(v.environment?.airTemperatureC??v.environment?.temp,'°C'));
  syncInstruments(query('.ee-vitals'),v);
  const next=v.direction==='returning'?[...field.camps].reverse().find(c=>c.gameStationM<v.gameStationM-.8):field.camps.find(c=>c.gameStationM>v.gameStationM+.8);
  const navigation=field?.getNavigation?.(),target=navigation?.target,nav=query('.ee-target');
  const navigable=target?.walkable===true&&navigation.path?.status==='supported';
  const fallback=v.direction==='returning'?`返回 · ${next?.name||'大本营'}`:`前往 · ${next?.name||'顶峰区域'}`;
  const returnGoal=v.direction==='returning'?'返回 '+(next?.name?.replace('C4 · ','')||'大本营'):null;
  const label=returnGoal|| (navigation?.path?.status==='unavailable'?'查看路线 · 先判断地形':target?.label||fallback);
  text('target',label);nav.hidden=v.phase==='ready'||v.phase==='finished'||!!v.challenge||v.availableCommands.includes('engage');
  const arrow=query('.ee-nav-arrow');arrow.hidden=!navigable;arrow.style.transform=`rotate(${Number(target?.relativeBearingRadians||0)}rad)`;
  query('[data-ee-nav-distance]').textContent=navigable&&Number.isFinite(target.distanceM)?`${Math.ceil(target.distanceM)} m`:'';
  nav.setAttribute('aria-label',`查看路线图，${label}${navigable?`，下个引导点${Math.ceil(target.distanceM)}缩编米`:''}`);
  if(camera.routeVisible===false||v.phase!=='active'||panelName||root.dataset.passageNotice==='true')nav.hidden=true;
  syncTrailMini(nav,navigation?{...navigation,direction:v.direction,target:navigation.target?{...navigation.target,label:returnGoal||navigation.target.label}:null}:null,!nav.hidden);
  const warning=query('.ee-warning');warning.hidden=!v.warning||v.warningKind==='rope-recovery'||v.warningKind==='rope-blocked'||!panel.hidden;warning.textContent=v.warning||'';
  query('.ee-vitals').hidden=v.phase==='ready';
  query('.ee-header').hidden=v.phase==='ready';
  const menu=query('.ee-header .ee-icon');menu.dataset.ee=v.phase==='finished'?'result':'pause';menu.setAttribute('aria-label',v.phase==='finished'?'查看旅程结果与退出':'暂停与旅程设置');menu.innerHTML=icon(v.phase==='finished'?'menu':'pause');
  if(v.phase==='summit'&&panelName!=='summit'){
   if(peakRevealAt===null){
    peakRevealAt=v.activeSeconds;
    summitShot=beginSummitShot(camera,field.getState().cameraHeading,v.activeSeconds,v.clock);
    if(reducedMotion()){
     Object.assign(camera,summitFrame(summitShot,SUMMIT_SHOT_SECONDS));
     field.update(camera);
    }
   }
   showPeak(v);
  }
  const oxygenBudget=`当前瓶 ${Math.ceil(v.gas.currentL)} L · 总余气 ${Math.ceil(v.gas.totalL)} L · 返南坳预算 ${Math.ceil(v.gas.returnRequiredL)} L`; 
  text('summit-budget',v.warningKind==='oxygen'?`${oxygenBudget}，请尽快下行`:v.warning||oxygenBudget);
  if(v.phase==='summit')root.dataset.summitRisk=v.warningKind||'';
  let html='';
  const can=command=>v.availableCommands.includes(command),wall=v.challenge?.kind==='wall'&&!v.challenge.recovering;
  query('.ee-stick-wrap').hidden=v.challenge?.recovering===true||v.challenge?.centering===true||v.bodyState.pendingTask!==null||footSelectionActive();
  if(v.phase==='active'){
   if(v.challenge?.recovering)html='<small>收绳中 · 等双脚落稳</small>'+(v.challenge.recoveryBlocked?action('请求接应','confirm-assist')+action('重新收绳','retry-recovery'):'');
   else if(v.bodyState.pendingTask)html='<small>'+ (v.bodyState.pendingTask.kind==='bottle'?'正在换气瓶':'正在取用物资')+' · '+Math.ceil(v.bodyState.pendingTask.remainingSeconds)+'秒</small>'+action('取消','cancelTask');
   else if(v.gas.enabled&&v.gas.currentL<=0&&v.gas.totalL>0)html=can('swapBottle')?action('换上备用瓶','swapBottle'):'<small>先站稳，再换备用瓶</small>';
   else if(v.challenge?.centering)html='<small>正在扣绳 · 等双脚落稳</small>';
   else if(v.postureChanging)html='<small>正在换姿 · 等重心放低后再走</small>';
   else if(wall&&v.challenge.wallTransfer)html='<small>沿固定绳走向'+(v.challenge.wallTransfer==='approach'?'冰壁':'雪台')+'</small>';
   else if(wall){
    const busy=v.challenge.grip||v.challenge.targetIndex!==null;
    const instruction=busy?'<small>'+(v.challenge.grip?'正在抓稳 · 站稳后可继续':'正在移向冰沿')+'</small>':footMode?'':'<small>上推沿绳攀爬 · 停稳可选脚点</small>';
    html=instruction+(busy?'':action(footMode?'收起脚点':'选择落脚点','footholds'))+action('退回雪台','disengage');
   }else if(can('engage'))html=(v.lastSetback&&v.lastSetback.kind===v.nearbyChallenge?.kind?'<small>'+escape(setbackAdvice(v))+'</small>':'')+action(v.nearbyChallenge?.kind==='wall'?'挂上固定绳':'扣绳通过','engage');
   else if(v.challenge){
    html='<button type="button" class="ee-command" data-ee="toggle-posture" aria-pressed="'+(v.posture==='low')+'" aria-label="低姿稳定">'+(v.posture==='low'?'低姿中 · 速度较慢':'直立中 · 切换低姿')+'</button>';
    if(v.challenge.kind==='bridge')html+='<button type="button" class="ee-command" data-ee-brace aria-label="松开摇杆后按住扶绳，松手后继续" aria-pressed="false">停步扶绳</button>';
    html+='<small data-ee-balance-cue>上推前进 · 小幅纠偏</small>';
   }else if(can('startOxygen'))html=action('戴罩 · 开始冲顶','startOxygen')+action('营地休整','camp');
   else if(v.nearbyCamp?.kind==='camp'&&can('rest'))html=action('营地休整','camp');
   else if(v.observing)html=action('继续行走','end-observe');
   else if(can('rest'))html=action('原地歇一会','rest');
   if(can('vent')&&!wall&&!v.challenge&&!v.bodyState.pendingTask)html+='<button type="button" class="ee-command" data-ee="vent" aria-pressed="'+v.bodyState.ventOpen+'">'+(v.bodyState.ventOpen?'通风中 · 关闭':'打开外套通风')+'</button>';
  }else if(v.phase==='resting')html='<small>站定休息 · 天气与供气继续</small>'+action('起身继续','stop-rest')+(v.nearbyCamp?.kind==='camp'?action('选择休整时长','rest-menu'):'');
  if(contextMarkup!==html){context.innerHTML=html;contextMarkup=html;}
  if(v.challenge&&!wall&&!v.challenge.recovering){
   const cue=context.querySelector('[data-ee-balance-cue]');
   if(cue)cue.textContent=v.bridgeBalance?.exhausted?'手臂支撑用尽 · 推杆离开暴露处':v.bridgeBalance?.bracing?'扶绳支撑中 · 余量用尽前松手继续':v.bridgeSignal?.phase==='lull'?'旗垂下 · 可以穿过':v.bridgeSignal?.phase==='building'?'风正增强 · 松杆后可扶绳':'推杆走、横向纠偏 · 扶绳须停步';
   const brace=context.querySelector('[data-ee-brace]');if(brace){brace.setAttribute('aria-pressed',String(braceHeld));brace.style.setProperty('--support-reserve',String((v.bridgeBalance?.reserveRatio??1)*100)+'%');}
  }
  syncFootholds(v);
  if(v.phase==='paused'&&v.warningKind==='severe'&&panelName!=='pause'&&panelName!=='confirm'){neutral();field.pause();audio.pause();persist();openPause();}
  if(v.phase==='finished'&&previousView?.phase!=='finished'){
   neutral();field.pause();audio.pause();commitResult();showResult();
  }
  previousView=v;
 }
 function updateAudio(v,motion){
  const previous=audioRun._view;
  if(v.bridgeBalance?.bracing&&!previous?.bridgeBalance?.bracing)audioRun.events.push({type:'bridgeGrip',time:v.activeSeconds});
  if(previous?.bridgeBalance?.bracing&&!v.bridgeBalance?.bracing&&!v.challenge?.recovering)audioRun.events.push({type:'bridgeRelease',time:v.activeSeconds});
  if(v.bridgeSignal?.phase==='building'&&previous?.bridgeSignal?.phase!=='building')audioRun.events.push({type:'bridgeWindRising',time:v.activeSeconds});
  if(previous&&v.protections>previous.protections)audioRun.events.push({type:'protection',time:v.activeSeconds});
  if(v.challenge?.kind==='wall'&&v.challenge.grip&&!previous?.challenge?.grip)
   audioRun.events.push({type:'footholdContact',time:v.activeSeconds});
  if(previous?.challenge?.kind==='wall'&&previous.challenge.grip&&!v.challenge?.grip&&!v.challenge?.recovering&&v.phase==='active')
   audioRun.events.push({type:'footholdSaved',time:v.activeSeconds});
  if(v.challenge?.kind==='bridge'&&!v.challenge.centering&&!v.challenge.recovering&&motion.grounded){contactDistance+=motion.movedM||0;if(contactDistance>=.4){contactDistance%=.4;audioRun.events.push({type:'bridgeFootPlant',time:v.activeSeconds,step:contactNumber++,footSide:contactNumber%2?'left':'right'});}}else contactDistance=0;
  if(previous&&v.phase==='resting'&&previous.phase!=='resting')audioRun.events.push({type:'restStarted',time:v.activeSeconds});
  if(previous?.phase==='resting'&&v.phase==='active')audioRun.events.push({type:'restEnded',time:v.activeSeconds});
  audioRun.pending=v.phase==='resting'?{kind:v.nearbyCamp?'camp':'rest'}:null;
  Object.assign(audioRun,{time:v.activeSeconds,p:v.distanceM,stage:v.challenge?.kind||({ 'bc-c1':'approach','c1-c2':'basin','c2-c3':'basin','c3-c4':'snow','c4-summit':'ridge'}[v.sectionId]),r:v.resources,body:state.snapshot.body,gear:state.snapshot.gear,finished:v.phase==='finished',summit:v.summit});
  const leavingPeak=v.phase==='active'&&v.direction==='returning'&&previous?.phase==='summit';
  const beat=v.phase==='summit'?summitBeatAt(Math.max(0,v.activeSeconds-(peakRevealAt??v.activeSeconds))):leavingPeak?'return':null;
  audio.update({run:audioRun,environment:v.environment,active:running(),summitBeat:beat});audioRun._view=v;
 }
 function setbackAdvice(v){
  const f=v.lastSetback;if(!f)return '脚步离开支持面，先稳住再走';
  const heading=field.getState().cameraHeading,right=[-Math.cos(heading),0,Math.sin(heading)],side=f.sideWorld[0]*right[0]+f.sideWorld[2]*right[2];
  return f.cause==='lost-support'?(f.kind==='ridge'?'脚步离开脊线；扣绳后沿脊线前进':'脚步离开梯面；扣绳后沿踏棍前进'):side>0?'脚步偏右；下次向左小幅纠偏':'脚步偏左；下次向右小幅纠偏';
 }
 function footSelectionActive(){
  const c=state?.challenge;
  return footMode&&state?.phase==='active'&&c?.kind==='wall'&&!c.recovering&&!c.centering&&!c.grip&&c.targetIndex===null;
 }
 function activeInput(){
  const x=stick.x+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  const y=stick.y+(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
  const choosing=!!footDrag||footSelectionActive();
  return {x:choosing?0:clamp(x,-1,1),y:choosing?0:clamp(y,-1,1),brace:braceHeld};
 }
 function advance(dt){
  const protectionsBefore=state.protections,passedBefore=state.passedChallenges.length;
  const previousChallenge=state.challenge?{kind:state.challenge.kind,recovering:state.challenge.recovering,centering:state.challenge.centering}:null;
  if(state.challenge?.kind==='wall')setExpeditionFootholds(state,field.getWallFootholds(state.challenge.id,{position:state.pose.position,direction:state.direction}));
  const input=activeInput(),intent=getExpeditionIntent(state,input);let motion;
  if(['climb','recover','center'].includes(intent.movementMode)&&intent.targetPosition){
   const mode=intent.movementMode==='recover'?'climb':intent.physicalMode||'climb';
   const from=field.getState().position,delta=from.map((v,i)=>intent.targetPosition[i]-v);
   const length=mode==='walk'?Math.hypot(delta[0],delta[2]):Math.hypot(...delta),factor=length?Math.min(1,intent.speedMps*dt/length):0;
   motion=field.moveWorld({dx:delta[0]*factor,dy:mode==='climb'?delta[1]*factor:0,dz:delta[2]*factor,movementMode:mode},dt);
  }else motion=field.step({...getExpeditionSteering(state,{...input,cameraHeading:field.getState().cameraHeading}),speedMps:intent.movementMode==='walk'?intent.speedMps:0,externalVelocity:intent.externalVelocity},dt);
  stepEverestExpedition(state,motion,dt,input);
  const v=view();
  if(tideQA&&v.bridgeSignal&&v.activeSeconds-tideLoggedAt>=.25){
   tideLoggedAt=v.activeSeconds;tideTimeline.push({t:v.activeSeconds,phase:v.bridgeSignal.phase,wind:v.bridgeSignal.windMps,posture:v.posture,input,position:v.pose.position,brace:v.bridgeBalance,stamina:v.resources.stamina,fatigue:v.resources.fatigue,protections:v.protections,passed:v.passedChallenges});
   if(tideTimeline.length>240)tideTimeline.shift();root.dataset.tideTimeline=JSON.stringify(tideTimeline);root.dataset.tideAudio=JSON.stringify(audio.diagnostics());
  }
  if(previousChallenge?.centering&&!v.challenge?.centering){
   neutral();
  }
  if(v.protections>protectionsBefore){
   neutral();toast(setbackAdvice(v)+' · 安全绳拉回，体力−6',{scope:'scene',kind:previousChallenge?.kind==='bridge'?'bridge-recovery':null});
  }else if(previousChallenge?.recovering&&!v.challenge?.recovering){
   neutral();toast(v.direction==='returning'?'已落稳 · 沿路线下撤':setbackAdvice(v)+' · 重新扣绳再试',{scope:'scene',kind:previousChallenge?.kind==='bridge'?'bridge-recovery':null});
  }else if(v.passedChallenges.length>passedBefore){
   neutral();
   const count=v.passedChallenges.filter(fact=>fact.endsWith('/'+v.direction)).length;
   toast(`${challengeNames[previousChallenge?.kind]||'本段'}已通过 · ${v.direction==='returning'?'返程':'上行'} ${count}/${field.challenges.length}`,{scope:'scene',hideNavigation:true});
  }
  if(v.phase==='summit'&&summitShot&&!summitShot.manual){
   const t=reducedMotion()?SUMMIT_SHOT_SECONDS:v.activeSeconds-summitShot.arrivedAt;
   Object.assign(camera,summitFrame(summitShot,t));
  }
  field.update({...camera,routeHints:camera.routeVisible,navigationContext:{direction:v.direction,passedChallenges:v.navigationPassages,challengeId:v.challenge?.id||null,finished:v.phase==='finished'},activeSeconds:v.activeSeconds,environment:v.environment,weatherFlow:v.weatherFlow,bridgeSignal:v.bridgeSignal,bridgeBalance:v.bridgeBalance,safetyLine:v.safetyLine,packKg:state.snapshot.gear.weightKg,posture:v.posture,settled:v.phase==='finished',movementMode:intent.climbPose?'climb':intent.movementMode,ventOpen:v.bodyState.ventOpen,oxygenMask:v.gas.enabled,sessionTracks:v.bodyState.footprints,wallFootholdOptions:footMode?v.challenge?.footholdOptions||[]:[],wallFootholdSelectedId:v.challenge?.activeFoot?.id,climbPose:intent.climbPose?{challengeId:v.challenge?.id,phaseRadians:(v.challenge?.progress||0)*Math.PI*12,contacts:v.challenge?.plantedContacts||v.challenge?.activeFoot?.contacts,upperLanding:v.challenge?.activeFoot?.requiresUpperLandingPose===true}:null});
  updateAudio(v,motion);
  if(v.activeSeconds-lastSaveAttemptAt>=5)persist();
 }
 function schedule(){if(!disposed&&!raf&&running()&&!document.hidden)raf=requestAnimationFrame(frame);}
 function frame(now){
  raf=0;if(disposed||!running())return;
  const elapsed=lastFrame===null?0:(now-lastFrame)/1000;lastFrame=now;
  if(elapsed>1){
   // A foreground stall is not a user pause. Drop unseen time; never spend oxygen
   // or replay held movement for that interval. A real background transition pauses separately.
   if(![1].includes(state.snapshot.routeEnvironmentVersion)){pause('画面曾中断，现场已冻结；确认后继续。');return;}
   accumulator=0;schedule();return;
  }
  accumulator+=Math.min(.1,Math.max(0,elapsed));
  // Refresh the HUD after a simulation tick. Input handlers render menu
  // and camera transitions directly.
  if(accumulator<.05){schedule();return;}
  while(accumulator>=.05&&running()){accumulator-=.05;advance(.05);}
  render();schedule();
 }
 function exit(target='detail'){
  if(exiting)return;
  if(state?.phase==='finished'){if(!commitResult()){showResult();return;}}
  else if(!persist())return;
  exiting=true;onExit({target});
 }
 async function jumpTest(requested){
  if(jumping||!state||!field||['loading','error'].includes(panelName))return;
  jumping=true;audio.unlock().catch(()=>{});
  try{
   const {nextTestStop,positionTestStop,TEST_STOP_NAMES,TEST_STOPS}=await import('./alpine-expedition-test-stops.mjs?build=khumbu-field-30');
   if(disposed||exiting)return;
   const key=requested||(lastJumpStop?TEST_STOPS[(TEST_STOPS.indexOf(lastJumpStop)+1)%TEST_STOPS.length]:nextTestStop(view(),field.manifest));
   if(!testSession&&!persist())return;
   cancelAnimationFrame(raf);raf=0;neutral();accumulator=0;lastFrame=null;audio.pause();field.pause();
   testSession=true;root.dataset.testJourney='true';
   state=positionTestStop(key,field,state,options);lastJumpStop=key;
   previousView=null;stories=createStorybook();activeStorySight=null;recorded=false;terminalSaved=false;recordError='';
   peakRevealAt=null;summitShot=null;camera.summitFraming=null;lastSaveAttemptAt=state.activeSeconds;contactDistance=0;audioRun.events.length=0;audioRun._view=null;
   camera={...camera,...field.recommendedCamera,cameraMode:'follow'};const basis=journeyCameraBasis(field.manifest);const crossing=field.manifest.challenges.find(c=>c.kind===key);if(crossing)Object.assign(camera,arrivalCamera(crossing,state.pose.position,basis));if(key==='summit'){const route=field.manifest.route,from=journeyRouteAt(route,route.lengthM-1.34).position,to=journeyRouteAt(route,route.lengthM-.6).position;camera.lookYaw=Math.atan2(to[0]-from[0],to[2]-from[2])-basis.forwardHeading;camera.lookPitch=.12;}field.update({...camera,activeSeconds:state.activeSeconds,environment:view().environment,weatherFlow:view().weatherFlow,navigationContext:{direction:state.direction,passedChallenges:view().navigationPassages,challengeId:null,finished:state.phase==='finished'}});
   toast('');hidePanel();field.resume();render();schedule();audio.unlock().catch(()=>{});
   if(state.phase==='active'&&!crossing)toast('测试 · '+TEST_STOP_NAMES[key],{scope:'scene'});
  }catch(error){toast('测试跳转未完成：'+(error.message||'请重试'));if(state?.phase==='active'){pause();}}
  finally{jumping=false;}
 }
 function handleAction(control){
  const modelActions={'swap-bottle':'swapBottle','start-oxygen':'startOxygen','stop-oxygen':'stopOxygen','cancel-task':'cancelTask','retry-recovery':'retryRecovery','end-observe':'endObserve','stop-rest':'stopRest'};
  const type=modelActions[control]??control;
  if(type==='test-next'||type==='test-summit'){jumpTest(type==='test-summit'?'summit':null);return;}
  if(type==='basecamp-walk'){
   if(!['loading','error'].includes(panelName)||openingCampWalk)return;
   openingCampWalk=true;leavingThree=true;clearTimeout(slowLoadTimer);
   field?.destroy();
   setPanel('loading',heading('正在打开轻量路线图')+action('返回路线','exit-route'));
   import('./basecamp-walk.mjs?build=v21.2-20261105-route-stories').then(({mountBasecampWalk})=>{
    if(disposed)return;
    controller.destroy();
    campWalk=mountBasecampWalk(host,{onExit:()=>onExit({target:'detail'})});
   }).catch(()=>{if(!disposed)setPanel('error',heading('轻量路线未载入')+action('再试一次','basecamp-walk',{primary:true})+action('返回路线','exit-route'));})
   .finally(()=>{openingCampWalk=false;});
   return;
  }
  if(type==='exit'||type==='exit-route'){exit('detail');return;}
  if(type==='exit-world'){exit('world');return;}
  if(type==='start'){resume('start');return;}
  if(type==='resume'){resume();return;}
  if(type==='pause'){pause();return;}
  if(type==='result'){showResult();return;}
  if(type==='body'){pause();readBody();return;}
  if(type==='camp'){openCamp();return;}
  if(type==='rest-menu'){restMenu();return;}
  if(type==='footholds'){neutral();footMode=!footMode;render();return;}
  if(type==='toggle-posture'){dispatch('posture',{posture:state.posture==='low'?'upright':'low'});render();return;}
  if(['vent','startOxygen','stopOxygen','swapBottle','cancelTask'].includes(type)){
   const accepted=dispatch(state.phase==='paused'?'resumeWith':type,state.phase==='paused'?{action:type}:{});if(accepted){hidePanel();field.resume();lastFrame=null;render();schedule();persist();}return;
  }
  if(type==='route'){readRoute();return;}
  if(type==='options'){openOptions();return;}
  if(type==='sound'){audio.toggleMuted();syncSoundSwitches(root,!audio.diagnostics().muted);return;}
  if(type==='confirm-retreat'||type==='confirm-assist'){confirm(type==='confirm-retreat'?'retreat':'assist');return;}
  if(type==='save-exit'){exit('world');return;}
  if(type==='retry-record'){commitResult();showResult();return;}
  if(type==='toggle-route'){camera.routeVisible=!camera.routeVisible;field.update(camera);readRoute();return;}
  if(type==='map'){
   if(state.phase!=='paused')pause();
   camera.cameraMode='overview';field.update(camera);
   setPanel('map',`<header class="ee-map-header"><button type="button" class="ee-map-back" data-ee="pause" aria-label="返回暂停">←</button><h2>南坳路线</h2><span>${state.direction==='returning'?'返程':'上行'}</span></header><p class="ee-map-key"><span>▲ 你的位置</span><span>━ 推荐路线</span></p><footer class="ee-map-footer">${(view().warningKind==='rope-blocked'?action('请求接应','confirm-assist',{primary:true}):action(state.direction==='returning'?'继续返程':'继续行走','resume',{primary:true}))}</footer>`);return;
  }
  if(type==='stay'){camera.cameraMode='follow';field.update(camera);hidePanel();controls.hidden=true;return;}
  if(['assist','retreat','return','rest','stopRest','endObserve','engage','disengage','retryRecovery','supply'].includes(type)){
   const accepted=state.phase==='paused'?dispatch('resumeWith',{action:type}):dispatch(type);
   if(!accepted)return;
   camera.cameraMode='follow';
   if(type==='return'){
    summitShot=null;camera.summitFraming=null;camera.cameraDistance=6.2;camera.lookPitch=.27;
    // The player has chosen the return route. Put its first actual footholds ahead,
    // independent of where they last looked on the summit. Subsequent orbit is free.
    const route=field.manifest.route,p=state.pose.position,q=journeyRouteAt(route,Math.max(0,route.lengthM-2.4)).position;
    const bearing=Math.atan2(q[0]-p[0],q[2]-p[2]);const basis=journeyCameraBasis(field.manifest,camera.frameVersion);
    camera.lookYaw=bearing-basis.forwardHeading;
   }
   if(type==='engage'&&state.challenge?.kind==='bridge'){
    if(noticeKind==='bridge-recovery')toast('');
    const heading=field.getState().cameraHeading,target=state.manifest.challenges.find(c=>c.id===state.challenge.id).facing+(state.direction==='returning'?Math.PI:0);
    camera.lookYaw+=Math.atan2(Math.sin(target-heading),Math.cos(target-heading));
    camera.cameraDistance=5.8;camera.lookPitch=1;
   }
   const currentView=view();field.update({...camera,navigationContext:{direction:currentView.direction,passedChallenges:currentView.navigationPassages,challengeId:currentView.challenge?.id||null,finished:currentView.phase==='finished'}});
   if(state.phase==='finished'){render();return;}
   hidePanel();field.resume();lastFrame=null;accumulator=0;render();schedule();persist();
  }
 }
 listen(root,'click',event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.dataset.eeStory){
   const story=stories.get(button.dataset.eeStory);if(!story)return;
   const fromRoute=panelName==='route';
   if(!fromRoute){if(state.phase!=='active'||button.hidden)return;pause();}
   stories.markRead(story.id);persist();
   activeStorySight=fromRoute?null:storySightline(story.id,field.route,state.gameStationM,state.pose.position);
   setPanel('story',storyMarkup(story,story.id==='khumbu-icefall-doctors'&&activeStorySight?action('朝向路旗并返回','story-look'):'')+(story.id!=='khumbu-icefall-doctors'&&activeStorySight?action(activeStorySight.label,'story-look'):'')+(fromRoute?action('返回路线','route',{primary:true}):action('继续行走','resume',{primary:true})));
   return;
  }
  if(button.dataset.ee==='story-look'&&panelName==='story'&&activeStorySight){
   const delta=activeStorySight.heading-field.getState().cameraHeading;
   camera.lookYaw+=Math.atan2(Math.sin(delta),Math.cos(delta));camera.lookPitch=0;camera.cameraDistance=9;
   activeStorySight=null;field.update(camera);resume();return;
  }
  if(button.dataset.eeProfile){dispatch('bodyPreset',{id:button.dataset.eeProfile});openIntro();return;}
  if(button.dataset.eeStock){if(dispatch('resumeWith',{action:'supply',itemId:button.dataset.eeStock})){hidePanel();field.resume();lastFrame=null;schedule();}return;}
  if(button.dataset.eeRestSeconds){if(dispatch('resumeWith',{action:'restDuration',seconds:Number(button.dataset.eeRestSeconds)})){if(state.phase==='paused')openPause();else{hidePanel();field.resume();lastFrame=null;render();schedule();}}return;}
  if(button.dataset.eePosture){if(dispatch('posture',{posture:button.dataset.eePosture}))render();return;}
  if(button.dataset.eeStride){climbStride=button.dataset.eeStride;render();return;}
  if(button.dataset.snow==='vitals'){handleAction('body');return;}
  if(button.dataset.ee)handleAction(button.dataset.ee);
 });
 function moveStick(event){
  const rect=joystick.getBoundingClientRect(),radius=rect.width*.36,dx=(event.clientX-rect.left-rect.width/2)/radius,dy=(rect.top+rect.height/2-event.clientY)/radius,length=Math.hypot(dx,dy),factor=length>1?1/length:1;
  stick.x=dx*factor;stick.y=dy*factor;knob.style.transform=`translate(calc(-50% + ${stick.x*radius}px),calc(-50% + ${-stick.y*radius}px))`;
 }
 listen(joystick,'pointerdown',event=>{if(!running()||stickPointer)return;event.preventDefault();joystick.setPointerCapture(event.pointerId);stickPointer={id:event.pointerId,target:joystick};moveStick(event);audio.unlock().catch(()=>{});});
 listen(joystick,'pointermove',event=>{if(stickPointer?.id===event.pointerId)moveStick(event);});
 for(const type of ['pointerup','pointercancel'])listen(joystick,type,event=>{if(stickPointer?.id!==event.pointerId)return;try{joystick.releasePointerCapture(event.pointerId);}catch{}stickPointer=null;stick.x=stick.y=0;knob.style.transform='translate(-50%,-50%)';});
 listen(look,'pointerdown',event=>{
  if(footDrag)return;
  if(summitShot)summitShot.manual=true;
  if(lookPointers.size>=2)return;look.setPointerCapture(event.pointerId);
  const pointer={id:event.pointerId,target:look,x:event.clientX,y:event.clientY};lookPointers.set(event.pointerId,pointer);
  if(lookPointers.size===1)lookPointer=pointer;
  else{const [a,b]=[...lookPointers.values()];pinch={distance:Math.hypot(a.x-b.x,a.y-b.y),cameraDistance:camera.cameraDistance};lookPointer=null;}
 });
 listen(look,'pointermove',event=>{
  const pointer=lookPointers.get(event.pointerId);if(!pointer)return;
  if(pinch){pointer.x=event.clientX;pointer.y=event.clientY;const [a,b]=[...lookPointers.values()];if(!b)return;const distance=Math.hypot(a.x-b.x,a.y-b.y);camera.cameraDistance=clamp(pinch.cameraDistance*pinch.distance/Math.max(12,distance),4,24);}
  else{camera.lookYaw-=(event.clientX-pointer.x)*.006;camera.lookPitch=clamp(camera.lookPitch+(event.clientY-pointer.y)*.004,field?.cameraLimits?.minPitchRadians??-.07,field?.cameraLimits?.maxPitchRadians??1.134);pointer.x=event.clientX;pointer.y=event.clientY;}
  field?.update(camera);
 });
 for(const type of ['pointerup','pointercancel'])listen(look,type,event=>{
  if(!lookPointers.has(event.pointerId))return;lookPointers.delete(event.pointerId);try{look.releasePointerCapture(event.pointerId);}catch{}
  pinch=null;lookPointer=lookPointers.values().next().value||null;
 });
 listen(look,'wheel',event=>{event.preventDefault();if(summitShot)summitShot.manual=true;camera.cameraDistance=clamp(camera.cameraDistance+event.deltaY*.015,4,24);field?.update(camera);},{passive:false});
 listen(context,'pointerdown',event=>{const target=event.target.closest('.ee-climb');if(!target||climbPointer||!view()?.availableCommands.includes('wallStep'))return;event.preventDefault();target.setPointerCapture(event.pointerId);climbPointer={id:event.pointerId,target,x:event.clientX,y:event.clientY};});
 listen(context,'pointerup',event=>{
  if(climbPointer?.id!==event.pointerId)return;const pointer=climbPointer;climbPointer=null;try{pointer.target.releasePointerCapture(event.pointerId);}catch{}
  const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y,expected=state.direction==='returning'?1:-1;
  if(dy*expected<24){toast(state.direction==='returning'?'向下滑远一点，再松手沿绳下降。':'向上滑远一点，再松手抓牢支点。');return;}
  if(dispatch('wallStep',{stride:climbStride,direction:state.direction,alignment:expected*dy/Math.max(1,Math.hypot(dx,dy))}))render();
 });
 listen(context,'pointercancel',event=>{if(climbPointer?.id===event.pointerId)climbPointer=null;});
 const footholds=query('.ee-footholds'),handle=footholds.querySelector('.ee-foot-handle');
 function syncFootholds(v){
  const wall=v.challenge?.kind==='wall'&&!v.challenge.recovering&&!v.challenge.wallTransfer&&!v.challenge.grip&&v.challenge.targetIndex===null;
  footholds.hidden=!footMode||!wall||v.phase!=='active'||!!panelName;
  if(footholds.hidden)return;
  const bounds=root.getBoundingClientRect(),anchor=field.projectWorld([v.pose.position[0],v.pose.position[1]+.2,v.pose.position[2]]);
  if(!anchor||anchor.behind)return;
  const hx=clamp(anchor.pixelX,65,bounds.width-65),hy=clamp(anchor.pixelY,150,bounds.height-180);
  if(!footDrag){handle.style.left=hx+'px';handle.style.top=hy+'px';}
  const help=footholds.querySelector('.ee-foothold-help');help.style.left=hx+'px';help.style.top=(hy-48)+'px';
  const options=v.challenge.footholdOptions||[],ids=options.map(o=>o.id).join('|');
  if(footholds.dataset.options!==ids&&!footDrag){for(const n of footholds.querySelectorAll('.ee-foot-choice'))n.remove();for(const o of options){const n=document.createElement('button');n.className='ee-foot-choice';n.dataset.footId=o.id;footholds.append(n);}footholds.dataset.options=ids;}
  let lines='';
  options.forEach((o,i)=>{const n=footholds.querySelector(`[data-foot-id="${o.id}"]`);if(!n)return;const marker=field.projectWorld(o.markerPosition),allowed=assessFoothold(state.snapshot,v.resources,state.interaction,o);const x=clamp(hx+(o.kind==='far'?68:-68),32,bounds.width-32),y=hy-78-(o.kind==='far'?58:0);n.style.left=x+'px';n.style.top=Math.max(170,y)+'px';n.dataset.allowed=String(allowed.allowed);n.setAttribute('aria-label',(o.kind==='far'?'远冰沿':'近冰沿')+'，'+(allowed.allowed?'可达':allowed.reason));n.innerHTML=(o.kind==='far'?'远冰沿':'近冰沿')+'<small>'+(allowed.allowed?Math.round(Math.abs(o.verticalRiseM)*100)+' cm':'暂不可达')+'</small>';if(marker&&!marker.behind)lines+=`<line x1="${x}" y1="${Math.max(170,y)}" x2="${marker.pixelX}" y2="${marker.pixelY}"/>`;});
  footholds.querySelector('svg').innerHTML=lines;
 }
 listen(context,'pointerdown',event=>{const target=event.target.closest('[data-ee-brace]');if(!target||state.phase!=='active')return;event.preventDefault();neutral();braceHeld=true;target.setPointerCapture(event.pointerId);});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(context,type,event=>{if(event.target.closest('[data-ee-brace]'))braceHeld=false;});
 listen(handle,'pointerdown',event=>{if(footholds.hidden)return;event.preventDefault();neutral();footDrag={id:event.pointerId,target:handle};handle.setPointerCapture(event.pointerId);});
 listen(handle,'pointermove',event=>{if(footDrag?.id!==event.pointerId)return;const r=root.getBoundingClientRect();handle.style.left=(event.clientX-r.left)+'px';handle.style.top=(event.clientY-r.top)+'px';for(const n of footholds.querySelectorAll('.ee-foot-choice')){const b=n.getBoundingClientRect();n.classList.toggle('is-target',Math.hypot(event.clientX-(b.left+b.width/2),event.clientY-(b.top+b.height/2))<=34);}});
 function chooseFoothold(id){
  if(dispatch('wallStep',{footholdId:id},{scope:'scene',kind:'foothold'})){
   footMode=false;
   if(noticeKind==='foothold')toast('');
  }
  render();
 }
 listen(handle,'pointerup',event=>{if(footDrag?.id!==event.pointerId)return;const choice=[...footholds.querySelectorAll('.ee-foot-choice')].find(n=>{const b=n.getBoundingClientRect();return Math.hypot(event.clientX-(b.left+b.width/2),event.clientY-(b.top+b.height/2))<=34;});footDrag=null;try{handle.releasePointerCapture(event.pointerId);}catch{}if(choice)chooseFoothold(choice.dataset.footId);else{toast('已取消换脚，原支点保留',{scope:'scene',kind:'foothold'});render();}});
 listen(handle,'pointercancel',()=>{footDrag=null;render();});
 listen(footholds,'click',event=>{const n=event.target.closest('.ee-foot-choice');if(n&&event.detail===0)chooseFoothold(n.dataset.footId);});
 listen(window,'keydown',event=>{
  if(event.code==='Tab'&&!panel.hidden){
   const items=[...panelInner.querySelectorAll('button:not([disabled]),a[href],summary,[tabindex="0"]')].filter(node=>node.getClientRects().length);
   if(items.length){const index=items.indexOf(document.activeElement),next=event.shiftKey?(index<=0?items.length-1:index-1):(index<0||index===items.length-1?0:index+1);event.preventDefault();items[next].focus();}return;
  }
  if(event.repeat||suppressedKeys.has(event.code))return; // A cleared held key needs keyup before any new keydown can re-arm it.
  if(event.code==='Escape'){event.preventDefault();if(panelName==='error')return;if(state?.phase==='finished'){showResult();return;}if(state?.phase==='paused'){if(panelName==='pause'&&view().availableCommands.includes('resume'))resume();else openPause();}else pause();return;}
  if(!state||!panel.hidden||state.phase!=='active')return;
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code)){event.preventDefault();keys.add(event.code);}
  if(event.code==='Space'&&state?.challenge?.kind==='wall'&&!event.target?.closest?.('button')){event.preventDefault();const option=state.challenge.footholdOptions?.find(o=>o.kind==='near');if(option&&dispatch('wallStep',{footholdId:option.id}))render();}
 });
 listen(window,'keyup',event=>{keys.delete(event.code);suppressedKeys.delete(event.code);});
 listen(window,'blur',()=>pause('窗口失去焦点，现场已冻结。'));
 listen(document,'visibilitychange',()=>{if(document.hidden)pause('进入后台，现场已冻结。');});
 listen(window,'pagehide',persist);

 setPanel('loading',heading('正在抵达大本营')+`<div class="ee-panel-body"><p role="status" data-ee-load-status>正在载入行走场景…</p></div>`+action('返回路线','exit-route'));
 slowLoadTimer=setTimeout(()=>{
  if(disposed||leavingThree||panelName!=='loading')return;
  const returnButton=panelInner.querySelector('[data-ee="exit-route"]');
  returnButton?.insertAdjacentHTML('beforebegin',action('轻量走进大本营','basecamp-walk'));
 },8000);
 const controller={
  ready:null,pause:()=>pause(),persist,
  getState:()=>state?serializeEverestExpedition(state):null,
  destroy(){
   clearTimeout(slowLoadTimer);
   stopFilm();
   campWalk?.destroy();
   if(disposed)return;if(!exiting&&!terminalSaved)persist();disposed=true;neutral();cancelAnimationFrame(raf);if(noticeTimer)clearTimeout(noticeTimer);
   disposeTrailMini(query('.ee-target'));for(const remove of listeners)remove();field?.destroy();audio.dispose();
  },
 };
 controller.ready=(async()=>{
  let sceneReady=false;
  try{
   let loadFailure='';
   const {mountEverestJourneyField}=!saved||saved.state?.snapshot?.routeEnvironmentVersion===1
    ? await import('./alpine-expedition-scene.mjs?build=khumbu-stride-31')
    : await import('./passage-field-lab-everest-journey-field.mjs?build=khumbu-stride-31');
   if(disposed||leavingThree)return false;
   field=await mountEverestJourneyField(scene,{savedContent:saved?.state?.contentVersion,loadout:saved?.state?.snapshot?.equipmentSnapshot||options.equipmentSnapshot,onState:info=>{
    if(disposed||leavingThree)return;
    if(info.state==='loading'){
     const status=query('[data-ee-load-status]');
     if(status&&info.message)status.textContent=info.message;
    }
    if(info.state==='error'){
     loadFailure=info.message;
     if(state){pause('三维现场中断，时间已冻结。');audio.pause();setPanel('error',heading('场景暂时中断')+`<div class="ee-panel-body"><p>${escape(info.message)}</p></div>`+action('保存并返回','exit-route'));}
    }
   }});
   if(disposed||leavingThree){field.destroy();return false;}
   const ok=await field.ready;if(disposed||leavingThree){field.destroy();return false;}if(!ok)throw Error(loadFailure||'连续场景暂未准备好');
   sceneReady=true;
   let candidate;
   if(saved){
    if(saved.schemaVersion!==1)throw Error('存档格式不兼容，原记录已保留。');
    candidate=restoreEverestExpedition(field.manifest,saved.state);
    field.restorePose(getExpeditionView(candidate).pose);
    camera={...camera,...saved.camera,cameraMode:'follow',frameVersion:saved.camera?.frameVersion||'journey-camera-route-start-v0'};recorded=saved.recorded===true;terminalSaved=recorded&&candidate.phase==='finished';
    if(candidate.resumePhase==='summit'&&candidate.summit){
     summitShot=restoreSummitShot(saved.summitShot,candidate.activeSeconds);
     // Older summit saves retain their last camera and never replay an invented arrival.
     peakRevealAt=summitShot?.arrivedAt??candidate.activeSeconds-SUMMIT_SHOT_SECONDS;
    }else camera.summitFraming=null;
   }else {candidate=createEverestExpedition(field.manifest,options);camera={...camera,...field.recommendedCamera};}
   const initialView=getExpeditionView(candidate);
   field.update({...camera,routeHints:camera.routeVisible,navigationContext:{direction:initialView.direction,passedChallenges:initialView.navigationPassages,challengeId:initialView.challenge?.id||null,finished:initialView.phase==='finished'},packKg:candidate.snapshot.gear.weightKg,environment:initialView.environment,weatherFlow:initialView.weatherFlow,bridgeSignal:initialView.bridgeSignal,bridgeBalance:initialView.bridgeBalance,safetyLine:initialView.safetyLine});
   state=candidate;render();
   if(directTest){openIntro();await jumpTest(directTest);return true;}
   if(basinSample){root.dataset.testJourney='true';openPause();resume();return true;}
   if(state.phase==='ready')openIntro();else if(state.phase==='finished')showResult();else openPause('上次位置、资源和经过的路线已恢复。');
   return true;
  }catch(error){
   if(disposed||leavingThree)return false;
   state=null;field?.destroy();audio.pause();
   const message=escape(error.message||'可以返回路线后重试。');
   const errorBody=sceneReady?`<p>${message}</p>`:`<p>三维现场未能打开。你可以在轻量路线图上从大本营徒步到第一面路旗。</p><details><summary>查看加载原因</summary><p>${message}</p></details>`;
   setPanel('error',heading('这一程暂未展开')+`<div class="ee-panel-body">${errorBody}</div>`+(!sceneReady?action('轻量走进大本营','basecamp-walk',{primary:true}):'')+action('返回路线','exit-route',{primary:sceneReady}));
   return false;
  }finally{clearTimeout(slowLoadTimer);}
 })();
 return controller;
}
