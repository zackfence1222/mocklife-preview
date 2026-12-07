import {symbol} from './field-symbols.mjs';
import {oxygenWalkMinutes} from './traverse-rules.mjs?build=khumbu-field-30';
import {paintAction} from './field-action-lens.mjs?build=khumbu-field-30';
import {createRouteInstrument,formatRouteDistance,remainingRouteLabel} from './traverse-route-instrument.mjs?build=khumbu-camera-33';
// Expedition-specific information fits into the existing field UI; its frame, controls, gestures and sound lifecycle stay shared with C2.
import {attachFieldTools} from './traverse-field-ui.mjs?build=everest-ascent-116';
import {attachAscentHud} from './everest-ascent-hud.mjs?build=everest-ascent-116';
const ASCENT_STYLE=new URL('./everest-ascent.css?build=everest-ascent-116',import.meta.url).href;
const ASCENT_CHAPTERS=Object.freeze([
 {id:'act1a',tag:'Day 1 · 06:48',label:'大本营出发',elev:'5,256 m'},
 {id:'act1b',tag:'Day 1 · 08:33',label:'昆布冰瀑梯桥',elev:'5,710 m'},
 {id:'act2',tag:'Day 1 · 11:20',label:'西冰斗沉默谷',elev:'6,390 m'},
 {id:'act3',tag:'Day 2 · 15:21',label:'洛子壁蓝冰',elev:'6,820 m'},
 {id:'act4',tag:'Day 3 · 04:37 星夜',label:'南坳死亡带',elev:'7,892 m'},
 {id:'act5',tag:'Day 3 · 05:55 日出',label:'东南脊冲顶',elev:'8,745→8,848 m'},
]);
const html=t=>String(t??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const numFmt=new Intl.NumberFormat('zh-CN');
const fmt=n=>numFmt.format(Math.round(n));
const pct=x=>Math.round(Math.max(0,Math.min(100,x)));
const gauge=(title,val,qual,tone='')=>'<span class="sc-gauge'+(tone?' '+tone:'')+'" role="meter" aria-label="'+title+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct(val)+'"><i aria-hidden="true" style="--fill:'+pct(val)+'%"></i><span>'+title+' · '+qual+'</span></span>';
const DEFAULT_FREERIDE_LINES=Object.freeze([
 {id:'summit-rush',mode:'ski',label:'顶脊极速冲刺',subtitle:'8,848m 顶峰发车 · 极速过门冲刺',tag:'滑雪 · 极速'},
 {id:'lhotse-powder',mode:'ski',label:'洛子壁粉雪大跳台',subtitle:'洛子壁粉雪碗 · 连续跳台与腾空特技',tag:'滑雪 · 特技'},
 {id:'khumbu-slalom',mode:'ski',label:'昆布冰塔障碍速降',subtitle:'冰塔裂隙回转 · 满刃刻滑节奏线',tag:'滑雪 · 回转'},
 {id:'everest-speedglide',mode:'glide',label:'珠峰极速贴脊翼伞',subtitle:'贴脊俯冲穿环 · 触发贴脊极速倍率',tag:'翼伞 · 贴脊'},
]);
const skiIcon='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17 20 21M7 14 21 17.5M14 5a1.5 1.5 0 1 0 0 .01M9.5 11.5l3.5-3 3 2.5-2.5 3.5"/></svg>';
const glideIcon='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5C6 5.5 18 5.5 21 10.5c-3-1.4-6-1.9-9-1.9s-6 .5-9 1.9Z"/><path d="m6 10.2 5.5 7.3M18 10.2l-5.5 7.3M12 8.7v8.8"/><circle cx="12" cy="19" r="1.4"/></svg>';
const fovToMm=fov=>Math.round(Math.max(24,Math.min(200,24*Math.pow(200/24,(68-Math.max(18,Math.min(68,fov)))/50))));
const mmToFov=mm=>Math.max(18,Math.min(68,68-50*Math.log(Math.max(24,Math.min(200,mm))/24)/Math.log(200/24)));
const fmtClockSec=sec=>{
 const s=Math.max(0,Number(sec)||0);
 const m=Math.floor(s/60);
 const r=s-m*60;
 return String(m).padStart(2,'0')+':'+(r<10?'0':'')+r.toFixed(1);
};
const medalMeta=m=>{
 const raw=String(m||'').trim().toLowerCase();
 if(raw==='gold'||raw==='金牌'||raw==='金')return {cls:'is-gold',label:'金牌'};
 if(raw==='silver'||raw==='银牌'||raw==='银')return {cls:'is-silver',label:'银牌'};
 if(raw==='bronze'||raw==='铜牌'||raw==='铜')return {cls:'is-bronze',label:'铜牌'};
 return {cls:'is-clear',label:'完赛'};
};
const isDesktopPointer=()=>typeof matchMedia==='function'&&matchMedia('(pointer:fine) and (hover:hover)').matches;
function adaptCopyForDevice(text){
 if(!text||!isDesktopPointer())return text||'';
 const s=String(text);
 if(s==='推杆沿绳前进')return '按住 W 沿绳攀登 · A/D 横移选深脚窝';
 if(s==='推杆迈步 · 侧移稳住重心')return '按住 W 稳步过桥 · A/D 侧移稳住重心';
 if(s==='向上推杆攀移 · 松杆挂绳停住')return '按住 W 沿绳攀登 · A/D 横移选深脚窝';
 return s
  .replace(/横推选落脚处/g,'A/D 横移选深脚窝')
  .replace(/向上推杆攀移/g,'按住 W 沿绳攀登')
  .replace(/推杆沿绳前进/g,'按住 W 沿绳攀登 · A/D 横移选深脚窝')
  .replace(/推杆前进/g,'按住 W 沿绳前进')
  .replace(/推杆迈步/g,'按住 W 迈步')
  .replace(/松杆/g,'松开 W ')
  .replace(/推杆/g,'按住 W ');
}
export function attachTraverseHud({root,cmd,arrow,qa=false,changePanel,sceneRef,play,pause,exit,now,record,announce,clock,onAudioUnlock=null,capturePosterPhoto=null,setAutoCruise=null,switchMarkup,returnLabel=null}){
 if(!document.querySelector('link[data-ascent-css]')){const l=document.createElement('link');l.rel='stylesheet';l.href=ASCENT_STYLE;l.dataset.ascentCss='';document.head.append(l);}
 const qs=x=>root.querySelector(x),head=qs('.cwm-head'),gaugeBox=document.createElement('div'),task=document.createElement('button'),hint=document.createElement('div');
 root.classList.add('sc-trail');gaugeBox.className='sc-trends sc-gauges';gaugeBox.hidden=true;head.firstElementChild.append(gaugeBox);
 const pauseBtn=qs('[data-cmd="pause"]');
 if(pauseBtn){
  pauseBtn.classList.add('cwm-pause-btn');
  pauseBtn.setAttribute('aria-label','菜单与设置');
  pauseBtn.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><circle cx="6.2" cy="12" r="1.45"/><circle cx="12" cy="12" r="1.45"/><circle cx="17.8" cy="12" r="1.45"/></svg>';
 }
 task.type='button';task.className='cwm-wall-gaze sc-task';task.dataset.cmd='action';task.hidden=true;root.append(task);
 hint.className='sc-cue';hint.setAttribute('role','status');hint.hidden=true;root.append(hint);
 const panoExitBtn=document.createElement('button');panoExitBtn.type='button';panoExitBtn.className='sc-pano-exit';panoExitBtn.dataset.cmd='toggle-panorama';panoExitBtn.setAttribute('aria-label','退出高空全景视角');panoExitBtn.innerHTML='<span>退出高空全景</span>'+(isDesktopPointer()?'<small>Esc</small>':'');panoExitBtn.hidden=true;root.append(panoExitBtn);
 const descentHud=document.createElement('div');descentHud.className='sc-descent-hud';descentHud.setAttribute('aria-live','off');descentHud.hidden=true;root.append(descentHud);
 const flowHud=document.createElement('div');flowHud.className='sc-flow-hud';flowHud.setAttribute('aria-live','off');flowHud.hidden=true;
 flowHud.innerHTML='<div class="sc-flow-pill" hidden><span class="sc-flow-mult">×1 FLOW</span><strong class="sc-flow-score">0</strong><span class="sc-flow-gates" hidden></span><i class="sc-flow-bar" aria-hidden="true"><b></b></i></div><div class="sc-flow-popups" aria-hidden="true"></div>';
 root.append(flowHud);
 const flowPill=flowHud.querySelector('.sc-flow-pill');
 const flowMultEl=flowHud.querySelector('.sc-flow-mult');
 const flowScoreEl=flowHud.querySelector('.sc-flow-score');
 const flowGatesEl=flowHud.querySelector('.sc-flow-gates');
 const flowBarFill=flowHud.querySelector('.sc-flow-bar b');
 const flowPopups=flowHud.querySelector('.sc-flow-popups');
 const runSummary=document.createElement('div');runSummary.className='sc-run-summary';runSummary.setAttribute('role','dialog');runSummary.setAttribute('aria-label','速降完赛战绩');runSummary.hidden=true;root.append(runSummary);
 // Photo / Gaze Mode Control Bar (holds Lighting / Weather / Quality cleanly off the live skyline!)
 const gazeBar=document.createElement('div');gazeBar.className='sc-gaze-bar';gazeBar.setAttribute('role','region');gazeBar.setAttribute('aria-label','观景拍照控制栏');gazeBar.hidden=true;
 gazeBar.innerHTML='<div class="sc-gaze-sliders">'+
  '<label class="sc-gaze-ctrl"><span>日照 <b data-gaze-solar-read>07:33</b></span><input type="range" min="5.75" max="18.65" step="0.05" value="7.55" data-gaze-solar aria-label="日照时间"></label>'+
  '<label class="sc-gaze-ctrl"><span>变焦 <b data-gaze-lens-read>47mm</b></span><input type="range" min="24" max="200" step="1" value="47" data-gaze-lens aria-label="长焦变焦"></label>'+
  '</div><div class="sc-gaze-actions">'+
  '<button type="button" class="sc-gaze-btn" data-cmd="cycle-mood" data-gaze-mood>光影 · 金顶晨晖</button>'+
  '<button type="button" class="sc-gaze-btn" data-cmd="cycle-weather" data-gaze-weather>天气 · 旗云飞雪</button>'+
  '<button type="button" class="sc-gaze-btn" data-cmd="cycle-quality" data-gaze-quality>画质 · 自动</button>'+
  '<button type="button" class="sc-gaze-btn is-on" data-cmd="toggle-pins" data-gaze-pins>地标 · 开</button>'+
  '<button type="button" class="sc-gaze-btn" data-cmd="toggle-gaze-climber" data-gaze-climber aria-pressed="false">隐藏人物</button>'+
  '<button type="button" class="sc-gaze-btn is-primary" data-cmd="toggle-gaze-clean" data-gaze-clean aria-pressed="false">纯净出片</button>'+
  '<button type="button" class="sc-gaze-btn is-exit" data-cmd="exit-gaze">退出观景'+(isDesktopPointer()?' <small>O / Esc</small>':'')+'</button>'+
  '</div>';
 root.append(gazeBar);
 const gazeSolarInput=gazeBar.querySelector('[data-gaze-solar]');
 const gazeSolarRead=gazeBar.querySelector('[data-gaze-solar-read]');
 const gazeLensInput=gazeBar.querySelector('[data-gaze-lens]');
 const gazeLensRead=gazeBar.querySelector('[data-gaze-lens-read]');
 const gazeMoodBtn=gazeBar.querySelector('[data-gaze-mood]');
 const gazeWeatherBtn=gazeBar.querySelector('[data-gaze-weather]');
 const gazeQualityBtn=gazeBar.querySelector('[data-gaze-quality]');
 const gazePinsBtn=gazeBar.querySelector('[data-gaze-pins]');
 const gazeClimberBtn=gazeBar.querySelector('[data-gaze-climber]');
 const gazeCleanBtn=gazeBar.querySelector('[data-gaze-clean]');
 const stopGazeBubble=e=>e.stopPropagation();
 gazeBar.addEventListener('pointerdown',stopGazeBubble);
 gazeBar.addEventListener('wheel',stopGazeBubble);
 gazeSolarInput.addEventListener('input',()=>{
  const h=parseFloat(gazeSolarInput.value);
  if(!Number.isFinite(h))return;
  gazeSolarRead.textContent=clock(h);
  const c=sceneRef?.();
  c?.setSolarHour?.(h);
  c?.draw?.(0);
 });
 gazeLensInput.addEventListener('input',()=>{
  const mm=parseFloat(gazeLensInput.value);
  if(!Number.isFinite(mm))return;
  gazeLensRead.textContent=Math.round(mm)+'mm';
  const c=sceneRef?.();
  c?.setGazeFov?.(mmToFov(mm));
  c?.draw?.(0);
  updateSightlines(c?.sightlineState?.());
 });
 const descentDock=document.createElement('div');descentDock.className='sc-descent-dock';descentDock.hidden=true;root.append(descentDock);
 const descentActions=document.createElement('div');descentActions.className='sc-descent-actions';descentActions.hidden=true;root.append(descentActions);
 const sightlineLayer=document.createElement('div');sightlineLayer.className='sc-sightlines';sightlineLayer.setAttribute('aria-hidden','true');root.append(sightlineLayer);
 const speedLines=document.createElement('div');speedLines.className='sc-speed-lines';speedLines.setAttribute('aria-hidden','true');speedLines.hidden=true;root.append(speedLines);
 const frostVignette=document.createElement('div');frostVignette.className='sc-frost-vignette';frostVignette.setAttribute('aria-hidden','true');frostVignette.hidden=true;root.append(frostVignette);
 const pinNodes=new Map();
 let pinsEnabled=true,gazeClean=false,cachedSummitPhoto='';
 const look=qs('[data-cmd=look]');paintAction(look,'peak','仰望冰壁','仰望冰壁','optional');
 const instrument=createRouteInstrument(root);let openedWhileWalking=false;
 const courseEl=qs('.cwm-course');
 const courseGoalEl=courseEl?.querySelector('[data-read="goal"]')||null;
 const teachEl=qs('[data-read="teach"]');
 // Minimalist Top Rail: ZERO floating right-rail buttons; Chapters & Photo Mode live cleanly inside the single Pause Sheet (⋯).
 const gazeBtn=null;
 const s=()=>sceneRef().status(),j=()=>s().journey;
 let choice='',confirmFrom='',panelName='',lastGauge='',lastCue='',lastDescentHud='',lastDockKey='',lastActionKey='',lastMoodLabel='金顶晨晖',lastWeatherLabel='旗云飞雪',lastQualityLabel='自动',lastPanoOn=false,lastGazeOn=null,lastFrostOpacity='',lastSpeedLinesOpacity='',lastProxOn=false,lastSightlineMs=-1000,lastSightlineDm='walk',recordOk=false,finishShownKey='',popupSerial=0,summitPhotoCaptured=false;
 const popupTimers=new Set();
 const field=attachFieldTools({root,cmd,changePanel,sceneRef,play,pause,paused,now});
 const ascentHud=attachAscentHud({root,clock,onCommand:handleAscentCommand});
 const ascActEl=root.querySelector('.asc-act-bar');
 const ascRadioEl=root.querySelector('.asc-radio');
 function captureLivePosterPhoto(forceFresh=false){
  const c=sceneRef?.();
  if(!forceFresh&&cachedSummitPhoto)return cachedSummitPhoto;
  try{
   const fromHost=capturePosterPhoto?.()||c?.capturePosterPhoto?.();
   if(fromHost){
    if(forceFresh)cachedSummitPhoto=fromHost;
    return fromHost;
   }
  }catch{}
  try{
   const canvas=root.querySelector('.cwm-frame canvas');
   if(canvas&&canvas.width>0&&canvas.height>0){
    c?.draw?.(0);
    const dataUrl=canvas.toDataURL('image/jpeg',0.88);
    if(dataUrl&&dataUrl.length>256){
     if(forceFresh)cachedSummitPhoto=dataUrl;
     return dataUrl;
    }
   }
  }catch{}
  return cachedSummitPhoto||'';
 }
 function handleAscentCommand(cmdName,payload={}){
  onAudioUnlock?.();
  if(cmdName==='ascent-auto-cruise'){
   // Let click bubble cleanly ONCE to cwm-ui.mjs (`case 'ascent-auto-cruise'`) which toggles setAutoCruise & announces
   return false;
  }
  const c=sceneRef?.();if(!c)return null;
  if(cmdName==='ascent-open-pack'){
   const st=c.status();
   ascentHud.openPackModal(c.getAscentPackItems?.(),st?.ascent?.packSelection,st?.ascent?.mode);
   return true;
  }
  if(cmdName==='ascent-open-flag'){
   const st=c.status();
   const isSummitFlag=Boolean(st?.phase==='summit'||st?.journey?.phase==='summit'||st?.ascent?.summitReached);
   ascentHud.openFlagModal(isSummitFlag,{isSummit:isSummitFlag});
   return true;
  }
  if(cmdName==='ascent-open-expedition-card'){
   const sum=c.getExpeditionSummary?.();
   if(sum)ascentHud.openExpeditionCard(sum,{capturePosterPhoto:()=>captureLivePosterPhoto(false)});
   return true;
  }
  if(cmdName==='ascent-expedition-close'||cmdName==='ascent-poster-saved'||cmdName==='ascent-modal-closed'){refresh(c.status());return true;}
  if(cmdName==='ascent-expedition-replay'){
   cachedSummitPhoto='';summitPhotoCaptured=false;
   c.ascentCommand?.('ascent-expedition-replay');
   play();refresh(c.status());
   return true;
  }
  const res=c.ascentCommand?.(cmdName,payload);
  if(cmdName==='ascent-flag-submit'&&payload?.isSummit){
   setTimeout(()=>{captureLivePosterPhoto(true);},120);
  }
  refresh(c.status());
  return res;
 }
 let rootW=root.clientWidth||window.innerWidth,rootH=root.clientHeight||window.innerHeight,cachedTopSlot=92,cachedSafeTopOffset=0,cachedActBottom=108,cachedRadioBottom=184,lastBelowHead='';
 function setGazeClean(on){
  const next=Boolean(on)&&root.classList.contains('is-gaze-mode');
  if(next===gazeClean)return gazeClean;
  gazeClean=next;
  root.classList.toggle('is-gaze-clean',gazeClean);
  gazeCleanBtn.classList.toggle('is-on',gazeClean);
  gazeCleanBtn.setAttribute('aria-pressed',String(gazeClean));
  gazeBar.hidden=!lastGazeOn||gazeClean;
  updateSightlines();
  return gazeClean;
 }
 function syncGazeControls(v){
  const on=Boolean(v?.gazeMode);
  if(on!==lastGazeOn){
   lastGazeOn=on;
   root.classList.toggle('is-gaze-mode',on);
   gazeBtn?.classList?.toggle('is-on',on);
   if(!on&&gazeClean){
    gazeClean=false;
    root.classList.remove('is-gaze-clean');
    gazeCleanBtn.classList.remove('is-on');
    gazeCleanBtn.setAttribute('aria-pressed','false');
   }
   gazeBar.hidden=!on||gazeClean;
  }
  if(v?.lightingMood?.label)lastMoodLabel=v.lightingMood.label;
  if(v?.weather?.label)lastWeatherLabel=v.weather.label;
  if(v?.quality?.label)lastQualityLabel=v.quality.label;
  if(on){
   const hr=Number.isFinite(v?.solarHour)?v.solarHour:Number.isFinite(v?.time)?v.time:7.55;
   if(document.activeElement!==gazeSolarInput)gazeSolarInput.value=hr.toFixed(2);
   gazeSolarRead.textContent=clock(hr);
   const mm=fovToMm(Number.isFinite(v?.gazeFov)?v.gazeFov:52);
   if(document.activeElement!==gazeLensInput)gazeLensInput.value=String(mm);
   gazeLensRead.textContent=mm+'mm';
   gazeMoodBtn.textContent='光影 · '+lastMoodLabel;
   gazeWeatherBtn.textContent='天气 · '+lastWeatherLabel;
   gazeQualityBtn.textContent='画质 · '+lastQualityLabel;
   gazePinsBtn.classList.toggle('is-on',pinsEnabled);
   gazePinsBtn.textContent=pinsEnabled?'地标 · 开':'地标 · 关';
   const hideClimber=Boolean(v?.gazeHideClimber);
   gazeClimberBtn.classList.toggle('is-on',hideClimber);
   gazeClimberBtn.setAttribute('aria-pressed',String(hideClimber));
   gazeClimberBtn.textContent=hideClimber?'显示人物':'隐藏人物';
  }
 }
 function pushCallout(text,tone='gold'){
  if(!text||root.classList.contains('is-gaze-mode'))return;
  flowHud.hidden=false;
  const item=document.createElement('div');
  item.className='sc-flow-callout is-'+tone;
  item.textContent=text;
  item.dataset.seq=String(++popupSerial);
  flowPopups.append(item);
  while(flowPopups.children.length>3)flowPopups.firstElementChild.remove();
  const t=setTimeout(()=>{
   popupTimers.delete(t);
   item.classList.add('is-out');
   const t2=setTimeout(()=>{
    popupTimers.delete(t2);
    item.remove();
    if(flowPill.hidden&&!flowPopups.children.length)flowHud.hidden=true;
   },260);
   popupTimers.add(t2);
  },1650);
  popupTimers.add(t);
 }
 function clearSummary(){
  runSummary.hidden=true;
  finishShownKey='';
 }
 function resolveFreerideLines(list){
  const byId=new Map(DEFAULT_FREERIDE_LINES.map(d=>[d.id,d]));
  const src=Array.isArray(list)&&list.length?list:DEFAULT_FREERIDE_LINES;
  return src.map(item=>{
   const def=byId.get(item.id)||{};
   return {
    id:item.id,
    mode:item.mode||def.mode||'ski',
    label:item.label||item.title||item.name||def.label||item.id,
    subtitle:item.subtitle||item.desc||item.tagline||def.subtitle||'',
    tag:item.tag||def.tag||(item.mode==='glide'?'翼伞 · 速降':'滑雪 · 速降'),
    elev:item.startAlt??item.elev??null,
   };
  });
 }
 function renderFlowAndSummary(v,walk){
  const dm=v.descentMode||'walk';
  const fr=v.freeride||null;
  const inDescent=dm==='ski'||dm==='glide';
  if(!walk||v.gazeMode||v.panoramaMode||!inDescent||!fr){
   flowPill.hidden=true;
   if(!flowPopups.children.length)flowHud.hidden=true;
   if(!fr?.finished)runSummary.hidden=true;
   return;
  }
  const activeId=fr.activeLineId??fr.lineId??null;
  const score=Math.max(0,Math.round(fr.score??fr.flowScore??0));
  const mult=Math.max(1,Math.round(fr.combo??fr.multiplier??fr.mult??1));
  const comboFrac=Math.max(0,Math.min(1,
   Number.isFinite(fr.comboFrac)?fr.comboFrac:
   Number.isFinite(fr.comboDecay)?fr.comboDecay:
   Number.isFinite(fr.comboTimer)?fr.comboTimer/Math.max(0.5,fr.comboWindow||4.5):0
  ));
  const gatesPassed=fr.gatesPassed??fr.passedCount??fr.passed??0;
  const gatesTotal=fr.gatesTotal??fr.totalGates??fr.total??0;
  const showPill=score>0||Boolean(activeId);
  flowPill.hidden=!showPill;
  flowHud.hidden=!showPill&&!flowPopups.children.length;
  if(showPill){
   flowMultEl.textContent=`×${mult} FLOW`;
   flowMultEl.classList.toggle('is-hot',mult>=3);
   flowScoreEl.textContent=fmt(score);
   if(gatesTotal>0){
    flowGatesEl.hidden=false;
    flowGatesEl.textContent=`${gatesPassed}/${gatesTotal}`;
   }else{
    flowGatesEl.hidden=true;
   }
   flowBarFill.style.transform=`scaleX(${(comboFrac>0.01?comboFrac:0).toFixed(3)})`;
  }
  if(fr.finished){
   const elapsed=fr.runTimeSec??fr.elapsedSec??fr.timeSec??fr.time??0;
   const fKey=`${activeId||'free'}:${Math.round(elapsed*10)}:${score}`;
   if(fKey!==finishShownKey){
    finishShownKey=fKey;
    const medal=medalMeta(fr.medal??fr.grade);
    const lines=resolveFreerideLines(v.freerideLines);
    const matched=lines.find(l=>l.id===activeId);
    const lineTitle=fr.activeLineName||fr.lineLabel||fr.lineName||fr.title||matched?.label||'珠峰速降挑战';
    const maxKmh=Math.round(fr.maxSpeedKmh??fr.topSpeedKmh??v.descent?.maxSpeedKmh??v.descent?.speedKmh??0);
    const pbScore=Math.round(fr.pbScore??fr.bestScore??fr.pb?.score??score);
    const isPb=Boolean(fr.isNewBest??fr.newPb);
    runSummary.innerHTML=
     '<button type="button" class="sc-rs-close" data-cmd="close-run-summary" aria-label="关闭战绩卡">×</button>'+
     `<div class="sc-rs-head"><span class="sc-rs-medal ${medal.cls}">${medal.label}</span><div><small>${isPb?'刷新个人纪录 NEW PB':'珠峰速降完赛'}</small><h3>${html(lineTitle)}</h3></div></div>`+
     '<div class="sc-rs-grid">'+
      `<div><small>用时</small><strong>${fmtClockSec(elapsed)}</strong></div>`+
      `<div><small>最高速度</small><strong>${maxKmh}<small> km/h</small></strong></div>`+
      `<div><small>Flow 得分</small><strong>${fmt(score)}</strong></div>`+
      `<div><small>个人最佳 PB</small><strong>${fmt(pbScore)}</strong></div>`+
     '</div>'+
     '<div class="sc-rs-actions">'+
      '<button type="button" class="sc-rs-btn is-primary" data-cmd="descent-restart">再来一趟 <small>R</small></button>'+
      '<button type="button" class="sc-rs-btn" data-cmd="expedition-nav">换一条线</button>'+
     '</div>';
    runSummary.hidden=false;
   }
  }else if(!runSummary.hidden){
   runSummary.hidden=true;
  }
 }
 function measureLayout(){
  const rw=root.clientWidth||window.innerWidth,rh=root.clientHeight||window.innerHeight;
  if(rw>0)rootW=rw;
  if(rh>0)rootH=rh;
  const headH=!head.hidden?head.offsetHeight:0;
  const headTop=headH>0?head.offsetTop:0;
  const dhH=!descentHud.hidden?descentHud.offsetHeight:0;
  const dhTop=dhH>0?descentHud.offsetTop:0;
  const baseDhTop=root.classList.contains('is-shell-embedded')?52:12;
  cachedSafeTopOffset=dhH>0&&rw<=700?Math.max(0,Math.round(dhTop-baseDhTop)):0;
  cachedTopSlot=dhH>0?Math.max(92,Math.round(dhTop+dhH+8)):headH>0?Math.max(66,Math.round(headTop+headH+8)):86;
  if(ascActEl&&!ascActEl.hidden&&ascActEl.offsetHeight>0){
   cachedActBottom=Math.max(96,Math.round(ascActEl.offsetTop+ascActEl.offsetHeight+10));
  }
  if(ascRadioEl&&!ascRadioEl.hidden&&ascRadioEl.offsetHeight>0){
   cachedRadioBottom=Math.max(152,Math.round(ascRadioEl.offsetTop+ascRadioEl.offsetHeight+10));
  }
  if(headH>0){
   const val=(headTop+headH+6)+'px';
   if(val!==lastBelowHead){root.style.setProperty('--sc-below-head',val);lastBelowHead=val;}
  }
 }
 const ro=new ResizeObserver(measureLayout);
 ro.observe(root);ro.observe(head);ro.observe(descentHud);
 if(ascActEl)ro.observe(ascActEl);
 if(ascRadioEl)ro.observe(ascRadioEl);
 const caption=v=>v.descentMode==='ski'?'珠峰南坡 · 高山速降滑雪':v.descentMode==='glide'?'珠峰南坡 · 高空滑翔伞飞降':v.testVisit?'测试跳转 · 不计里程':v.phase==='summit'?'抵达峰顶':v.phase==='back'?'沿原路返回大本营':v.phase==='done'?'旅程结束':'珠峰南坡';
 const orderedBuf=[],placedX=[],placedY=[];
 function getPinNode(id,kind){
  let node=pinNodes.get(id);
  if(!node){
   node=document.createElement('div');
   if(kind==='peak'){
    node.className='sc-pin is-peak';
    node.innerHTML='<span class="sc-peak-text"></span><i class="sc-peak-stem" aria-hidden="true"></i>';
    node.hidden=true;
    node._arrow=null;
    node._title=node.firstElementChild;
    node._sub=null;
    node._st={hidden:true,edge:false,docked:false,flip:false,tx:NaN,ty:NaN,rot:NaN,alpha:'',title:'',sub:''};
   }else{
    node.className='sc-pin'+(kind==='destination'?' is-primary':kind==='summit'?' is-summit':'');
    node.innerHTML='<i class="sc-pin-arrow" aria-hidden="true"></i><span class="sc-pin-dot" aria-hidden="true"></span><div class="sc-pin-card"><strong></strong><small></small></div>';
    node.hidden=true;
    node._arrow=node.firstElementChild;
    node._title=node.lastElementChild.firstElementChild;
    node._sub=node.lastElementChild.lastElementChild;
    node._st={hidden:true,edge:false,docked:false,flip:false,tx:NaN,ty:NaN,rot:NaN,alpha:'',title:'',sub:''};
   }
   sightlineLayer.append(node);
   pinNodes.set(id,node);
  }
  return node;
 }
 function hidePin(node){
  const st=node._st;
  if(!st.hidden){node.hidden=true;st.hidden=true;}
 }
 function updateSightlines(stateOpt,nowMs){
  const c=sceneRef?.();
  if(!c||now()!=='walking'){
   if(!sightlineLayer.hidden)sightlineLayer.hidden=true;
   if(!speedLines.hidden)speedLines.hidden=true;
   return;
  }
  // Drive 60 FPS Cadence Rhythm Dot smoothly every rAF frame (decoupled from 220ms HUD throttle!)
  const quickCadence=stateOpt?.ascent?.cadence;
  if(quickCadence&&Number.isFinite(quickCadence.beatPhase)){
   ascentHud.tickBeat(quickCadence.beatPhase,quickCadence.sweetSpot);
  }
  const isRafCall=Number.isFinite(nowMs);
  const tNow=isRafCall?nowMs:performance.now();
  const dtSight=tNow-lastSightlineMs;
  if(isRafCall&&!stateOpt&&!c.sightlineState&&lastSightlineDm==='walk'&&dtSight>=0&&dtSight<32)return;
  const v=stateOpt||(c.sightlineState?c.sightlineState():c.status());
  if(!v)return;
  if(!quickCadence&&v.ascent?.cadence&&Number.isFinite(v.ascent.cadence.beatPhase)){
   ascentHud.tickBeat(v.ascent.cadence.beatPhase,v.ascent.cadence.sweetSpot);
  }
  if(v.flyoverActive||v.ascent?.flyover?.active){
   ascentHud.refresh(v);
   if(!sightlineLayer.hidden)sightlineLayer.hidden=true;
   if(!speedLines.hidden)speedLines.hidden=true;
   return;
  }
  const dm=v.descentMode||'walk';
  const gaze=Boolean(v.gazeMode);
  lastSightlineDm=dm;
  if(isRafCall&&!v.journey&&dm==='walk'&&!gaze&&dtSight>=0&&dtSight<32)return;
  lastSightlineMs=tNow;

  // Dynamic GPU-composited peripheral wind speed streaks (ski 50->120 km/h, glide 72+ km/h + Proximity Rush)
  const speedKmh=v.descent?.speedKmh??v.speedKmh??0;
  const airspeedKmh=v.descent?.airspeedKmh??v.airspeedKmh??0;
  const kmh=dm==='ski'?speedKmh:dm==='glide'?Math.max(airspeedKmh,speedKmh):0;
  const proxFrac=dm==='glide'?(v.descent?.proximityFrac??v.proximityFrac??0):0;
  const boostFrac=v.descent?.boostFrac??v.boostFrac??0;
  const speedFrac=dm==='ski'?Math.max(0,Math.min(1,(kmh-50)/70)):Math.max(0,Math.min(1,(kmh-72)/58));
  const streakBase=(gaze||v.panoramaMode)?0:Math.max(
   speedFrac,
   proxFrac*0.82,
   boostFrac*0.50
  );
  const proxActive=!gaze&&!v.panoramaMode&&proxFrac>0.16;
  if(proxActive!==lastProxOn){
   lastProxOn=proxActive;
   speedLines.classList.toggle('is-proximity',proxActive);
  }
  if(streakBase<=0.02){
   if(!speedLines.hidden){speedLines.hidden=true;speedLines.classList.remove('is-active');}
  }else{
   if(speedLines.hidden){speedLines.hidden=false;speedLines.classList.add('is-active');}
   const maxOp=v.fpv?0.72:0.55;
   const nextOp=Math.min(proxActive?0.88:maxOp,streakBase*maxOp+(proxActive?0.18:0)).toFixed(3);
   if(nextOp!==lastSpeedLinesOpacity){speedLines.style.opacity=nextOp;lastSpeedLinesOpacity=nextOp;}
  }

  if(!pinsEnabled||(gaze&&gazeClean)||(v.zoom||0)>9000||v.ascent?.openingTitle?.active||v.ascent?.crest?.active){if(!sightlineLayer.hidden)sightlineLayer.hidden=true;return;}
  const w=rootW,h=rootH;
  const list=c.projectLandmarks?.(w,h);
  if(!list||!list.length){if(!sightlineLayer.hidden)sightlineLayer.hidden=true;return;}
  if(sightlineLayer.hidden)sightlineLayer.hidden=false;
  const seenIds=new Set();
  const isDesktop=w>700;
  const descending=dm==='ski'||dm==='glide'||v.phase==='summit'||v.phase==='back';
  const radioVisible=Boolean(ascRadioEl&&!ascRadioEl.hidden);
  const actVisible=Boolean(ascActEl&&!ascActEl.hidden);
  const mobileWalkClearY=radioVisible
   ?Math.max(176+cachedSafeTopOffset,cachedRadioBottom)
   :actVisible
    ?Math.max(122+cachedSafeTopOffset,cachedActBottom)
    :Math.max(cachedTopSlot,116+cachedSafeTopOffset);
  const embeddedShell=root.classList.contains('is-shell-embedded');
  let flowBottomClear=0;
  if(flowHud&&!flowHud.hidden){
   const fr=flowHud.getBoundingClientRect(),rr=root.getBoundingClientRect();
   if(fr.height>4)flowBottomClear=Math.ceil(fr.bottom-rr.top+12);
  }
  const mobileFlowClearY=dm==='walk'
   ?mobileWalkClearY
   :Math.max(cachedTopSlot,(embeddedShell?170:114)+cachedSafeTopOffset,flowBottomClear);
  const desktopRailBottom=74;
  const mobileRailBottom=62;
  const topCenterClearY=descending?96:86;
  orderedBuf.length=list.length;
  for(let i=0;i<list.length;i++)orderedBuf[i]=list[i];
  orderedBuf.sort((a,b)=>(a.priority||9)-(b.priority||9));
  let placedCount=0;
  for(let idx=0;idx<orderedBuf.length;idx++){
   const lm=orderedBuf[idx];
   seenIds.add(lm.id);
   const node=getPinNode(lm.id,lm.kind);
   if(lm.kind==='peak'){
    let show=lm.onScreen&&lm.distM>1200;
    const px=lm.sx,py=lm.sy;
    if(show&&!gaze){
     // Keep distant peak labels off the climber silhouette center-band and Flow/Act ribbons
     if(!v.fpv&&Math.abs(px-w*0.5)<75&&py>h*0.48&&py<h*0.86)show=false;
     else if(isDesktop){
      if((px>w-96&&py<desktopRailBottom)||(px<260&&py<92)||(Math.abs(px-w*0.5)<250&&py<topCenterClearY)||(py>h-138))show=false;
     }else{
      if((px>w-68&&py<mobileRailBottom)||py<((descending||dm==='walk')?mobileFlowClearY:86)||py>h-138)show=false;
     }
    }else if(show&&gaze){
     if(py<24||py>h-96||px<24||px>w-24)show=false;
    }
    if(show){
     for(let i=0;i<placedCount;i++){
      if(Math.abs(placedX[i]-px)<112&&Math.abs(placedY[i]-py)<30){show=false;break;}
     }
    }
    if(!show){hidePin(node);continue;}
    placedX[placedCount]=px;placedY[placedCount]=py;placedCount++;
    const prev=node._st;
    if(prev.hidden){node.hidden=false;prev.hidden=false;}
    if(!(Math.abs(px-prev.tx)<0.4&&Math.abs(py-prev.ty)<0.4)){
     const rx=Math.round(px*10)/10,ry=Math.round(py*10)/10;
     node.style.transform=`translate3d(${rx}px,${ry}px,0) translate(-50%,-100%)`;
     prev.tx=rx;prev.ty=ry;
    }
    const baseName=lm.label||String(lm.short||'').replace(/\s*[\d,]+\s*m$/i,'');
    const wantTitle=`${baseName} · ${fmt(lm.elev)}m`;
    if(prev.title!==wantTitle){node._title.textContent=wantTitle;prev.title=wantTitle;}
    const alpha=gaze?'0.92':'0.76';
    if(prev.alpha!==alpha){node.style.opacity=alpha;prev.alpha=alpha;}
    continue;
   }

   let show=false;
   if(lm.id==='base'){
    show=lm.distM>210&&(lm.onScreen||(descending&&!gaze));
   }else if(lm.id==='summit'){
    show=lm.onScreen&&(!descending||gaze)&&lm.distM>140&&(v.altM||0)<8620;
   }else{
    show=lm.onScreen&&lm.distM>220&&lm.distM<9200&&(!descending||gaze||lm.deltaAltM<140);
   }
   if(!show){hidePin(node);continue;}

   let px=lm.onScreen?lm.sx:lm.edgeX;
   let py=lm.onScreen?lm.sy:lm.edgeY;
   let flip=false;
   let docked=false;
   let heroDim=1;
   let heroNudgedRight=false;
   let heroFlipLeft=false;
   if(lm.onScreen&&lm.kind==='camp'&&!v.fpv&&dm!=='walk'&&!gaze){
    const heroCx=w*0.5;
    const smooth01=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
    const vy=smooth01(h*0.47,h*0.52,py)*(1-smooth01(h*0.86,h*0.91,py));
    if(vy>0.001){
     const dx=px-heroCx;
     const cardNeed=isDesktop?136:92;
     if(dx>-78&&dx<88){
      const targetRight=heroCx+88;
      if(targetRight+cardNeed<=w-10){
       px=px+(targetRight-px)*vy;
       if(vy>0.15)heroNudgedRight=true;
      }else{
       heroDim=1-0.65*vy;
      }
     }else if(dx<=-78&&dx>-(78+cardNeed)&&px-cardNeed>10){
      heroFlipLeft=true;
     }
    }
   }

   if(isDesktop){
    if(lm.onScreen){
     if(!gaze){
      flip=heroNudgedRight?false:(heroFlipLeft||px>w-180||(py<desktopRailBottom&&px>w-230));
      const pinW=136;
      const cardLeft=flip?px+7-pinW:px-7;
      const cardRight=flip?px+7:px-7+pinW;
      const cardTop=py-16;
      const hitsRightRail=(px>w-96&&py<desktopRailBottom)||(cardRight>w-96&&cardTop<desktopRailBottom);
      const hitsTopLeft=(px<260&&py<92)||(cardLeft<260&&cardTop<92);
      const hitsTopCenter=(Math.abs(px-w*0.5)<250&&py<topCenterClearY)||(cardRight>w*0.5-250&&cardLeft<w*0.5+250&&cardTop<topCenterClearY);
      if(hitsRightRail||hitsTopLeft||hitsTopCenter){hidePin(node);continue;}
     }else{
      flip=px>w-165;
     }
    }else{
     if(py<desktopRailBottom&&px>w-100)px=w-104;
     if(px<260&&py<104)py=104;
     if(Math.abs(px-w*0.5)<250&&py<topCenterClearY+10)py=topCenterClearY+10;
     flip=px>w-180||(py<desktopRailBottom&&px>w-230);
    }
   }else{
    if(!lm.onScreen&&lm.id==='base'){
     px=12;
     py=(descending||dm==='walk')?mobileFlowClearY:cachedTopSlot;
     flip=false;
     docked=true;
    }else{
     if(lm.onScreen&&!gaze){
      if((px>w-68&&py<mobileRailBottom)||py>h-138||py<((descending||dm==='walk')?mobileFlowClearY:86)){hidePin(node);continue;}
     }
     flip=heroNudgedRight?false:(heroFlipLeft||px>w-Math.min(185,w*0.44));
     if(lm.onScreen&&!gaze&&!flip&&!heroNudgedRight&&px+108>w-68&&py<mobileRailBottom){flip=true;}
    }
   }

   const boxW=112,boxH=34;
   let overlaps=false;
   for(let i=0;i<placedCount;i++){
    if(Math.abs(placedX[i]-px)<boxW&&Math.abs(placedY[i]-py)<boxH){overlaps=true;break;}
   }
   if(overlaps&&lm.id!=='base'){hidePin(node);continue;}
   placedX[placedCount]=px;placedY[placedCount]=py;placedCount++;

   const prev=node._st;
   const isEdge=!lm.onScreen;
   if(prev.hidden){node.hidden=false;prev.hidden=false;}
   if(prev.edge!==isEdge){node.classList.toggle('is-edge',isEdge);prev.edge=isEdge;}
   if(prev.docked!==docked){node.classList.toggle('is-docked',docked);prev.docked=docked;}
   const flipChanged=prev.flip!==flip;
   if(flipChanged){node.classList.toggle('is-flip',flip);prev.flip=flip;}
   if(flipChanged||!(Math.abs(px-prev.tx)<0.4&&Math.abs(py-prev.ty)<0.4)){
    const rx=Math.round(px*10)/10,ry=Math.round(py*10)/10;
    node.style.transform=flip?`translate3d(${rx}px,${ry}px,0) translateX(-100%)`:`translate3d(${rx}px,${ry}px,0)`;
    prev.tx=rx;prev.ty=ry;
   }
   if(isEdge&&node._arrow){
    const rot=Math.round(lm.edgeAngleDeg*10)/10;
    if(!(Math.abs(rot-prev.rot)<0.4)){
     node._arrow.style.transform=`rotate(${rot}deg)`;
     prev.rot=rot;
    }
   }
   const distText=formatRouteDistance(lm.distM);
   const dropStr=lm.deltaAltM<-60?` · ↓${fmt(-lm.deltaAltM)}m`:lm.deltaAltM>60?` · ↑${fmt(lm.deltaAltM)}m`:'';
   const wantTitle=lm.id==='base'?(lm.onScreen?'大本营 EBC':'大本营方向'):lm.short;
   const wantSub=distText+dropStr;
   if(prev.title!==wantTitle){node._title.textContent=wantTitle;prev.title=wantTitle;}
   if(node._sub&&prev.sub!==wantSub){node._sub.textContent=wantSub;prev.sub=wantSub;}
   const baseAlpha=lm.id==='base'?Math.min(1,0.58+0.42*Math.min(1,lm.distM/700)):Math.min(0.88,0.45+0.43*Math.min(1,lm.distM/1100));
   const alpha=(heroDim<1?Math.min(baseAlpha,heroDim):baseAlpha).toFixed(2);
   if(prev.alpha!==alpha){node.style.opacity=alpha;prev.alpha=alpha;}
  }
  for(const [id,node] of pinNodes){
   if(!seenIds.has(id))hidePin(node);
  }
 }
 function togglePins(){
  pinsEnabled=!pinsEnabled;
  gazePinsBtn.classList.toggle('is-on',pinsEnabled);
  gazePinsBtn.textContent=pinsEnabled?'地标 · 开':'地标 · 关';
  updateSightlines();
  return pinsEnabled;
 }
 function renderDescentHud(v){
  const dm=v.descentMode||'walk',d=v.descent;
  if(!d||(dm!=='ski'&&dm!=='glide')||v.gazeMode){descentHud.hidden=true;return;}
  let markup='';
  if(dm==='ski'){
   const spinDeg=Math.round(Math.abs(d.airSpinDeg||0));
   const crashTag=d.crashReason==='rock'?'撞岩失控'
    :d.crashReason==='serac'?'撞冰失控'
    :d.crashReason==='cliff'?'撞壁失控'
    :d.crashReason==='drop'?'高空重摔'
    :d.crashReason==='spin'?'侧落失控'
    :d.crashReason==='tent'?'撞营失控':'失衡恢复';
   const airTag=!d.grounded&&d.highDropRisk
    ?`<em class="sc-dh-tag is-warn">高空 ${d.aglM||0}m · 按 E 展翼</em>`
    :!d.grounded&&d.airTime>0.14
    ?(d.airGrab?'<em class="sc-dh-tag is-epic">空中抓板</em>':spinDeg>=140?`<em class="sc-dh-tag is-epic">${spinDeg}° 回转</em>`:'<em class="sc-dh-tag is-accent">腾空跃起</em>')
    :d.tumbling?`<em class="sc-dh-tag is-warn">${crashTag}</em>`
    :(d.boostFrac||0)>0.22?'<em class="sc-dh-tag is-epic">弹射加速</em>'
    :(d.jumpCharge||0)>0.15?'<em class="sc-dh-tag is-accent">蓄力起跳</em>'
    :d.braking?'<em class="sc-dh-tag is-accent">刹雪减速</em>'
    :d.tuck>0.45?'<em class="sc-dh-tag">抱团俯冲</em>'
    :Math.abs(d.edge)>0.35?'<em class="sc-dh-tag">压刃刻滑</em>':'<em class="sc-dh-tag">自由滑行</em>';
   const distTail=pinsEnabled?'':` · 距大本营 ${formatRouteDistance(d.distToBaseM)}`;
   markup=`<div class="sc-dh-row"><strong class="sc-dh-speed">${Math.round(d.speedKmh||0)}<small>km/h</small></strong>${airTag}</div>`+
    `<div class="sc-dh-sub">${fmt(v.altM)} m · ${Math.round(d.slopeDeg||0)}°${distTail}</div>`;
  }else{
   const phaseTag=d.phase==='launch'?'<em class="sc-dh-tag is-accent">充气助跑</em>'
    :(d.proximityFrac||0)>0.20?'<em class="sc-dh-tag is-epic">贴脊极速</em>'
    :d.diving?'<em class="sc-dh-tag is-accent">极速俯冲</em>'
    :d.inCloudDeck?'<em class="sc-dh-tag is-cloud">穿云滑翔</em>'
    :d.thermalName?'<em class="sc-dh-tag is-accent">上升气流</em>'
    :d.phase==='flare'?'<em class="sc-dh-tag is-accent">低空进近</em>':'<em class="sc-dh-tag">自由滑翔</em>';
   const distTail=pinsEnabled?'':` · 距大本营 ${formatRouteDistance(d.distToBaseM)}`;
   markup=`<div class="sc-dh-row"><strong class="sc-dh-speed">${Math.round(d.airspeedKmh??d.speedKmh??0)}<small>km/h</small></strong>${phaseTag}</div>`+
    `<div class="sc-dh-sub">${fmt(v.altM)} m · 离地 ${fmt(d.aglM||0)} m${distTail}</div>`;
  }
  if(markup!==lastDescentHud){descentHud.innerHTML=markup;lastDescentHud=markup;}
  descentHud.hidden=false;
 }
 function renderDescentDock(v,walk){
  const isSummit=v.phase==='summit'||v.journey?.phase==='summit';
  const show=walk&&!v.gazeMode&&!v.flyoverActive&&v.canLaunchDescent&&isSummit&&!ascentHud.isModalOpen();
  if(!show){descentDock.hidden=true;return;}
  const key='summit';
  descentDock.dataset.flagPlanted=v.ascent?.flagPlanted?'true':'false';
  if(key!==lastDockKey){
   lastDockKey=key;
   descentDock.dataset.scope=key;
   descentDock.innerHTML=
    '<span class="sc-dock-eyebrow">8,848.86 m · 世界之巅</span>'+
    '<div class="sc-dock-row">'+
     `<button type="button" class="sc-dock-btn is-primary" data-cmd="start-glide">${glideIcon}<span>滑翔伞飞降</span></button>`+
     `<button type="button" class="sc-dock-btn is-release" data-cmd="start-ski">${skiIcon}<span>滑雪速降</span></button>`+
    '</div>'+
    '<div class="sc-dock-links">'+
     '<button type="button" class="sc-dock-link" data-cmd="ascent-open-flag">刻下旗语</button>'+
     '<span class="sc-dock-dot" aria-hidden="true">·</span>'+
     '<button type="button" class="sc-dock-link" data-cmd="ascent-open-expedition-card">纪念海报</button>'+
    '</div>';
  }
  descentDock.hidden=false;
 }
 function renderDescentActions(v,walk){
  const dm=v.descentMode||'walk';
  const show=walk&&!v.gazeMode&&!v.flyoverActive&&(dm==='ski'||dm==='glide');
  if(!show){descentActions.hidden=true;return;}
  if(dm!==lastActionKey){
   lastActionKey=dm;
   if(dm==='ski'){
    descentActions.innerHTML=
     `<button type="button" class="sc-da-air" data-cmd="start-glide" hidden>${glideIcon}<span>展翼滑翔</span></button>`+
     '<div class="sc-da-pads">'+
      '<button type="button" class="sc-da-btn" data-cmd="descent-tuck"><span>按住俯冲</span></button>'+
      '<button type="button" class="sc-da-btn" data-cmd="descent-jump"><span>起跳</span></button>'+
     '</div>';
   }else{
    descentActions.innerHTML=
     '<div class="sc-da-pads">'+
      '<button type="button" class="sc-da-btn" data-cmd="descent-dive"><span>按住俯冲</span></button>'+
      '<button type="button" class="sc-da-btn" data-cmd="descent-flare"><span>拉刹</span></button>'+
     '</div>';
   }
  }
  if(dm==='ski'){
   const airBtn=descentActions.querySelector('.sc-da-air');
   const d=v.descent;
   const showAir=Boolean(d&&!d.grounded&&(d.airTime||0)>0.16);
   if(airBtn&&airBtn.hidden===showAir)airBtn.hidden=!showAir;
  }
  descentActions.hidden=false;
 }
 function syncUnifiedWaypoint(v,walk,fly){
  if(!courseEl||!courseGoalEl)return;
  const asc=v.ascent;
  if(asc&&asc.mode!=='realistic'){courseEl.hidden=true;return;}
  const a=v.journey,dm=v.descentMode||'walk';
  const active=walk&&!v.gazeMode&&!fly&&dm==='walk'&&(a.phase==='out'||a.phase==='back')&&!asc?.summitReached;
  if(!active){courseEl.hidden=true;return;}
  const wide=(v.zoom||0)>=240;
  courseEl.hidden=wide;
  courseEl.disabled=Boolean(a.campPath?.waiting);
  if(wide)return;
  let label='';
  if(a.campPath?.waiting){
   label=a.goal||'沿线前行';
  }else{
   label=`${a.goal||''} ${a.campPath?.complete===false?'约 ':''}${formatRouteDistance(a.leftM||0)}`;
  }
  if(courseGoalEl.textContent!==label)courseGoalEl.textContent=label;
 }
 function refresh(v){
  const a=v.journey;if(!a)return;const walk=now()==='walking';const dm=v.descentMode||'walk';
  const fly=Boolean(v.flyoverActive||v.ascent?.flyover?.active);
  root.dataset.journeyPhase=a.phase;
  root.dataset.descentMode=dm;
  root.dataset.ascentMode=v.ascent?.mode||'';
  root.dataset.fpv=v.fpv?'true':'false';
  root.toggleAttribute('data-at-ice-steps',dm==='walk'&&!!a.footing&&!a.primary);
  syncGazeControls(v);
  if(pauseBtn)pauseBtn.hidden=a.phase==='done';
  const altRead=a.phase==='summit'?'8,848.86 m':`${fmt(v.altM)} m`;
  const placeEl=qs('[data-read="place"]');if(placeEl)placeEl.textContent=caption(v);
  const h1El=qs('h1');if(h1El)h1El.textContent=dm==='ski'?'高山速降滑雪':dm==='glide'?'高空滑翔伞飞降':`${a.name} · ${altRead}`;
  const fixEl=qs('[data-read="fix"]');if(fixEl)fixEl.textContent=`${clock(v.time)} · ${Math.round(a.env.temperature)}°`;
  if(v.lightingMood?.label)lastMoodLabel=v.lightingMood.label;
  if(v.weather?.label)lastWeatherLabel=v.weather.label;
  if(v.quality?.label)lastQualityLabel=v.quality.label;
  lastPanoOn=Boolean(v.panoramaMode);
  panoExitBtn.hidden=!walk||!lastPanoOn||Boolean(v.gazeMode)||fly;
  // Capture commemorative Summit photo once on arrival so post-descent poster always shows the Summit!
  if(walk&&!v.gazeMode&&!fly&&!summitPhotoCaptured&&(a.phase==='summit'||v.ascent?.summitReached)){
   summitPhotoCaptured=true;
   setTimeout(()=>{if(now()==='walking')captureLivePosterPhoto(true);},450);
  }
  const fv=walk&&!v.gazeMode&&!fly?(v.weather?.frostVignette??0):0;
  const hideFrost=fv<=0.01;
  if(frostVignette.hidden!==hideFrost)frostVignette.hidden=hideFrost;
  if(!hideFrost){
   const nextFrost=fv.toFixed(3);
   if(nextFrost!==lastFrostOpacity){frostVignette.style.opacity=nextFrost;lastFrostOpacity=nextFrost;}
  }
  if(walk&&!v.gazeMode&&!fly)instrument.render(sceneRef().mapData,v);
  // Keep unified waypoint hidden in curated 5-Act Everest journey
  syncUnifiedWaypoint(v,walk,fly);
  const b=a.body,st=pct(b.stamina),co=pct(b.cold);
  const gHtml=(a.phase==='done'||dm!=='walk')?'':gaugeFor(b,st,co);
  if(gHtml!==lastGauge){gaugeBox.innerHTML=gHtml;lastGauge=gHtml;}
  gaugeBox.hidden=!gHtml;
  renderDescentDock(v,walk);
  const dockOpen=!descentDock.hidden;
  const hideTaskForBaseCampKit=a.primary?.key==='camp-kit';
  task.hidden=!walk||v.gazeMode||fly||dm!=='walk'||!a.primary||dockOpen||hideTaskForBaseCampKit;
  if(a.primary&&dm==='walk'&&!hideTaskForBaseCampKit){
   task.dataset.intent=a.primary.key;
   paintAction(task,a.primary.key,a.primary.label,a.primary.short);
   const existingKbd=task.querySelector('.sc-task-kbd');
   if(a.primary.key==='secure'){
    if(!existingKbd){const kbd=document.createElement('kbd');kbd.className='sc-task-kbd';kbd.setAttribute('aria-hidden','true');kbd.textContent='Enter';task.append(kbd);}
   }else if(existingKbd){
    existingKbd.remove();
   }
  }
  // Fix Desktop mobile-joystick copy leaks on BOTH .sc-cue AND .cwm-teach!
  const adaptedCue=adaptCopyForDevice(a.cue||'');
  if(lastCue!==adaptedCue){hint.textContent=adaptedCue;lastCue=adaptedCue;}
  hint.hidden=!walk||v.gazeMode||fly||dm!=='walk'||!adaptedCue||a.phase==='summit'||dockOpen;
  if(isDesktopPointer()&&teachEl&&!teachEl.hidden&&/推杆|横推/.test(teachEl.textContent||'')){
   teachEl.textContent=adaptCopyForDevice(teachEl.textContent);
  }
  qs('.cwm-foot').hidden=!walk||v.gazeMode||fly||(dm==='walk'&&(a.phase==='summit'||a.phase==='done'));
  if(walk&&!fly)renderDescentHud(v);else descentHud.hidden=true;
  renderFlowAndSummary(v,walk&&!fly);
  renderDescentActions(v,walk);
  field.refresh(v);
  const fieldVerb=qs('.sc-field-tools .sc-action-verb');
  if(fieldVerb&&fieldVerb.textContent==='看接头')fieldVerb.textContent='看梯桥';
  ascentHud.refresh(v);
 }
 function gaugeFor(b,st,co){
  const onO2=Boolean(b.onOxygen);
  const o2Pct=pct((b.oxygenL||0)/Math.max(1,b.capacityL||1)*100);
  if(st>38&&co<65&&(!onO2||o2Pct>28))return '';
  if(onO2&&o2Pct<=28)return gauge('供氧',o2Pct,b.oxygenL>0?oxygenWalkMinutes(b.oxygenL)+' 分钟':'已用尽',o2Pct<=12?'is-warn':'is-o2');
  if(co>=65)return gauge('受冷',co,co>=82?'失温风险':'偏冷','is-cold');
  return gauge('体力',st,st<=18?'力竭':'偏低',st<=18?'is-warn':'is-low');
 }
 function saveRecord(){if(recordOk||s().testVisit)return;const rec=sceneRef().result();if(rec){const ok=record?.(rec);recordOk=ok!==false;if(!recordOk)announce('经历未能写入；保留当前记录，可再次打开回顾。');}}
 function result(){
  const v=s(),a=v.journey;saveRecord();panelName='result';const title=a.reason==='cold'?'因严重受冷，队伍已接应':a.outcome==='assisted'?'队伍已接应':a.outcome==='complete'?'回到大本营':'下撤回到大本营';
  const detail=(a.summit?'到过珠峰顶峰':'这次没有登顶')+' · '+(v.distanceM/1000).toFixed(2)+' km';
  changePanel('<section class="cwm-menu sc-v3-sheet"><span>'+caption(v)+'</span><h2>'+title+'</h2><p>'+detail+'</p>'+cmd((v.testVisit?'回到正式步行':(returnLabel||'返回世界'))+' '+arrow,v.testVisit?'unvisit':'return-world','cwm-main')+'</section>');
 }
 const v3Ico={
  compass:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8"/></svg>',
  book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>',
  camera:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>',
  poster:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 15l3-3 2 2 3-4"/></svg>',
  map:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>',
  shirt:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>',
  sun:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>',
  cloud:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>',
  spark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>',
  pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z"/><circle cx="12" cy="11" r="2"/></svg>',
  eye:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
  retry:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
 };
 let activeChapterTab='acts';
 function chapterPanel(tabOverride){
  const v=s(),a=v.journey;panelName='chapters';
  if(tabOverride==='acts'||tabOverride==='descent')activeChapterTab=tabOverride;
  const dm=v.descentMode||'walk';
  const altNow=Number(v.altM)||5256;
  const curActId=dm==='walk'
   ? (v.ascent?.act?.id||'')
   : (altNow>=8250?'act5':altNow>=7400?'act4':altNow>=6620?'act3':altNow>=6000?'act2':altNow>=5520?'act1b':'act1a');
  const lines=resolveFreerideLines(v.freerideLines);
  const pbs=v.freeride?.personalBests||v.freeride?.pbs||null;
  const lineCards=lines.map(ln=>{
   const pb=pbs?.[ln.id];
   const bestPts=Math.round(pb?.bestScore??pb?.score??0);
   const rawMedal=pb?.medal??pb?.grade??'';
   const mm=rawMedal?medalMeta(rawMedal):null;
   let pbHtml='';
   if(bestPts>0){
    const pbCls=(mm&&mm.cls!=='is-clear')?mm.cls:'is-pb';
    const pbText=(mm&&mm.cls!=='is-clear')?`${mm.label} · ${fmt(bestPts)}`:`最佳 ${fmt(bestPts)}`;
    pbHtml=`<em class="sc-line-pb ${pbCls}">${pbText}</em>`;
   }
   const icon=ln.mode==='glide'?glideIcon:skiIcon;
   return `<button type="button" class="sc-line-card is-${ln.mode}" data-cmd="start-freeride" data-line="${html(ln.id)}">${icon}<div class="sc-line-body"><div class="sc-line-meta"><small>${html(ln.tag)}</small>${pbHtml}</div><strong>${html(ln.label)}</strong><span>${html(ln.subtitle)}</span></div></button>`;
  }).join('');
  const actCards=ASCENT_CHAPTERS.map(ch=>`<button type="button" class="sc-act-card${ch.id===curActId?' is-current':''}" data-cmd="ascent-jump-act" data-act="${ch.id}"><small>${ch.tag}</small><strong>${ch.label}</strong><span>${ch.elev}</span></button>`).join('');
  const isActs=activeChapterTab==='acts';
  const bodyHtml=isActs
   ? '<div class="sc-act-section">'+
      '<div class="sc-act-grid" role="group" aria-label="五幕攀登章节">'+actCards+'</div>'+
      '<button type="button" class="sc-stop-card sc-summit-shortcut" data-cmd="jump-stop" data-stop="summit"><div><strong>直达世界之巅 · 8,848.86 m</strong><small class="sc-sandbox-note">跳过逐幕攀登，直接站上珠峰顶峰</small></div><span>8,848.86 m</span></button>'+
     '</div>'
   : '<div class="sc-sandbox-section">'+
      '<div class="sc-descent-hero">'+
       '<button type="button" class="sc-hero-card" data-cmd="jump-stop" data-stop="glide">'+glideIcon+'<div><strong>山顶自由滑翔伞</strong><span>8,848m 迎风穿云飞降</span></div></button>'+
       '<button type="button" class="sc-hero-card" data-cmd="jump-stop" data-stop="ski">'+skiIcon+'<div><strong>山顶自由滑雪</strong><span>8,848m 自由刻滑粉雪</span></div></button>'+
      '</div>'+
      '<span class="sc-section-label">精选极限挑战线</span>'+
      '<div class="sc-line-grid" role="group" aria-label="精选速降挑战线">'+lineCards+'</div>'+
     '</div>';
  changePanel('<section class="cwm-menu sc-chapter-sheet">'+
   '<button type="button" class="sc-sheet-close" data-cmd="resume" aria-label="关闭菜单">×</button>'+
   '<span>珠峰南坡 · 5,256 → 8,848 m</span><h2>远征与速降</h2><p>当前位置：'+html(a.name)+' · '+fmt(v.altM)+' m</p>'+
   '<div class="sc-v3-tabs" role="tablist" aria-label="切换章节或速降">'+
    `<button type="button" class="sc-v3-tab${isActs?' is-active':''}" data-cmd="chapter-tab" data-tab="acts" role="tab" aria-selected="${isActs}">五幕远征</button>`+
    `<button type="button" class="sc-v3-tab${!isActs?' is-active':''}" data-cmd="chapter-tab" data-tab="descent" role="tab" aria-selected="${!isActs}">极限速降</button>`+
   '</div>'+
   bodyHtml+
   '<div class="sc-elt">'+cmd(symbol('atlas')+'全程路线图','route-map','cwm-quiet')+cmd('远征纪念海报','ascent-open-expedition-card','cwm-quiet')+'</div>'+
   cmd('继续现场体验 '+arrow,'resume','cwm-main')+'</section>');
  qs('.sc-chapter-sheet .cwm-main')?.focus({preventScroll:true});
 }
 function paused(){
  const v=s(),a=v.journey;panelName='pause';if(a.phase==='done'){result();return;}
  if(v.lightingMood?.label)lastMoodLabel=v.lightingMood.label;
  if(v.weather?.label)lastWeatherLabel=v.weather.label;
  if(v.quality?.label)lastQualityLabel=v.quality.label;
  lastPanoOn=Boolean(v.panoramaMode);
  const dm=v.descentMode||'walk';
  const inDescent=dm==='ski'||dm==='glide';
  const fpv=Boolean(v.fpv);
  const desktop=isDesktopPointer();
  const wCount=v.ascent?.counts?.wondersDiscovered??0;
  const wTotal=v.ascent?.counts?.totalWonders??26;
  const row=(icon,label,val,cmdName,cls='')=>`<button type="button" class="sc-list-row${cls?' '+cls:''}" data-cmd="${cmdName}"><span class="sc-list-left">${icon}<span>${label}</span></span><span class="sc-list-val">${val}</span></button>`;
  const descentStrip=inDescent
   ? '<div class="sc-pause-section" role="group" aria-label="速降快捷操控">'+
      '<span class="sc-section-label">'+(dm==='ski'?'高山滑雪':'翼伞飞降')+'</span>'+
      '<div class="sc-list-group">'+
       row(v3Ico.retry,'瞬时重开',desktop?'R':'重开','descent-restart','is-accent')+
       row(v3Ico.eye,fpv?'切换第三人称':'GoPro 第一人称',fpv?'第一人称':'追尾','toggle-fpv',fpv?'is-on':'')+
       row(dm==='ski'?glideIcon:skiIcon,dm==='ski'?'切换滑翔伞飞降':'切换高山滑雪','直达',dm==='ski'?'start-glide':'start-ski')+
       row(v3Ico.compass,dm==='ski'?'收板步行':'收伞步行','返回步行','dismount')+
      '</div>'+
     '</div>'
   : (v.canLaunchDescent&&a.phase!=='summit'&&v.phase!=='summit')
     ? '<div class="sc-pause-section" role="group" aria-label="此处直接速降">'+
        '<span class="sc-section-label">此处直接速降 · '+fmt(v.altM)+' m</span>'+
        '<div class="sc-list-group">'+
         row(glideIcon,'滑翔伞起飞','御风','start-glide','is-accent')+
         row(skiIcon,'此处滑雪','粉雪','start-ski')+
        '</div>'+
       '</div>'
     : '';
  const hotkeyLegend=dm==='ski'
   ? 'AD 刻滑 · W 俯冲 · S 刹车 · Space 起跳 · 空中 E 展翼 · V 视角 · R 重开 · N 换曲'
   : dm==='glide'
     ? 'AD 盘旋 · W 俯冲 · S/Space 拉刹 · V 视角 · R 重开 · N 换曲'
     : 'WASD 漫步 · Q 引路风 · E 探索 · J 风物志 · O 观景 · V 视角 · N 换曲';
  changePanel('<section class="cwm-menu sc-pause-sheet">'+
   '<button type="button" class="sc-sheet-close" data-cmd="resume" aria-label="关闭菜单">×</button>'+
   '<span>'+caption(v)+'</span><h2>在这里停一会儿</h2><p>'+html(a.name)+' · '+fmt(v.altM)+' m · '+clock(v.time)+'</p>'+
   cmd('继续旅程 '+arrow,'resume','cwm-main')+
   descentStrip+
   '<div class="sc-pause-section" role="group" aria-label="探索与记录">'+
    '<span class="sc-section-label">探索与记录</span>'+
    '<div class="sc-list-group">'+
     row(v3Ico.compass,'五幕章节与极限速降','切换 ›','expedition-nav','is-accent')+
     row(v3Ico.book,'珠峰南坡风物志',`${wCount} / ${wTotal} ›`,'ascent-open-journal')+
     row(v3Ico.camera,'观景拍照模式',desktop?'O ›':'进入 ›','toggle-gaze')+
     row(v3Ico.poster,'远征纪念海报','查看 ›','ascent-open-expedition-card')+
     row(v3Ico.map,'全程路线图','15.5 km ›','route-map')+
     row(v3Ico.shirt,'更换远征装备','穿搭 ›','open-wardrobe')+
    '</div>'+
   '</div>'+
   '<div class="sc-pause-section" role="group" aria-label="画面与环境">'+
    '<span class="sc-section-label">画面与环境</span>'+
    '<div class="sc-list-group">'+
     row(v3Ico.sun,'光影氛围',html(lastMoodLabel),'cycle-mood')+
     row(v3Ico.cloud,'实时天气',html(lastWeatherLabel),'cycle-weather')+
     row(v3Ico.spark,'画质档位',html(lastQualityLabel),'cycle-quality')+
     row(v3Ico.pin,'远景地标指引',pinsEnabled?'开':'关','toggle-pins',pinsEnabled?'is-on':'')+
     row(v3Ico.eye,'高空全景视角',lastPanoOn?'全景中':'近景','toggle-panorama',lastPanoOn?'is-on':'')+
     switchMarkup()+
    '</div>'+
   '</div>'+
   '<div class="sc-hotkey-strip">'+hotkeyLegend+'</div>'+
   '<div class="cwm-small-tools">'+cmd('行程与补给','tools')+cmd(v.testVisit?'回到步行处':(returnLabel||'保存并退出'),v.testVisit?'unvisit':'return-world')+(qa?cmd('测试 · 下一观察点','visit'):'')+'<a href="./assets/traverse-ground/about.html" target="_blank" rel="noopener">路线资料 ↗</a></div></section>');
 }
 function mapPanel(){
  const v=s(),a=v.journey,returning=a.phase==='back',name=a.phase==='summit'?'峰顶':a.name,dist=a.routeDistances;
  panelName='map';const primary=openedWhileWalking||root.classList.contains('is-shell-embedded')?cmd((a.phase==='summit'?'继续观景':returning?'继续返程':'继续行走')+' '+arrow,'resume','cwm-main'):cmd('回到暂停 '+arrow,'pause-root','cwm-main');
  const fullLength=formatRouteDistance(dist.fullSurfaceM),direct=formatRouteDistance(dist.horizontalDirectM);
  const legend=formatRouteDistance(dist.remainingSurfaceM)===fullLength
   ? (returning||a.phase==='summit'?'返营路线':'登山路线') : remainingRouteLabel(a);
  changePanel('<section class="cwm-menu sc-v3-sheet sc-map-sheet"><button type="button" class="sc-sheet-close" data-cmd="resume" aria-label="关闭">×</button><span>'+html(name)+' · '+fmt(v.altM)+' m</span><h2>全程路线</h2><p aria-label="大本营至峰顶单程沿山路 '+fullLength+'，两端水平直线距离 '+direct+'">沿山路 '+fullLength+' · 两端直距 '+direct+'</p>'+
   '<canvas class="sc-overview-map" role="img" aria-label="南坡历史路线，北向上，沿线标出大本营、西冰斗、洛子壁、南坳和珠峰"></canvas>'+
   '<div class="sc-map-key"><span><b>▴</b> 我的位置</span><span><i></i> '+legend+'</span></div>'+
   '<div class="sc-elt">'+cmd('切换章节 / 速降','expedition-nav','cwm-quiet')+cmd('光影与补给','tools','cwm-quiet')+'</div>'+primary+'</section>');
  instrument.overview(qs('.sc-overview-map'),sceneRef().mapData,v);qs('.sc-map-sheet .cwm-main')?.focus({preventScroll:true});
 }
 function descentBudget(a){
  const p=a.returnPlan;if(!p)return '';
  const {now,viaPeak,availableL}=p,max=Math.max(1,availableL,now.litres||0,viaPeak?.litres||0);
  const row=(name,val,litres)=>{const pct=100*(litres||0)/max;return '<div><span>'+name+'</span><i aria-hidden="true" style="--extent:'+pct+'%;--low:'+pct+'%"></i><b>'+val+'</b></div>';};
  const reason=path=>path.reason==='legs'?'先歇脚':path.reason==='cold'?'受冷已限上行':'受冷有接应风险';
  const pathRow=(name,path)=>row(name,path.reason?reason(path):'约 '+path.minutes+' 分 · '+Math.ceil(path.litres)+' L',path.litres);
  const gas=availableL>0&&availableL<1?'不足 1':Math.floor(availableL);
  const why=now.reason?'持续行走预计会受身体限制。':now.short?(availableL===0?'气瓶已空，仍可沿原路下撤或呼叫接应。':'余气可能在抵达南坳前用尽，仍可下撤或呼叫接应。'):viaPeak?.short?'现在折返尚有余气；经峰顶折返会在途中用尽。':viaPeak?.reason?'当前体况会限制继续冲顶。':'按沿路步行估算，等风、绕路会增加用量。';
  const refill=p.refillAvailable?'返抵南坳可进帐补满。':'本次返程已在南坳补给过。';
  return '<section class="sc-return-window" aria-label="回到南坳的行走时间和供氧估算">'+pathRow(viaPeak?'现在回南坳':'回到南坳',now)+(viaPeak?pathRow('登顶再回',viaPeak):'')+row('瓶中余气',gas+' L',availableL)+'<small>'+why+refill+'</small></section>';
 }
 function descentChoices(){
  const a=j(),p=a.returnPlan,out=a.phase==='out',peak=a.phase==='summit';panelName='descent-plan';
  const urgent=!!(p?.now.short||p?.now.reason),turn=!!(p?.viaPeak?.short||p?.viaPeak?.reason);
  const walk=out?cmd('现在沿原路折返','ask-back',turn?'cwm-main':'sc-decision-alternative'):cmd((peak?'沿原路返程':'继续沿原路下撤')+' '+arrow,'summit-return',urgent?'sc-decision-alternative':'cwm-main');
  const proceed=out?cmd('继续上行 '+arrow,'resume',turn?'sc-decision-alternative':'cwm-main'):'';
  const assist=urgent?cmd('呼叫接应','ask-assist',out?'sc-decision-alternative':'cwm-main'):'';
  const actions=out?(turn?walk+proceed:proceed+walk)+assist:(urgent?assist+walk:walk);
  changePanel('<section class="cwm-menu sc-v3-sheet sc-decision-menu"><button type="button" class="sc-decision-close" data-cmd="pause-root" aria-label="回到暂停"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="m6 6 12 12m0-12L6 18" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></button><span>'+html(a.name)+'</span><h2>'+(out?'在哪里折返':peak?'从峰顶下撤':'下撤至南坳')+'</h2>'+descentBudget(a)+actions+'</section>');
 }
 function tools(){
  const v=s(),a=v.journey,b=a.body;panelName='tools';
  if(v.lightingMood?.label)lastMoodLabel=v.lightingMood.label;
  if(v.weather?.label)lastWeatherLabel=v.weather.label;
  if(v.quality?.label)lastQualityLabel=v.quality.label;
  const directResume=root.classList.contains('is-shell-embedded')||openedWhileWalking;
  const closeCmd=directResume?'resume':'pause-root';
  const row=(icon,label,val,cmdName,cls='')=>`<button type="button" class="sc-list-row${cls?' '+cls:''}" data-cmd="${cmdName}"><span class="sc-list-left">${icon}<span>${label}</span></span><span class="sc-list-val">${val}</span></button>`;
  const envSection=
   '<div class="sc-pause-section" role="group" aria-label="光影与画面">'+
    '<span class="sc-section-label">光影与天气</span>'+
    '<div class="sc-list-group">'+
     row(v3Ico.sun,'光影氛围',html(lastMoodLabel),'cycle-mood','is-accent')+
     row(v3Ico.cloud,'实时天气',html(lastWeatherLabel),'cycle-weather')+
     row(v3Ico.spark,'画质档位',html(lastQualityLabel),'cycle-quality')+
    '</div>'+
   '</div>';
  const controls=[cmd(symbol('atlas')+'全程路线图','route-map','sc-aux'),field.readingLink(),v.atWall&&cmd('仰望冰壁','look-wall','sc-aux'),a.camp&&cmd('营地休整 30 分钟','camp-rest','sc-aux'),(b.onOxygen||v.altM>7500&&b.oxygenL>0)&&cmd(b.onOxygen?'摘下氧气面罩':'戴上氧气面罩','toggle-o2','sc-aux'),
  a.phase==='out'&&cmd('沿原路下撤','ask-back','sc-aux'),cmd('呼叫接应','ask-assist','sc-aux')].filter(Boolean).join('');
  changePanel('<section class="cwm-menu sc-v3-sheet"><button type="button" class="sc-sheet-close" data-cmd="'+closeCmd+'" aria-label="'+(directResume?'关闭':'返回')+'">×</button><span>现场光影与体况</span><h2>光影与补给</h2><p>'+Math.round(a.env.wind)+' m/s 风 · '+Math.round(a.env.temperature)+' °C · 体力 '+pct(b.stamina)+'% · 受冷 '+pct(b.cold)+'% · 余气 '+(b.oxygenL>0&&b.oxygenL<1?'不足 1':Math.floor(b.oxygenL))+' L</p>'+envSection+descentBudget(a)+'<div class="sc-actions">'+controls+'</div>'+cmd((directResume?'继续现场体验 ':'回到暂停 ')+arrow,closeCmd,'cwm-main')+'</section>');
 }
 function confirm(a){
  choice=a;confirmFrom=panelName;panelName='confirm';const trip=j(),assist=a==='assist';
  const dist=trip.routeDistances,backM=dist&&(trip.phase==='out'?dist.fullSurfaceM-dist.remainingSurfaceM:dist.remainingSurfaceM);
  const detail=assist?'队伍会在你现在的位置接应，这里将成为本次行程的终点。':
   '沿原路步行'+(Number.isFinite(backM)?'约 '+formatRouteDistance(Math.max(0,backM)):'')+'回大本营，已用掉的体力和氧气会保留。';
  changePanel('<section class="cwm-menu sc-v3-sheet"><button type="button" class="sc-sheet-close" data-cmd="cancel-decision" aria-label="关闭">×</button><span>'+html(trip.name)+'</span><h2>'+(assist?'在原地等待接应？':'现在折返？')+'</h2><p>'+detail+'</p>'+(!assist&&trip.returnPlan?descentBudget({...trip,returnPlan:{...trip.returnPlan,viaPeak:null}}):'')+cmd(assist?'确认呼叫接应':'开始下撤','confirm-action','cwm-main')+cmd('留在这里','cancel-decision','cwm-quiet')+'</section>');
 }
 const messages={clipped:'已挂绳 · 推杆前进',caught:'安全绳拉住了你，先站稳',rest:'已在营帐休整 30 分钟',rested:'这次经过营地已经补给过',mask:'已戴上氧气面罩',empty:'瓶内没有余气',nomask:'已停止供氧',summit:'你站上了珠峰 8,848.86 m · 可开启滑雪或滑翔伞速降',return:'目标已转向大本营',assisted:'队伍已接应',home:'已回到大本营'};
 function cancelDecision(){if(confirmFrom==='descent-plan')descentChoices();else if(confirmFrom==='tools')tools();else paused();}
 function receive(k){if(k==='home'||k==='assisted'){saveRecord();}if(k==='clipped'||(k==='assisted'&&panelName==='confirm'&&choice==='assist'))return;if(k==='assisted'&&s().journey.reason==='cold'){announce('受冷达到极限 · 队伍已接应',4000);return;}if(messages[k])announce(adaptCopyForDevice(messages[k]),k==='summit'?5500:2800);else if(k.startsWith('crossed:'))announce(({bridge:'走上对岸冰面',rope:'抵达绳端雪台',ridge:'离开脊上风口'})[k.slice(8)]||'已通过',2700);}
 function command(k,btn){
  const c=sceneRef();if(!c)return false;if(field.command(k))return true;
  if(k==='ascent-auto-cruise'){return false;}
  if(k==='chapter-tab'){
   const tab=btn?.dataset?.tab==='descent'?'descent':'acts';
   chapterPanel(tab);
   return true;
  }
  if(k==='open-wardrobe'){exit({campKit:s().sessionId});return true;}
  if(k==='ascent-jump-act'){
   const actId=btn?.dataset?.act;
   if(actId){clearSummary();c.ascentCommand?.('ascent-jump-act',{actId});play();refresh(c.status());}
   return true;
  }
  if(k==='ascent-open-pack'||k==='ascent-open-flag'||k==='ascent-open-expedition-card'||k==='ascent-open-journal'){
   if(now()!=='walking')play();
   if(k==='ascent-open-journal'){ascentHud.openJournalModal?.(c.status()?.ascent?.wondersCatalog,c.status()?.ascent?.act?.id);return true;}
   handleAscentCommand(k,{});
   return true;
  }
  if(k==='cycle-mood'){
   const m=c.cycleLightingMood?.();
   if(m?.label)lastMoodLabel=m.label;
   c.draw?.(0);
   const st=c.status();
   syncGazeControls(st);refresh(st);
   if(now()==='pause'&&panelName==='pause')paused();
   else if(now()==='pause'&&panelName==='tools')tools();
   else if(m)announce('光影氛围 · '+m.label,2200);
   return true;
  }
  if(k==='cycle-weather'){
   const w=c.cycleWeatherPreset?.();
   if(w?.label)lastWeatherLabel=w.label;
   c.draw?.(0);
   const st=c.status();
   syncGazeControls(st);refresh(st);
   if(now()==='pause'&&panelName==='pause')paused();
   else if(now()==='pause'&&panelName==='tools')tools();
   else if(w)announce('实时天气 · '+w.label,2400);
   return true;
  }
  if(k==='cycle-quality'){
   const q=c.cycleQualityMode?.();
   if(q?.label)lastQualityLabel=q.label;
   c.draw?.(0);
   const st=c.status();
   syncGazeControls(st);refresh(st);
   if(now()==='pause'&&panelName==='pause')paused();
   else if(now()==='pause'&&panelName==='tools')tools();
   else if(q)announce('画质模式 · '+q.label,2200);
   return true;
  }
  if(k==='toggle-panorama'){
   const on=c.togglePanorama?.();
   lastPanoOn=Boolean(on);
   if(now()==='pause')play();
   c.draw?.(0);
   refresh(c.status());
   announce(on?'喜马拉雅高空全景':'已返回近景体验视角',2200);
   return true;
  }
  if(k==='toggle-fpv'){
   const on=c.toggleFpv?.();
   if(now()==='pause')play();
   c.draw?.(0);
   refresh(c.status());
   announce(on?'GoPro 第一人称视角':'动态追尾视角',2000);
   return true;
  }
  if(k==='toggle-gaze'){
   if(now()!=='walking')play();
   c.toggleGazeMode?.();c.draw?.(0);refresh(c.status());updateSightlines(c.sightlineState?.());return true;
  }
  if(k==='toggle-gaze-climber'){c.toggleGazeClimber?.();c.draw?.(0);const sl=c.sightlineState?.();syncGazeControls(sl);updateSightlines(sl);return true;}
  if(k==='toggle-gaze-clean'){setGazeClean(!gazeClean);return true;}
  if(k==='exit-gaze'){setGazeClean(false);c.toggleGazeMode?.(false);c.draw?.(0);refresh(c.status());updateSightlines(c.sightlineState?.());return true;}
  if(k==='toggle-pins'){
   const on=togglePins();
   if(now()==='pause'&&panelName==='pause')paused();
   else announce(on?'已开启 3D 远景地标指引':'已隐藏 3D 地标指引',1800);
   return true;
  }
  if(k==='close-run-summary'){runSummary.hidden=true;return true;}
  if(k==='start-freeride'){const lineId=btn?.dataset?.line;if(lineId&&c.startFreerideLine?.(lineId)){clearSummary();play();refresh(c.status());}return true;}
  if(k==='descent-restart'){if(c.restartDescent?.()){clearSummary();play();refresh(c.status());announce('已瞬时重开速降',1800);}return true;}
  if(k==='expedition-nav'){runSummary.hidden=true;openedWhileWalking=now()==='walking';if(openedWhileWalking)pause();chapterPanel();return true;}
  if(k==='jump-stop'){const id=btn?.dataset?.stop;if(id){clearSummary();const label=c.jumpToExpeditionPoint?.(id);if(label){play();announce('已抵达 · '+label,3200);}}return true;}
  if(k==='start-ski'){clearSummary();if(c.startDescent?.('ski'))play();return true;}
  if(k==='start-glide'){clearSummary();if(c.startDescent?.('glide'))play();return true;}
  if(k==='descent-jump'){c.triggerDescentAction?.('jump',true);return true;}
  if(k==='dismount'){clearSummary();if(c.startDescent?.('walk'))play();return true;}
  if(k==='route-map'){openedWhileWalking=now()==='walking';if(openedWhileWalking)pause();mapPanel();return true;}
  if(k==='action'){const a=j().primary?.key;if(a==='camp-kit'){exit({campKit:s().sessionId});return true;}if(a==='descent-plan'){pause();descentChoices();}else if(a==='finish'){pause();result();}else if(a==='turn-safely'){pause();confirm('back');}else if(a){c.execute(a);refresh(s());}return true;}
  if(k==='summit-return'){if(j().phase==='summit')c.execute('back');play();return true;}
  if(k==='look-wall'){play();c.lookAtWall();return true;}
  if(k==='tools'||k==='pause-tools'){openedWhileWalking=now()==='walking';if(openedWhileWalking)pause();tools();return true;}
  if(k==='pause-root'){paused();return true;}
  if(k==='ask-back'||k==='ask-assist'){confirm(k==='ask-back'?'back':'assist');return true;}
  if(k==='cancel-decision'){cancelDecision();return true;}
  if(k==='confirm-action'){c.execute(choice);if(choice==='assist'){result();}else play();return true;}
  if(k==='camp-rest'||k==='toggle-o2'){c.execute(k==='camp-rest'?'rest':'oxygen');refresh(s());tools();if(k==='camp-rest')announce('已在营帐休整 30 分钟 · 体力与体温已恢复',2600);return true;}
  if(k==='return-world'){saveRecord();exit({world:true});return true;}return false;
 }
 function onTaskKeyDown(e){
  if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key!=='Enter')return;
  if(now()!=='walking'||task.hidden||task.dataset.intent!=='secure')return;
  if(ascentHud.isModalOpen()||root.classList.contains('is-gaze-mode'))return;
  const c=sceneRef?.();if(!c)return;
  const v=c.status?.();
  if(!v||v.flyoverActive||v.ascent?.readyForFlyover||(v.descentMode||'walk')!=='walk')return;
  if(v.journey?.primary?.key!=='secure')return;
  e.preventDefault();
  onAudioUnlock?.();
  command('action',task);
 }
 window.addEventListener('keydown',onTaskKeyDown);
 function closeOpenDrawer(){
  if(ascentHud.isModalOpen()){ascentHud.closeModal(true);return true;}
  if(!runSummary.hidden){runSummary.hidden=true;return true;}
  return false;
 }
 return {
  paused,
  receive,
  refresh,
  command,
  updateSightlines,
  togglePins,
  pushCallout,
  syncGazeControls,
  setGazeClean,
  clearSummary,
  closeOpenDrawer,
  tickBeat:(phase,sweet)=>ascentHud.tickBeat(phase,sweet),
  tickAscentBeat:(phase,sweet)=>ascentHud.tickBeat(phase,sweet),
  showAscentRadio:(p)=>ascentHud.showRadio(p),
  showAscentEcho:(p)=>ascentHud.showEchoToast(p),
  showAscentWonder:(w)=>ascentHud.showWonderStory(w),
  showAscentWonderStory:(w)=>ascentHud.showWonderStory(w),
  openAscentExpeditionCard:(sum,opts)=>ascentHud.openExpeditionCard(sum,{capturePosterPhoto:()=>captureLivePosterPhoto(false),...opts}),
  isAscentModalOpen:()=>ascentHud.isModalOpen(),
  closeAscentModal:()=>ascentHud.closeModal(true),
  isGazeMode:()=>root.classList.contains('is-gaze-mode'),
  isGazeClean:()=>gazeClean,
  updateMapZoom:instrument.updateMapZoom,
  dispose(){
   window.removeEventListener('keydown',onTaskKeyDown);
   for(const t of popupTimers)clearTimeout(t);
   popupTimers.clear();
   gazeBar.removeEventListener('pointerdown',stopGazeBubble);
   gazeBar.removeEventListener('wheel',stopGazeBubble);
   descentHud.remove();flowHud.remove();runSummary.remove();gazeBar.remove();descentDock.remove();descentActions.remove();sightlineLayer.remove();speedLines.remove();frostVignette.remove();pinNodes.clear();ascentHud.dispose();field.dispose();ro.disconnect();instrument.dispose();
  },
  cancelField(){return field.cancel();},
  backFromPanel(){if(root.querySelector('.cwm-panel')?.hidden)return false;if(field.back())return true;if(panelName==='confirm'){cancelDecision();return true;}if(panelName==='descent-plan'){paused();return true;}if(panelName==='tools'||panelName==='map'||panelName==='chapters'){panelName='';if(openedWhileWalking){openedWhileWalking=false;play();return true;}paused();return true;}return false;}
 };
}
