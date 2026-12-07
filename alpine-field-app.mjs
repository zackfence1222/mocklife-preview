import {createStoryNavigation} from './story-navigation.mjs?build=spatial-58';
import {worksByPlace} from './interest-edition.mjs';
import {mountInterestPlace} from './interest-place.mjs';
import {atlasWithPosts} from './community/feed.mjs';
import {getStoryFeed} from './story-catalog.mjs';
import {fieldVisitAt} from './story-field-visits.mjs';
import {getTrail,worldId,routeAtPin} from './national-trails.mjs';
import {mountTrailPage,hasTrailSave} from './trail-page.mjs';
import {sceneVisit,visitAtlasPlace,visitWorldPlaces} from './scene-visits.mjs';
import {mountSceneVisit} from './scene-visit-view.mjs';
import {mountMassifPanorama} from './massif-panorama.mjs?build=massif-observation-3';
import {gasLoadout,totalGasL} from './alpine-body-interaction.mjs?build=everest-interaction-20261109-f4';
import {paceProfile} from './traverse-pace.mjs?build=khumbu-stride-31';
import {getAlpineOutlook} from './alpine-air-temperature.mjs';
import {warmWorldBoot,warmSelectedPlace,cancelPlaceWarmup,warmKhumbuWalk} from './world-preload.mjs?build=field-stories-55';
import {legacyJourneys,readLegacyJourney} from './legacy-journeys.mjs?build=khumbu-camera-33';
import {finishCampFitting} from './traverse-camp-kit.mjs';
import {ROUTE_VERSION,SOUTH_KEY,unpackTrail} from './traverse-rules.mjs?build=khumbu-field-30';
import {challengeTeaching} from './challenge-teaching.mjs?build=v21.2-20261105-route-stories';
import {soundSwitch,syncSoundSwitches} from './game-controls.mjs?build=v21.2-20261105-route-stories';
import {gameVitalsMarkup,syncGameVitals} from './game-vitals.mjs?build=v21.2-20261105-route-stories';
import * as model from './model.mjs?build=khumbu-field-30';
import {getPlayIntent} from './play-intent.mjs?build=khumbu-field-30';
import {createExpeditionAudio,AUDIO_STORAGE_KEY} from './field-lab-audio-system.mjs?build=khumbu-field-30';
import {mountSummitExperience,preloadSummitExperience,buildJourneyTrace,getAftermath,renderJourneyAftermath} from './summit-experience.mjs?build=khumbu-field-30';
import {getDeparturePlan} from './departure.mjs?build=khumbu-field-30';
import {drawScene,preloadSceneAssets} from './scene.mjs?build=khumbu-field-30';
import {getJourneyTime,formatJourneyDuration} from './journey-time.mjs?build=khumbu-field-30';
import {getPracticeResult,getOutcomeReason,getSetbackAdvice,getRunFacts,getRidgeOutlook,getWalkOutlook} from './experience.mjs?build=khumbu-field-30';
import {presetComparison} from './profile-instruments.mjs';
import {BODY_METRICS,SKILLS,TECHNIQUE_PROFILES,getParticipant,getSkillInfo} from './participant.mjs?build=v21.2-20261105-route-stories';
import {WORLD_PLACES,DEFAULT_TRAVEL,readSavedTravel,getExplorationProgress,getRouteAccess,buildExplorationMilestones,hasSummerCompletion,rememberRouteCompletions,filterWorldPlaces} from './world-catalog.mjs?build=world-walks-35';
import {navigation,profileScreen,profileData,passportRangeLabel} from './explore-ui.mjs?build=khumbu-field-30';
import {worldScreen,worldCard,worldDock,placeReferenceImage,worldReferenceMarker,worldBrowser,worldFilterLabel,browserResults,conceptContent,everestScreen,departureContent,routeContent} from './alpine-field-atlas.mjs?build=field-stories-50';
import {SLOTS,ITEMS,PRESETS,normalizeLoadout,resolveEquipment,evaluateEquipment,createEquipmentSnapshot} from './equipment.mjs?build=everest-interaction-20261109-f4';
import {trailSnapshot,departureMeasures} from './traverse-departure-plan.mjs';
import {assessPreparation} from './preparation.mjs?build=khumbu-field-30';
import {createPracticeRun} from './practice.mjs?build=khumbu-field-30';
import {prepareScreen,prepareSlots,prepareInfo,packingSummary,loadoutLibrary} from './prepare-ui.mjs?build=khumbu-field-30';
import {choosePackingItem,packingDifference,findPackingSet} from './packing-choice.mjs?build=v21.2-20261105-route-stories';
import {createWorldCameraNavigation} from './world-camera-navigation.mjs?build=v21.2-20261105-route-stories';
import {saveReturnFrame,mountReturnFrame} from './world-return-frame.mjs';
const $=s=>document.querySelector(s), app=$('#app'), overlay=$('#overlay');
const audioDiagnostics=document.createElement?.('output');if(audioDiagnostics){audioDiagnostics.id='expedition-audio-diagnostics';audioDiagnostics.hidden=true;document.body?.append(audioDiagnostics);}
const expeditionAudio=createExpeditionAudio({storage:localStorage,documentTarget:document,diagnosticElement:audioDiagnostics});
const names={approach:'走向昆布冰瀑',bridge:'冰瀑梯桥',basin:'穿越西冰斗',wall:'洛子冰壁',camp:'南坳营地',snow:'冲顶雪坡',ridge:'顶峰山脊'};
const subtitles={approach:'沿冰瀑入口，熟悉你的身体与装备',bridge:'越过冰隙，在对岸站稳',basin:'留意冰片，必要时慢行',wall:'选好路线，一步一步站稳',camp:'短暂补给，然后启用供氧',snow:'接近顶峰，仍要留下返回余量',ridge:'看风、撑住、稳住，走完最后两段'};
const stageOrder=['approach','bridge','basin','wall','camp','snow','ridge'];
const pendingNames={protect:'安全绳正在救回',withdraw:'正在沿绳收回',retract:'正在退回本步起点',backtrack:'正在退回本段入口',rest:'正在休息',camp:'营地补给',returning:'正在返回营地'};
const outcomes={complete:['你亲自走完了珠峰','已经登顶，并独立返回营地。'],summit_assisted:['登顶了，安全回来更重要','保留登顶记录，本次由队伍协助撤离。'],retreated:['已安全返回营地','尚未登顶，已经独立返回营地。'],assisted:['队伍已接应你','尚未登顶，本次由队伍协助撤离。']};
let config={date:'2026-07-15',hour:'09:00',body:'agile',gear:'warm',technique:'guided',variant:'summer'};
try{const saved=JSON.parse(localStorage.getItem('mocklife-config-v5')||'null');if(saved){if(model.BODY_PROFILES[saved.body])config.body=saved.body;if(model.GEAR_LOADOUTS[saved.gear])config.gear=saved.gear;if(TECHNIQUE_PROFILES[saved.technique])config.technique=saved.technique;}}catch{}
let checkDepartureOnEntry=false;
try{
 const saved=JSON.parse(localStorage.getItem('mocklife-expedition-v9')||'null');
 if(saved){
  if(model.BODY_PROFILES[saved.body])config.body=saved.body;else if(saved.body)checkDepartureOnEntry=true;
  if(TECHNIQUE_PROFILES[saved.technique])config.technique=saved.technique;else if(saved.technique)checkDepartureOnEntry=true;
  if(['summer','winter'].includes(saved.variant))config.variant=saved.variant;else if(saved.variant)checkDepartureOnEntry=true;
  if(saved.equipment){config.equipment=normalizeLoadout(saved.equipment);if(config.equipment.normalizationIssues.length)checkDepartureOnEntry=true;}
  const winter=config.variant==='winter',date=saved.date||(winter?'2026-12-15':config.date),hour=saved.hour||config.hour;
  config.date=winter?'2026-12-15':'2026-07-15';
  if(date>=(winter?'2026-12-01':'2026-06-01')&&date<=(winter?'2027-02-28':'2026-08-31')&&['01:00','05:00','09:00','13:00','17:00','21:00'].includes(hour)){
   getDeparturePlan(date,hour);config.date=date;config.hour=hour;
  }else checkDepartureOnEntry=true;
 }
}catch{checkDepartureOnEntry=true;}
let savedLoadouts=[];try{const rows=JSON.parse(localStorage.getItem('mocklife-loadouts-v1')||'[]');if(Array.isArray(rows))savedLoadouts=rows.filter(x=>x&&typeof x.id==='string').map(x=>normalizeLoadout(x));}catch{}
let campPacking=null;
let packingSlot='shell',packingInspection=null,packingPrevious=null,packingManage=false,packingNotice='',departureDraft=null,continuousController=null,continuousPromise=null,continuousTicket=0,pendingSceneMount=null;
let travel={...DEFAULT_TRAVEL};try{travel=readSavedTravel(JSON.parse(localStorage.getItem('mocklife-travel-v5')||'{}'));}catch{}
let worldMode='orbit',worldBrowsingRegion=null,worldFilters={query:'',kind:'all',activity:'all',region:'all',onlyPlayable:false,ids:null};
let regionalController=null,regionalTicket=0,regionalView=null,regionalLoading=false;
let globeController=null,globeTicket=0,worldView=null,worldSelected='everest',avatarController=null,avatarTicket=0,profilePanel='body',profileScroll=0,passportListReturn=false;
let plan=departureForConfig(), screen='world', run=null, canvas=null;
let playIntent=null;
let input={held:false,u:0,reach:0,slow:false}, queue={}, pointer=null, origin=0, originY=0, modal=null, paused=false, resumeAwait=false;
let terrainController=null, terrainRequest=0, selectedView='south', gameLoopActive=false;
let photoBridge=null, photoBridgeTicket=0, photoBridgeLoading=false, photoBridgeReady=false, photoFallbackChosen=false;
let snowWalk=null,snowWalkTicket=0,snowWalkLoading=false,snowWalkReady=false,snowWalkFallback=false;
let snowTrial=null,snowTrialTicket=0;
let activityPreview=null,activityPreviewTicket=0;
let openExpedition=null,openExpeditionTicket=0;
let lastSetback=null, practiceReturnStartedAt=null, practiceReturnSkippedSeconds=0;
let practiceStartedAt=0, practiceProtections=0, summitShown=false, previousFocus=null;
let summitExperience=null,summitPresentation=null;
let lessonActions={},tutorials=new Set(), practice=null, lastEvent=0, toast=null, seenStage=null, accumulator=0, prevFrame=0, lastHud=0, lastDraw=0, savedAt=0, history=[];
let worldRenderer='globe',lightWorld=null,lightView=null,lightTicket=0,worldBookmark=null;
let continuousSceneState={state:'loading',message:''};
const worldCameraNavigation=createWorldCameraNavigation({
 context:()=>({controller:worldRenderer==='light'?lightWorld:continuousController,active:screen==='world',blocked:!!modal||document.hidden===true}),
 onChange:state=>syncWorldCameraStatus(state),
});
try{const saved=JSON.parse(localStorage.getItem('mocklife-history-v11')||'[]');history=Array.isArray(saved)?saved:[];}catch{}
travel=rememberRouteCompletions(travel,history);saveTravel();
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f=(v,n=0)=>Number(v||0).toFixed(n), clock=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const vib=()=>{try{navigator.vibrate?.(30);}catch{}};
function persist(){if(!run||run.finished||practice)return;try{localStorage.setItem('mocklife-run-v43',JSON.stringify({run:{...run,rested:[...run.rested]},config,practice,tutorials:[...tutorials],lessonActions,presentation:summitPresentation?{kind:'summit',arrival:summitPresentation.arrival}:null}));}catch{}}
// Every caller names the task. The common shell owns focus and input suspension.
const dialogSurfaces={
 reading:'dialog-sheet',navigation:'dialog-sheet modal-action-list',selection:'dialog-sheet modal-selection',
 confirmation:'dialog-sheet',atlas:'atlas-overlay',tutorial:'challenge-onboarding',journey:'journey-menu',
};
function modalOpen(kind,title,html,buttons){
 const returnFocus=modal?.returnFocus||document.activeElement;
 if(!modal){
  if(screen==='world'){worldCameraNavigation.suspend();lightWorld?.pause();}
  expeditionAudio.pause();continuousController?.pause();photoBridge?.pause();terrainController?.pause();
  globeController?.pause();regionalController?.pause();avatarController?.pause();
  pointer=null;input={held:false,u:0,reach:0,slow:input.slow};queue={};
 }
 app.inert=true;accumulator=0;
 const dismissible=kind!=='tutorial'&&kind!=='journey';
 const cancel=buttons.find(button=>button.cancel);
 modal={kind,title,html,buttons,returnFocus,onDismiss:dismissible?(cancel?.action??closeModal):null};
 overlay.className=dialogSurfaces[kind];
 const dismiss=dismissible&&kind!=='atlas'&&!cancel?'<button class="modal-dismiss" data-dismiss-modal aria-label="关闭当前面板"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>':'';
 const actions=buttons.map((button,index)=>{
  const classes=[button.choice?'profile-choice':button.primary?'primary game-primary-action':'btn secondary'];
  if(button.selected)classes.push('is-selected');
  if(button.danger)classes.push('is-danger');
  if(button.cancel)classes.push('modal-cancel');
  if(button.secondary)classes.push('modal-auxiliary');
  const copy=button.description?`<span class="modal-action-copy"><span>${button.label}</span><small>${esc(button.description)}</small></span>`:button.label;
  return `<button class="${classes.join(' ')}" ${button.choice?`aria-pressed="${!!button.selected}"`:''} data-modal="${index}">${copy}</button>`;
 }).join('');
 overlay.innerHTML=`<div class="dialog">${dismiss}<h2 id="modal-title">${title}</h2>${kind==='atlas'?html:`<div class="dialog-content">${html}</div>`}<div class="modal-actions">${actions}</div></div>`;
 overlay.setAttribute('aria-labelledby','modal-title');
 const titleNode=$('#modal-title');titleNode?.setAttribute('tabindex','-1');titleNode?.focus({preventScroll:true});
}
function closeModal(){
 if(!modal)return;
 const {returnFocus,showRouteOnReturn}=modal;
 modal=null;departureDraft=null;overlay.className='hidden';overlay.innerHTML='';app.inert=false;
 if(returnFocus?.isConnected!==false)returnFocus?.focus?.({preventScroll:true});
 accumulator=0;
 if(screen==='detail')terrainController?.resume();
 if(screen==='play'&&!paused)photoBridge?.resume();
 if(screen==='world'){if(regionalController)regionalController.resume();else globeController?.resume();}
 if(screen==='profile'||screen==='prepare')avatarController?.resume();
 if(['world','detail','place-preview'].includes(screen)){
  const next=pendingSceneMount;pendingSceneMount=null;
  if(next?.stage===screen)mountUnifiedScene(next.stage,next.focus);
  else if(screen==='world'&&worldRenderer==='light'){lightWorld?.resume();worldCameraNavigation.flush();}
  else if(screen==='world'){if(continuousController||continuousPromise)mountUnifiedScene('world',false);else syncWorldCameraStatus();}
  else continuousController?.resume();
 }
 if(showRouteOnReturn&&screen==='detail')continuousController?.focusRouteOverview();
 ensureGameLoop();
}
function dismissModal(){if(!modal?.onDismiss)return false;modal.onDismiss();return true;}
overlay.addEventListener('click',e=>{if(e.target.closest('[data-dismiss-modal]')){dismissModal();return;}const b=e.target.closest('[data-modal]');if(b)modal?.buttons[+b.dataset.modal]?.action();});
function icon(name){return `<span class="icon" style="--icon:url('./assets/icons/${name}.svg')" aria-hidden="true"></span>`;}
let massifPreview=null;
function presentDetailTerrain(){
 const page=$('.detail-map-page');
 if(screen!=='detail'||modal||document.hidden||!page||page.dataset.reference!=='local'||page.dataset.terrainReady!=='true'||massifPreview?.isHolding())return;
 if(massifPreview?.isExploring()&&!continuousController?.presentMassifLook(massifPreview,massifPreview.getPose()))return;
 page.dataset.reference='terrain';stopMassifReference();
}
function startMassifReference(){
 const surface=$('#terrain-preview');
 if(surface&&screen==='detail'&&$('.detail-map-page')?.dataset.reference==='local'&&!massifPreview){
  massifPreview=mountMassifPanorama(surface,presentDetailTerrain);
 }
}
function stopMassifReference(){massifPreview?.destroy();massifPreview=null;}
let atlasView=null;
let interestPage=null;
let sceneView=null;
function disposeActivityPreview(){sceneView?.destroy();sceneView=null;atlasView?.destroy();atlasView=null;activityPreviewTicket++;activityPreview?.destroy();activityPreview=null;interestPage?.destroy();interestPage=null;}
function disposeOpenExpedition(){openExpeditionTicket++;openExpedition?.destroy();openExpedition=null;}
function leaveDetail(keepWorld=false){$('#expedition-world .world-reference[data-return-frame]')?.remove();trailPage?.destroy();trailPage=null;disposeWesternCwm();stopMassifReference();cancelPlaceWarmup();releaseLightWorld();if(!keepWorld)worldCameraNavigation.cancel();disposeOpenExpedition();disposeActivityPreview();expeditionAudio.pause();if(summitPresentation)disposeSummitPresentation();if(!keepWorld){continuousController?.pause();unifiedStage(false);}leaveExplore();disposePhotoBridge();disposeSnowWalk();terrainRequest++;terrainController?.destroy();terrainController=null;document.body?.classList.remove('terrain-expanded');}
function ensureGameLoop(){if(screen!=='play'||gameLoopActive||summitPresentation)return;gameLoopActive=true;prevFrame=performance.now();requestAnimationFrame(frame);}
const worldLabelObstacles=()=>['.atlas-world-header','.atlas-orbit-label','.atlas-view-tools','.world-dock','.bottom-nav','.destination-header','.destination-map-tools','.summit-dock','.packing-heading','.packing-footer','.ap-header','.ap-observe','.ap-panel:not([hidden])'].map(selector=>document.querySelector(selector)?.getBoundingClientRect()).filter(Boolean);
function unifiedStage(visible){
 if(typeof document.createElement!=='function'||!document.body)return null;
 let host=$('#expedition-world');if(!host){host=document.createElement('div');host.id='expedition-world';host.setAttribute('aria-label','从太空到地表的连续世界');document.body.prepend(host);}
 host.classList.toggle('is-hidden',!visible);document.querySelectorAll('.continuous-world-source').forEach(node=>{node.hidden=!visible||screen!=='world';});return host;
}
function presentedWorldSurface(presentation){
 return presentation?.surfacePresented===true&&presentation.openingTexturePresented!==false&&continuousSceneState.state!=='error';
}
function disposeUnifiedScene(){continuousTicket++;worldCameraNavigation.cancel();continuousController?.destroy();continuousController=null;continuousPromise=null;pendingSceneMount=null;continuousSceneState={state:'loading',message:''};unifiedStage(false);}
function retryUnifiedScene(){
 const pending=screen==='world'?worldCameraNavigation.snapshot().pending:null;
 disposeUnifiedScene();mountUnifiedScene(screen,screen==='detail');
 if(pending&&screen==='world')requestWorldCamera(pending.action,{placeId:pending.placeId,mode:pending.mode,detail:pending.detail});
}
function presentWorldFrame(info){
 const reference=$('.world-reference');
 if(!reference||reference.hidden||!presentedWorldSurface(info.view.presentationProgress))return;
 if(reference.dataset.returnFrame==='true'){
  if(reference.dataset.manual!=='true'){
   if(!continuousController?.matchesBookmark?.(worldBookmark))return;
   const owner=$('#expedition-world '+(worldBookmark.engine==='orbit'?'.orbital-world':'.continuous-world-surface:not(.orbital-world)'));
   // Orbit pins already share the restored camera. Terrain pin heights settle
   // with the mesh, so reveal them together with the verified live surface.
   if(worldBookmark.engine==='orbit'&&owner&&reference.parentElement!==owner){owner.append(reference);reference.style.zIndex='1';}
   if(!continuousController.restoredPixels(worldBookmark.returnFrame.quality))return;
  }
  reference.style.removeProperty('display');
 }
 reference.hidden=true;
}
function setWorldPrompt(text,atRest=false){
 const box=$('.atlas-orbit-label');if(!box)return;
 const copy=box.querySelector('[data-world-prompt]');
 if(!copy){box.textContent=text;return;}
 copy.textContent=text;
 copy.hidden=atRest;
}
function syncWorldCameraStatus(state=worldCameraNavigation.snapshot()){
 if(screen!=='world')return;
 if(worldRenderer==='light'){
  setWorldPrompt('拖动浏览世界 · 双指缩放',!state.pending);
  const retry=$('#world-retry');if(retry)retry.hidden=true;
  return;
 }
 const retry=$('#world-retry');if(retry)retry.hidden=continuousSceneState.state!=='error';
 const queued=state.pending&&(!state.available||state.blocked),verbs={select:'定位所选地点',top:'俯瞰此处',closer:'继续靠近',mode:state.pending?.mode==='overview'?'返回全球':'回到地点视角',reset:'恢复地点视角'};
 const text=continuousSceneState.state==='error'?continuousSceneState.message||'地球暂未载入，可重试或先浏览地点':queued?`镜头就绪后将${verbs[state.pending.action]}，可先浏览地点`:state.error||(!state.available?'地球载入中，可先浏览地点':continuousSceneState.state==='ready'?'拖动地球，寻找下一程':continuousSceneState.message||'正在展开真实地球');
 const page=$('.world-v7');if(page){page.dataset.cameraState=state.blocked?'suspended':queued?'queued':state.available?'available':'loading';page.dataset.cameraIntent=state.pending?.action||'';}
 setWorldPrompt(text,continuousSceneState.state==='ready'&&state.available&&!state.pending&&!state.error);
 const status=$('#globe-state');if(status)status.textContent=queued||!state.available||state.error?text:continuousSceneState.state==='ready'?'拖动探索 · 双指连续缩放':text;
}
function requestWorldCamera(action,options={}){
 return worldCameraNavigation.request({action,placeId:options.placeId||worldSelected,...(options.mode?{mode:options.mode}:{}),...(options.detail?{detail:true}:{})});
}
function previewHidesGlobe(){
 const state=activityPreview?.getState();
 return !state||document.hidden||state.mediaLoading||state.mode!=='scene'||state.panel==='reading';
}
async function mountUnifiedScene(stage,focus=true){
 if(stage==='world'&&worldRenderer==='light')return mountLightWorldView();
 const host=unifiedStage(true);if(!host)return;host.dataset.stage=stage;
 if(stage==='world')syncWorldCameraStatus();
 if(!continuousController&&!continuousPromise){
  const ticket=++continuousTicket,progress=getExplorationProgress(history,travel),points=WORLD_PLACES.map(p=>({...p,visible:progress.places.find(x=>x.id===p.id)?.visible!==false}));
  continuousPromise=import('./world-orbit-v63.mjs').then(({mountContinuousWorld})=>{if(ticket!==continuousTicket)return null;return mountContinuousWorld(host,{points,selectedId:worldSelected,hasPassport:travel.passport,initialStage:stage,worldBookmark:stage==='world'?worldBookmark:null,trailReturn:stage==='world'&&!!$('.world-trail-arrival'),
   isCreditsVisible:()=>['world','place-preview'].includes(screen),
   labelObstacles:worldLabelObstacles,
   onSelect:id=>{if(ticket===continuousTicket&&screen==='world'&&!modal&&continuousController?.getView().selectedId===id)selectWorldPlace(id,{fly:false});},
   onRegion:group=>{if(ticket===continuousTicket&&screen==='world'&&!modal)worldRegion(group);},
   onPlaceList:ids=>{if(ticket===continuousTicket&&screen==='world'&&!modal&&Array.isArray(ids))worldList(ids);},
   onView:info=>{if(ticket!==continuousTicket)return;if(screen==='world'){updateWorldMode(info);presentWorldFrame(info);}else if(screen==='detail')syncDetailReference(info.view);else if(screen==='place-preview'&&activityPreview)activityPreview.setSceneView(info.view);},
   onState:info=>{if(ticket!==continuousTicket)return;continuousSceneState=info;activityPreview?.setSceneState(info);if(info.state==='error'){$('.world-reference')?.removeAttribute('hidden');syncDetailReference();if(screen==='world'&&!info.recoverable)queueMicrotask(()=>{if(ticket===continuousTicket&&screen==='world'&&worldRenderer==='globe')fallbackToLightWorld();});}if(screen==='world')syncWorldCameraStatus();const text=info.state==='ready'?'拖动探索 · 双指连续缩放':info.message||'正在展开真实世界';const modelState=$('#model-state');if(modelState)modelState.textContent=info.state==='ready'?'拖动观察连绵山脉':text;if(info.state==='ready')$('.earth-loading')?.classList.add('hidden');}
  });}).then(controller=>{if(!controller)return null;if(ticket!==continuousTicket){controller.destroy();return null;}continuousController=controller;if(!['world','detail','place-preview'].includes(screen)||(screen==='place-preview'&&previewHidesGlobe()))controller.pause();if(screen==='world')syncWorldCameraStatus();return controller;}).catch(error=>{
   if(ticket!==continuousTicket)return null;
   continuousSceneState={state:'error',message:'地球暂未载入，可从地点列表继续或重试'};
   host.dataset.error=error.message;
   activityPreview?.setSceneState(continuousSceneState);
   syncWorldCameraStatus();syncDetailReference();
   if(screen==='world'&&worldRenderer==='globe')fallbackToLightWorld();
   return null;
  }).finally(()=>{if(ticket===continuousTicket)continuousPromise=null;});
 }
 const controller=continuousController||await continuousPromise;if(!controller||screen!==stage)return;
 if(controller.prepareStage && !await controller.prepareStage(stage))return;
 if(screen!==stage)return;
 if(modal){controller.pause();pendingSceneMount={stage,focus};return;}
 controller.setPassport(travel.passport);controller.setSeason(config.variant);controller.setFilter(stage==='detail'?['everest']:stage==='place-preview'?[worldSelected]:null);
 if(stage==='place-preview'&&previewHidesGlobe())controller.pause();else controller.resume();
 if(stage==='world'){syncWorldCameraStatus();worldCameraNavigation.flush();}
 if(stage==='detail'&&focus)controller.select('everest',{detail:true});
 return controller;
}
function mountPreview(){
 startMassifReference();
 const image=$('.massif-opening'),note=$('.massif-load-note');
 if(image&&note){
  const ready=()=>{if(!note.isConnected)return;if(typeof window.WebGL2RenderingContext==='undefined'||continuousSceneState.state==='error')note.hidden=true;};
  if(image.complete&&image.naturalWidth)ready();else image.addEventListener('load',ready,{once:true});
  image.addEventListener('error',()=>{if(note.isConnected)note.textContent='正在载入山体细节…';},{once:true});
 }
 if(typeof window.WebGL2RenderingContext==='undefined'){unifiedStage(false);syncDetailReference();return;}
 return mountUnifiedScene('detail',true);
}
function syncDetailReference(view){
 if(screen!=='detail')return;
 const page=$('.detail-map-page');
 if(!page)return;
 if(continuousSceneState.state==='error'){const note=$('.massif-load-note');if(note)note.hidden=true;delete page.dataset.terrainReady;page.dataset.reference='local';startMassifReference();}
 else if(view?.selectedId==='everest'&&view.range<120000&&
    view.presentationProgress?.surfacePresented&&view.presentationProgress.camera?.posePresented&&
    view.targetHasEverestImagery===true&&view.renderedTargetLevel>=10){
  // A distant parent tile can draw a complete frame while the close mountain
  // still has neither its registered texture nor sufficient elevation detail.
  page.dataset.terrainReady='true';const note=$('.massif-load-note');if(note)note.hidden=true;
 }
 if(page.dataset.terrainReady==='true')presentDetailTerrain();
 const reference=page.dataset.reference!=='terrain',label=$('.destination-route-view span');
 if(label)label.textContent=reference?'路线说明':'历史路线';
 const button=$('.destination-route-view');if(button)button.setAttribute('aria-label',reference?'查看珠峰南坡路线说明':'在三维山体上查看南坳历史路线参照');
}
function selectTerrainView(view){$('#route-focus-note')?.classList.add('hidden');document.querySelectorAll('[data-route-stop]').forEach(x=>x.classList.remove('active'));selectedView=view;(continuousController||terrainController)?.setView(view);document.querySelectorAll('[data-view]').forEach(x=>{const selected=x.dataset.view===view;x.classList.toggle('active',selected);x.setAttribute('aria-pressed',String(selected));});}
function toggleTerrainExpanded(force){const wrap=$('.terrain-wrap');if(!wrap)return;const expanded=force??!wrap.classList.contains('is-expanded');wrap.classList.toggle('is-expanded',expanded);document.body.classList.toggle('terrain-expanded',expanded);const button=wrap.querySelector('[data-terrain-action=expand]');if(button){button.innerHTML=icon(expanded?'x':'expand');button.setAttribute('aria-label',expanded?'退出全屏':'全屏查看山体');}}

function disposePhotoBridge(){photoBridgeTicket++;photoBridge?.destroy();photoBridge=null;photoBridgeLoading=false;photoBridgeReady=false;}
function disposeSnowWalk(){snowWalkTicket++;snowWalk?.destroy();snowWalk=null;snowWalkLoading=false;snowWalkReady=false;$('#snow-walk')?.classList.remove('ready');}
function syncSnowWalk(){
 if(screen!=='play'||run?.stage!=='approach'||run.phase==='returning'){if(snowWalk||snowWalkLoading)disposeSnowWalk();return;}
 const host=$('#snow-walk');if(!host||snowWalkFallback)return;
 if(typeof window.WebGLRenderingContext!=='function'&&typeof window.WebGL2RenderingContext!=='function'){snowWalkFallback=true;return;}
 if(!snowWalk&&!snowWalkLoading){const ticket=++snowWalkTicket;snowWalkLoading=true;
  import('./snow-walk.mjs?build=v21.2-20261105-route-stories').then(async({mountSnowWalk})=>{if(ticket!==snowWalkTicket)return;const ctrl=await mountSnowWalk(host,{onState:info=>{if(ticket!==snowWalkTicket)return;snowWalkReady=info.state==='ready';host.classList.toggle('ready',snowWalkReady);}});if(ticket!==snowWalkTicket){ctrl.destroy();return;}snowWalk=ctrl;const ok=await ctrl.ready;if(ticket!==snowWalkTicket)return;snowWalkLoading=false;snowWalkReady=ok;if(!ok){snowWalkFallback=true;disposeSnowWalk();}ensureGameLoop();}).catch(()=>{if(ticket===snowWalkTicket){snowWalkLoading=false;snowWalkFallback=true;disposeSnowWalk();ensureGameLoop();}});
 }
 const e=model.environment(run),t=getJourneyTime(run);
 snowWalk?.update({progress:run.p/model.MAP.approach.length,activeSeconds:run.time,wind:e.wind,daylight:t.daylight,packKg:run.gear?.weightKg??8,paused:!!modal||paused||resumeAwait});
}
function sceneWait(){return run?.stage==='bridge'&&!photoFallbackChosen&&(photoBridgeLoading||photoBridge?.stats.state==='loading')||run?.stage==='approach'&&!snowWalkFallback&&snowWalkLoading;}
function usePhotoFallback(){if(run?.stage==='approach'){snowWalkFallback=true;disposeSnowWalk();}else{photoFallbackChosen=true;disposePhotoBridge();$('#photo-bridge')?.classList.add('unavailable');}ensureGameLoop();}
function syncPhotoBridge(){
 if(screen!=='play'||run?.stage!=='bridge'||run.phase==='returning'){if(photoBridge||photoBridgeLoading)disposePhotoBridge();return;}
 const host=$('#photo-bridge');if(!host||photoFallbackChosen)return;if(typeof window.WebGLRenderingContext!=='function'&&typeof window.WebGL2RenderingContext!=='function'){photoFallbackChosen=true;return;}
 if(!photoBridge&&!photoBridgeLoading){const ticket=++photoBridgeTicket;photoBridgeLoading=true;
  import('./photo-bridge.mjs?build=v21.2-20261105-route-stories').then(async({mountPhotoBridge})=>{if(ticket!==photoBridgeTicket||screen!=='play'||run.stage!=='bridge')return;
   const controller=await mountPhotoBridge(host,{onState:info=>{if(ticket!==photoBridgeTicket)return;photoBridgeReady=info.state==='ready';host.classList.toggle('ready',photoBridgeReady);if(info.state==='error')host.classList.add('unavailable');}});
   if(ticket!==photoBridgeTicket||screen!=='play'||run.stage!=='bridge'){controller.destroy();return;}photoBridge=controller;photoBridgeLoading=false;controller.ready.then(ok=>{if(ticket===photoBridgeTicket){photoBridgeReady=ok;host.classList.toggle('ready',ok);ensureGameLoop();}});
  }).catch(()=>{if(ticket===photoBridgeTicket){photoBridgeLoading=false;host.classList.add('unavailable');}});
 }
 updatePhotoBridge();
}
function updatePhotoBridge(){
 if(!photoBridge||run?.stage!=='bridge')return;
 const t=getJourneyTime(run),e=model.environment(run),footing=model.getBridgeFooting(run);
 photoBridge.update({progress:Math.min(1,run.p/model.MAP.bridge.length),balance:run.local.x||0,held:input.held,wind:e.wind,daylight:t.daylight,activeSeconds:run.time,paused:!!modal||paused,
  footsteps:!!run.config.bridgeFootsteps,loadRatio:model.getCapabilities(run.body,run.gear,run.r).loadRatio,
  landingId:footing?.lastLandingId??null,landingAt:footing?.lastLandingAt??null,
  stepState:footing?.finishingStep||(!input.held&&footing?.swing)?'settling':input.held?'stepping':'idle'});
}
function syncExpeditionAudio(beat=null){
 if(!run||screen!=='play'){expeditionAudio.pause();return;}
 if(summitPresentation?.audioSuppressed){expeditionAudio.pause();return;}
 expeditionAudio.update({run,environment:model.environment(run),active:screen==='play'&&!modal&&!paused&&!resumeAwait&&!sceneWait()&&!summitPresentation,summitBeat:beat??summitPresentation?.beat??null});
}
function disposeSummitPresentation(){
 summitExperience?.destroy();summitExperience=null;summitPresentation=null;
 if(overlay.className==='summit-surface'){overlay.className='hidden';overlay.innerHTML='';}
 app.inert=false;previousFocus?.focus?.();
}
function finishSummitPresentation(){
 if(!summitPresentation)return;
 disposeSummitPresentation();input={held:false,u:0,reach:0,slow:input.slow};queue={};pointer=null;paused=false;resumeAwait=false;accumulator=0;prevFrame=performance.now();
 if(run.finished){result();return;}
 syncExpeditionAudio('return');persist();renderHud();ensureGameLoop();
}
function showSummitPresentation(saved=null){
 if(!run?.summit||summitPresentation)return;
 summitShown=true;pointer=null;input.held=false;input.u=0;input.reach=0;queue={};accumulator=0;
 previousFocus=document.activeElement;app.inert=true;photoBridge?.pause();
 let entryImage=null;try{entryImage=canvas?.toDataURL?.('image/jpeg',.8)??null;}catch{}
 summitPresentation={kind:'summit',arrival:saved?.arrival??getJourneyTime(run),beat:'arrival'};overlay.className='summit-surface';overlay.innerHTML='';
 summitExperience=mountSummitExperience(overlay,{practice:!!practice,arrival:summitPresentation.arrival,entryImage,entryGraded:!!entryImage,onBeat:beat=>{if(summitPresentation)summitPresentation.beat=beat;if(beat!=='return')syncExpeditionAudio(beat);},onMotionStop:reason=>{if(reason==='skip'&&summitPresentation)summitPresentation.audioSuppressed=true;expeditionAudio.pause();},onReturn:finishSummitPresentation});
 persist();
}
function settlePracticeReturn(){
 if(!practice||!run)return;
 practiceReturnStartedAt??=run.time;const began=run.time;let n=0;
 while(!run.finished&&n++<6000)model.step(run,{},.05);
 practiceReturnSkippedSeconds+=run.time-began;
 if(run.finished)result();
}
function endPractice(){
 if(!practice)return;input.held=false;input.u=0;input.reach=0;pointer=null;model.requestRetreat(run);settlePracticeReturn();
}
function clockModal(){const t=getJourneyTime(run);modalOpen('reading','这一趟的山中时间',`<p>出发：${esc(run.departure?.date||config.date)} ${esc(run.departure?.time||config.hour)}<br>现在：${esc(t.dayLabel)} ${esc(t.time||'—')} · ${esc(t.lightLabel)}</p><p>这是压缩行程：1秒操作对应2分钟山中时间。长途跋涉与适应过程已省略。休息和失误会耗时，暂停与教程会冻结。</p><p class="muted">明暗、温度和风随山中时间变化。体力与供氧是本局游戏预算；供氧栏的秒数表示还能操作多久。</p>`,[fieldReturnAction()]);}

function top(back,title,right=''){return `<header class="topbar">${back?`<button class="iconbtn" data-action="${back}" aria-label="返回">${icon('arrow-left')}</button>`:`<span class="brand-mark">${icon('mountain-snow')}</span>`}<div class="brand">${title}</div><div class="topbar-actions">${right}</div></header>`;}

function nav(active){return navigation(active==='journeys'?'profile':active);}

function forecastCard(selectedPlan=plan){const cold=selectedPlan.forecast==='cold';return `<div class="forecast"><div class="forecast-main"><span class="forecast-icon">${icon(cold?'wind':'thermometer-snowflake')}</span><div><strong>${cold?'风寒窗口':'晴冷窗口'}</strong><p>大本营出发 ${Math.round(selectedPlan.outlook.startTempC)}°C</p></div><span class="forecast-range" aria-label="当日全线气温范围">${selectedPlan.preview.temperatureRange}</span></div><div class="forecast-meta"><span>${esc(selectedPlan.preview.surface)}</span><span>游戏预报 · ${esc(selectedPlan.preview.departureLight)}出发</span></div><p class="forecast-time-trend">${esc(selectedPlan.preview.timeTrend)}</p><p class="clock-footnote">停步时山中时间继续，暂停时冻结。</p></div>`;}

function departureForConfig(selected=config){
 const base=getDeparturePlan(selected.date,selected.hour),winter=selected.variant==='winter';
 const forecast=winter?'cold':base.forecast,temperatureOffset=base.temperatureOffset-(winter?5:0);
 const snapshot={...base,variant:selected.variant,forecast,temperatureOffset,surfaceReport:winter?'cold':base.surfaceReport};
 const outlook=getAlpineOutlook(snapshot,8848.86-5255.855);
 // Equipment checks need the same high-ridge gust sample as the walking rules.
 const ridge=model.makeRun({...snapshot,config:{gameplayProfile:'immersive-v4'}});
 let gust=0;for(let t=0;t<36;t++)gust=Math.max(gust,Math.abs(model.environment(ridge,'ridge',t,3).wind));
 return {...snapshot,outlook:{...outlook,ridgeGustMps:gust},preview:{...base.preview,
  temperatureRange:'全线 '+outlook.minTempC+'～'+outlook.maxTempC+'°C',windTrend:'山脊风口更强；根据沿途飘雪判断阵风与风歇。',
  ...(winter?{surface:'冬季冰雪 · 暴露处更冷',summary:'冬季风寒增强，高处等待会花更多身体余量。'}:{})}};

}
function saveConfig(){try{localStorage.setItem('mocklife-config-v5',JSON.stringify(config));localStorage.setItem('mocklife-expedition-v9',JSON.stringify(config));}catch{}}
function saveTravel(){try{localStorage.setItem('mocklife-travel-v5',JSON.stringify(travel));}catch{}}
function leaveExplore(){
 disposeRegional(true);
 if(screen==='profile')profileScroll=$('.profile-v5')?.scrollTop||0;
 globeTicket++;if(globeController){worldView=globeController.getView();globeController.destroy();globeController=null;}
 avatarTicket++;avatarController?.destroy();avatarController=null;
}
function currentParticipant(){const person=campPacking?.save.session.snapshot||config;return getParticipant({bodyId:person.body,techniqueId:person.technique});}
function accessForVariant(variant=config.variant){const person=currentParticipant();return getRouteAccess({history,travel,body:person.body,skills:person.skills,variant});}
function requirementsHtml(access){return `<div class="requirement-list">${access.requirements.map(r=>`<div class="requirement-item ${r.met?'met':''}"><span>${icon(r.met?'check':'mountain-snow')}</span><div><strong>${esc(r.label)}</strong><small>${r.kind==='season'?(r.met?'已有完整夏季记录':'需要夏季登顶并独立返回；练习不计入'):r.kind==='skill'?`当前${r.actual>=2?'熟练':r.actual>=1?'入门':'未评估'} · 需要${r.required>=2?'熟练':'入门'}`:`当前 ${r.actual??'未配置'} · 要求 ${r.required}${r.kind==='experience'?' 米级经历':''}`}</small></div></div>`).join('')}</div>`;}
function showRouteAccess(){
 const a=accessForVariant(),needsSummer=config.variant==='winter'&&!hasSummerCompletion(history,travel),panel=a.requirements.some(r=>!r.met&&r.kind==='skill')?'skills':a.requirements.some(r=>!r.met&&r.kind==='body')?'body':'travel';
 const label=a.allowed?'准备这次出发':needsSummer?'先完成夏季路线':panel==='skills'?'查看我的技能':panel==='body'?'查看我的身体档案':'查看我的探索资历';
 modalOpen('reading',a.name,`<p class="requirement-intro">${esc(a.reason)}</p>${requirementsHtml(a)}${config.variant==='winter'&&history.some(h=>!h.practice&&h.outcome==='complete'&&!h.variant)?'<p class="muted">旧版本的登顶记录仍保留，但当时未记录季节，不能认定为夏季完成记录。</p>':''}<p class="muted">经历、身体和技能分别检查。游戏资历不代表现实证书或真实登山履历。</p>`,[{label,primary:true,action:()=>{closeModal();if(a.allowed)prepare();else if(needsSummer){config.variant='summer';config.date='2026-07-15';saveConfig();detail();}else{profilePanel=panel;profile();}}},{label:'留在当前页面',cancel:true,action:closeModal}]);
}
function ensureRouteAccess(){if(accessForVariant().allowed)return true;showRouteAccess();return false;}
function setVariant(variant){config.variant=variant==='winter'?'winter':'summer';config.date=config.variant==='winter'?'2026-12-15':'2026-07-15';saveConfig();if(screen==='detail'){refreshDetailState();}else detail();}
function routeVariantMarkup(){const winter=accessForVariant('winter'),current=accessForVariant();return `<div class="variant-switch" aria-label="珠峰路线版本"><button data-variant="summer" class="${config.variant==='summer'?'active':''}" aria-pressed="${config.variant==='summer'}">夏季体验<small>起步路线 · 可以练习</small></button><button data-variant="winter" class="${config.variant==='winter'?'active':''}" aria-pressed="${config.variant==='winter'}">冬季进阶<small>${winter.allowed?'资格已满足':'查看解锁条件'}</small></button></div><div class="route-access-note">${config.variant==='winter'?'严冬条件提高受冷与风口压力。':`当前高海拔经历：${Number.isFinite(travel.highAltitudeMeters)?travel.highAltitudeMeters.toLocaleString()+'米级（预设）':'尚未配置'}；出发前检查本路线条件。`}<br><button data-action="route-access">${current.allowed?'查看本路线的身体与技能条件':'条件未满足 · 查看具体要求'}</button></div>`;}
const stories = createStoryNavigation({
 host:app, places:()=>getExplorationProgress(history,travel).places,
 selectedPlace:()=>worldSelected,
 captureWorldBookmark:({leavingDocument=false}={})=>{
  const view=worldRenderer==='light'?{engine:'light',pose:lightWorld?.getView()}:continuousController?.captureWorldBookmark?.();
  if(!view?.pose)return null;
  const returnFrame=leavingDocument&&worldRenderer==='globe'?saveReturnFrame(continuousController?.captureReturnCanvas?.()):null;
  return {...view,region:worldBrowsingRegion,...(returnFrame?{returnFrame}:{})};
 },
 beforeHome:()=>{
  if(modal)closeModal();
  if(screen==='play')persist();
  leaveDetail();disposeUnifiedScene();screen='stories';run=null;canvas=null;
 },
 beforeHistoryChange:()=>{
  if(modal)closeModal();
  cwmController?.save();
  if(campPacking){campPacking=null;packingPrevious=null;packingNotice='';packingInspection=null;}
 },
 globe:(id,saved)=>{
  const place=getExplorationProgress(history,travel).places.find(p=>p.id===id && p.visible!==false);
  if(place)worldSelected=place.id;
  worldBookmark=place&&saved?.pose?.selectedId===place.id?saved:null;
  if(worldBookmark?.engine==='light')lightView=worldBookmark.pose;
  worldBrowsingRegion=worldBookmark?.region||null;if(worldBookmark)worldMode=worldBookmark.pose.mode;
  world({fromCover:true});
 },
 explore:(id,visit)=>{worldSelected=id;previewPlace(id,visit.routeId,visit);},
 profile:()=>profile(),
 directory:showWorldDirectory,
 directoryPassport:()=>showPassportSettings({returnToList:true}),
});
function returnFromVisit(options){
 if(stories.leavePlace()||stories.leaveProfile())return;
 world(options);
}
function world({trailArrival=null,fromCover=false}={}){
 warmWorldBoot();
 passportListReturn=false;
 const fromStage=screen;
 const observation=fromStage==='place-preview'?activityPreview?.getState():null;
 leaveDetail(true);screen='world';run=null;canvas=null;
 const progress=getExplorationProgress(history,travel);
 if(document.defaultView&&typeof window.WebGLRenderingContext==='undefined')worldRenderer='light';
 const presentation=continuousController?.getPresentationProgress();
 const surfaceReady=worldRenderer==='globe'&&presentedWorldSurface(presentation);
 const showTrailArrival=worldRenderer==='globe'&&trailArrival;
 app.innerHTML=worldScreen({progress,selectedId:worldSelected,saved:activeMetric(),navigation:nav('world'),mode:worldMode,browsingRegion:worldBrowsingRegion,
  surfaceReady,trailArrival:showTrailArrival,openingGlobe:worldRenderer==='globe'&&!continuousController&&!lightView&&worldSelected==='everest'});
 if(showTrailArrival){
  const reference=$('.world-trail-arrival');
  if(!trailArrival.complete||trailArrival.naturalWidth)reference.append(trailArrival);
 }
 if(!surfaceReady&&worldRenderer==='globe'&&worldBookmark?.returnFrame)mountReturnFrame($('.world-reference'),worldBookmark,unifiedStage(true));
 $('.world-v7')?.classList.add('world-v9');mountWorld({returningFromTrail:!!trailArrival,fromCover});
 if(fromStage==='detail'||fromStage==='prepare')requestWorldCamera('mode',{mode:'overview'});
 // Opening a local cover can pause an earlier flight before the terrain
 // request finishes. Reacquire the selected place when leaving that cover.
 else if(fromStage==='place-preview'&&!observation?.geographicIntent)requestWorldCamera('select',{placeId:worldSelected});
}
function fallbackToLightWorld(){
 const intent=worldCameraNavigation.snapshot().pending;
 worldRenderer='light';
 if(continuousController)disposeUnifiedScene();
 world();
 if(intent)requestWorldCamera(intent.action,{placeId:intent.placeId,mode:intent.mode,detail:intent.detail});
}
function releaseLightWorld(){
 lightTicket++;
 if(lightWorld){lightView=lightWorld.getView();lightWorld.destroy();lightWorld=null;}
}
async function mountLightWorldView(){
 const host=unifiedStage(true);if(!host)return null;
 if(lightWorld){if(!modal&&!document.hidden)lightWorld.resume();return lightWorld;}
 const ticket=++lightTicket;
 try{
  const {mountLightWorld}=await import('./light-world.mjs?build=khumbu-field-30');
  if(ticket!==lightTicket||screen!=='world'||worldRenderer!=='light')return null;
  host.dataset.stage='world';
  lightWorld=mountLightWorld(host,{points:WORLD_PLACES,selectedId:worldSelected,hasPassport:travel.passport,initialView:lightView,labelObstacles:worldLabelObstacles,
   onSelect:id=>selectWorldPlace(id,{fly:false}),onRegion:worldRegion,onPlaceList:worldList});
  $('.world-reference')?.setAttribute('hidden','');
  if(modal||document.hidden)lightWorld.pause();
  syncWorldCameraStatus();worldCameraNavigation.flush();return lightWorld;
 }catch{
  worldRenderer='globe';
  continuousSceneState={state:'error',message:'地图暂未载入，可重试或从全部体验继续'};
  const page=$('.world-v7');if(page)page.dataset.renderer='globe';
  syncWorldCameraStatus();
  return null;
 }
}
function mountWorld({returningFromTrail=false,fromCover=false}={}){
 const page=$('.world-v7');if(page)page.dataset.renderer=worldRenderer;
 ensureWorldDepthControls();resetDepthButton();mountUnifiedScene('world',false);
 if(getTrail(worldSelected)&&!returningFromTrail&&!fromCover)requestWorldCamera('select',{placeId:worldSelected});
}

function ensureWorldDepthControls(){
 if(typeof document.createElement!=='function')return;
 const tools=$('.atlas-view-tools');if(!tools||tools.querySelector('[data-world-depth]'))return;
 tools.insertAdjacentHTML('beforeend',`<button id="world-depth-closer" data-world-depth="closer" class="world-depth-control" aria-label="继续靠近，查看地表细节">${icon('arrow-down')}<span>靠近</span></button><button data-world-depth="perspective" class="world-depth-control regional-perspective" aria-label="从上方俯瞰当前地点">${icon('mountain-snow')}<span>俯瞰</span></button>`);
}
function updateRegionalView(info){
 if(screen!=='world')return;worldMode='orbit';regionalView={...info.view};
 const page=$('.world-v7');page?.setAttribute('data-tier',regionalLoading?'regional-loading':'regional');page?.setAttribute('data-mode','orbit');page?.setAttribute('data-selection',info.counts?.selectedVisible?'onscreen':'offscreen');
 setWorldPrompt(info.detail==='street'?'街区视野 · 拖动继续探索':info.detail==='terrain'?'山地视野 · 走近山体观察':'地表视野 · 继续靠近');
 const mode=$('#world-mode-button');if(mode){mode.dataset.worldMode='overview';mode.setAttribute('aria-label','返回全球视角');mode.innerHTML=icon('earth')+'<span>地球</span>';}
 const closer=$('#world-depth-closer');if(closer){const limit=info.view.maxZoom||19,atLimit=info.view.zoom>=limit-.05,scene=atLimit&&limit<19&&worldSelected==='everest';closer.disabled=atLimit&&!scene;closer.dataset.worldDepth=scene?'scene':'closer';closer.setAttribute('aria-label',scene?'走进珠峰山体，观察更近的细节':closer.disabled?'已到最细街区视野':'继续靠近，查看地表细节');const text=closer.querySelector('span:not(.icon)');if(text)text.textContent=scene?'看山体':'靠近';}
 const perspective=$('[data-world-depth="perspective"] span:not(.icon)');if(perspective)perspective.textContent='俯瞰';
}
function disposeRegional(preserve=false){
 regionalTicket++;regionalLoading=false;
 if(regionalController){if(preserve)regionalView=regionalController.getView();regionalController.destroy();regionalController=null;}
 if(!preserve)regionalView=null;
 $('#world-regional')?.remove?.();$('#world-depth-transit')?.remove?.();
}
function enterRegional(){return requestWorldCamera('closer');}
function exitRegional(info={}){return requestWorldCamera('mode',{mode:info.overview?'overview':'orbit'});}
function resetDepthButton(){const button=$('#world-depth-closer');if(button){button.disabled=false;button.dataset.worldDepth='closer';button.setAttribute('aria-label','继续靠近，查看地表细节');const text=button.querySelector('span:not(.icon)');if(text)text.textContent='靠近';}}
function worldDepthAction(action){return requestWorldCamera(action==='perspective'?'top':'closer');}
// Keep only the selected walking place's decoded orbital frame.
let trailArrivalImage=null;
function warmTrailArrival(id){
 if(!getTrail(id)||worldRenderer!=='globe'||typeof window.WebGL2RenderingContext==='undefined')return null;
 if(trailArrivalImage?.dataset.place!==id){
  const image=new Image();
  image.alt='';image.dataset.place=id;image.fetchPriority='high';
  image.src=`./assets/world/arrival/${encodeURIComponent(id)}.webp`;
  image.decode().catch(()=>{});
  trailArrivalImage=image;
 }
 return trailArrivalImage;
}
function selectWorldPlace(id,{fly=true}={}){const place=getExplorationProgress(history,travel).places.find(p=>p.id===id&&p.visible!==false);if(!place)return;warmTrailArrival(id);worldSelected=id;worldBrowsingRegion=null;$('.world-v7')?.setAttribute('data-browse','destination');const view=(worldRenderer==='light'?lightWorld:continuousController)?.getView();warmSelectedPlace(place,{preferStill:worldRenderer==='light'});if(fly&&(getTrail(id)||view?.selectedId!==id||view?.mode==='overview'||(id==='everest'&&worldRenderer==='globe'&&(view?.range??Infinity)>25000)))requestWorldCamera('select',{placeId:id});updateWorldMode({mode:'orbit'});$('#world-dock').innerHTML=worldDock(place,activeMetric());const marker=$('.world-reference-selection');if(marker)marker.innerHTML=worldReferenceMarker(place);}
function updateWorldMode(info){
 if(info.mode==='regional'){updateRegionalView(info);return;}
 worldMode=info.mode==='overview'?'overview':'orbit';$('.world-v7')?.setAttribute('data-mode',worldMode);$('.world-v7')?.setAttribute('data-selection',info.counts?.selectedVisible===false?'offscreen':'onscreen');
 const button=$('#world-mode-button');if(button){const next=worldMode==='orbit'?'overview':'orbit';if(button.dataset.worldMode!==next){button.dataset.worldMode=next;button.setAttribute('aria-label',next==='overview'?'切换全球总览':'回到轨道视角');button.innerHTML=icon(next==='overview'?'earth':'expand')+`<span>${next==='overview'?'全球':'轨道'}</span>`;}}
}
function atlasSheet(title,html){
 modalOpen('atlas',title,html,[{label:'关闭',action:closeModal}]);modal.atlas=true;if(screen==='detail'||screen==='prepare')overlay.classList.add('is-summit');const dialog=overlay.querySelector('.dialog');dialog?.classList.add('atlas-dialog');dialog?.setAttribute('tabindex','-1');dialog?.focus({preventScroll:true});
 const handle=overlay.querySelector('[data-sheet-handle]');if(handle){let start=null;handle.addEventListener('pointerdown',e=>{start=e.clientY;handle.setPointerCapture?.(e.pointerId);});handle.addEventListener('pointermove',e=>{if(start===null)return;const dy=Math.max(0,e.clientY-start);if(dialog)dialog.style.transform=`translateY(${Math.min(180,dy)}px)`;});const end=e=>{if(start===null)return;const distance=e.clientY-start;start=null;if(distance>65)closeModal();else if(dialog)dialog.style.transform='';};handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',()=>{start=null;if(dialog)dialog.style.transform='';});}
}
function openWorldDirectory(){
  stories.openWorldDirectory(worldSelected);
}
function showWorldDirectory(entry){
 // The catalog has its own layout and filters. Only its document is embedded;
 // destination, passport and scene routes remain owned by the parent app.
 const saved=entry.worldBookmark;
 if(continuousController&&saved&&!continuousController.matchesBookmark?.(saved))disposeUnifiedScene();
 leaveDetail();screen='directory';canvas=null;run=null;
 const frame=document.createElement('iframe');
 frame.title='地点目录';frame.dataset.worldDirectory='true';
 frame.style.cssText='display:block;width:100%;height:100dvh;border:0;background:#f7f8f4;pointer-events:auto';
 const directoryUrl=new URL('./field-atlas/directory.html',location.href);
 directoryUrl.search=entry.directoryView?.search||'';
 directoryUrl.searchParams.set('build','interaction-73');
 frame.dataset.scroll=String(entry.directoryView?.y||0);
 frame.addEventListener('worlddirectory',event=>{
  if(screen!=='directory'||!frame.isConnected)return;
  const {action,view,id}=event.detail;
  if(action==='back'){window.history.back();return;}
  if(action==='view'||action==='collection'){stories.directoryView(view,action==='collection');return;}
  if(action==='passport')stories.visitFromDirectory(null);
  if(action==='place'&&WORLD_PLACES.some(place=>place.id===id))stories.visitFromDirectory(id);
 });
 frame.src=directoryUrl.href;app.replaceChildren(frame);frame.focus({preventScroll:true});
}
function worldList(ids=null){
 worldFilters.ids=Array.isArray(ids)?ids:null;worldFilters.query='';if(ids){worldFilters.kind='all';worldFilters.activity='all';worldFilters.region='all';worldFilters.onlyPlayable=false;}
 showFilteredWorldList();
}
function showFilteredWorldList(){
 const progress=getExplorationProgress(history,travel);atlasSheet('探索地点',worldBrowser(progress,{...worldFilters,selectedId:worldSelected}));if(worldFilters.ids)globeController?.resume();
}
function worldRegion(group){
 const nearby=typeof group.region==='string'&&group.region.startsWith('nearby:'),progress=getExplorationProgress(history,travel);
 const ids=nearby&&Array.isArray(group.ids)?progress.places.filter(p=>p.visible!==false&&group.ids.includes(p.id)).map(p=>p.id):null;
 worldFilters={query:'',kind:'all',activity:'all',region:nearby?'all':group.region,onlyPlayable:false,ids};
 worldBrowsingRegion={region:group.region,name:group.name,ids};$('.world-v7')?.setAttribute('data-browse','region');
 const place=getExplorationProgress(history,travel).places.find(p=>p.id===worldSelected);$('#world-dock').innerHTML=worldDock(place,activeMetric(),worldBrowsingRegion);
}
function refreshWorldResults(){
 const progress=getExplorationProgress(history,travel),results=$('#world-browser-results');results.innerHTML=browserResults(progress.places,{...worldFilters,selectedId:worldSelected});results.scrollTop=0;const count=filterWorldPlaces(progress.places,worldFilters).filter(p=>p.visible!==false).length;$('#world-result-count').textContent=`${count} 处`;
 overlay.querySelectorAll('[data-world-kind]').forEach(button=>{button.classList.toggle('active',button.dataset.worldKind===worldFilters.kind);button.setAttribute('aria-pressed',String(button.dataset.worldKind===worldFilters.kind));});
 overlay.querySelectorAll('[data-world-activity]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.worldActivity===worldFilters.activity)));
 const filterLabel=overlay.querySelector('.destination-browser-filter-state');if(filterLabel)filterLabel.textContent=worldFilterLabel(worldFilters);
 const playable=overlay.querySelector('[data-atlas-action="playable-filter"]');playable?.classList.toggle('active',worldFilters.onlyPlayable);playable?.setAttribute('aria-pressed',String(worldFilters.onlyPlayable));
}
function atlasAction(action){
 if(action==='close')return closeModal();
 if(action==='reset-view'){closeModal();selectWorldPlace(worldSelected);requestWorldCamera('reset');return;}
 if(action==='source'){closeModal();worldSource();return;}if(action==='passport')return showPassportSettings({returnToList:true});
 if(action==='clear-query'){$('#world-query').value='';worldFilters.query='';}
 if(action==='reset-filters'){worldFilters={query:'',kind:'all',activity:'all',region:'all',onlyPlayable:false,ids:worldFilters.ids};$('#world-query').value='';$('#world-region').value='all';}
 if(action==='playable-filter')worldFilters.onlyPlayable=!worldFilters.onlyPlayable;
 if(action==='collection-world'){
  worldFilters={...worldFilters,query:'',ids:null,region:'all',kind:'all',onlyPlayable:false};
  showFilteredWorldList();return;
 }
 if(action==='all-places')return openWorldDirectory();
 refreshWorldResults();
}
window.addEventListener('pageshow',event=>{
  if(!event.persisted||!['world','spatial-detail','profile'].includes(screen))return;
  try{
    const saved=readSavedTravel(JSON.parse(localStorage.getItem('mocklife-travel-v5')||'{}'));
    if(saved.passport!==travel.passport)location.reload();
  }catch{}
});
function openDeparture(){departureDraft={...config};atlasSheet('天气与出发时间',departureContent({config:departureDraft,forecast:forecastCard(departureForConfig(departureDraft))}));modal.kind='departure';}
function setDepartureVariant(variant){
 if(!departureDraft||modal?.kind!=='departure'||!['summer','winter'].includes(variant))return;
 const winter=variant==='winter',min=winter?'2026-12-01':'2026-06-01',max=winter?'2027-02-28':'2026-08-31',date=departureDraft.date;
 departureDraft={...departureDraft,variant,date:date>=min&&date<=max?date:winter?'2026-12-15':'2026-07-15'};
 const field=$('#departure-date');field.setAttribute('min',min);field.setAttribute('max',max);field.value=departureDraft.date;
 for(const button of overlay.querySelectorAll('[data-departure-variant]'))button.setAttribute('aria-pressed',String(button.dataset.departureVariant===variant));
 $('#forecast-card').innerHTML=forecastCard(departureForConfig(departureDraft));
}
function applyDeparture(){
 if(!departureDraft||modal?.kind!=='departure'||!departureChanged({target:{id:'departure-hour'}}))return;
 const selected={variant:departureDraft.variant,date:departureDraft.date,hour:departureDraft.hour};config={...config,...selected};plan=departureForConfig();saveConfig();closeModal();
 if(screen==='detail')refreshDetailState();if(screen==='prepare'){$('#packing-route-season').textContent='珠峰南坡 · '+(config.variant==='winter'?'冬季':'夏季');$('#packing-window-time').innerHTML=esc(config.hour)+' <span aria-hidden="true">↗</span>';$('#packing-window-summary').textContent=plan.preview.departureLight+'出发 · '+plan.preview.temperatureRange+' · 游戏预报';refreshPacking();}
}
let trailPage=null;
let cwmController=null,cwmTicket=0;
function disposeWesternCwm(){cwmTicket++;cwmController?.destroy();cwmController=null;}
function activeMetric(){
 try{
  // The scene validates surveyed ground after it loads. Only advertise resumable metric sessions here.
  const saved=unpackTrail(localStorage.getItem(SOUTH_KEY),()=>true);
  return saved.status==='ok'&&(saved.session.leg!=='done'||!history.some(record=>record.id===saved.session.id));
 }catch{return false;}
}
function rememberMetric(h){if(history.some(x=>x.id===h.id))return true;const next=[h,...history].slice(0,15);try{localStorage.setItem('mocklife-history-v11',JSON.stringify(next));}catch{return false;}history=next;travel=rememberRouteCompletions(travel,history);saveTravel();return true;}
async function enterWesternCwm(direct=false,full=false,segmented=false){
 if(!accessForVariant().allowed){
  const saved=segmented?unpackTrail(localStorage.getItem((await import('./everest-stages.mjs')).stageSaveKey),()=>true):null;
  if(!(segmented?saved.status==='ok':full&&activeMetric())){detail();showRouteAccess();return;}
 }
 if(modal)closeModal();leaveDetail();disposeUnifiedScene();screen='western-cwm';const ticket=++cwmTicket;
 const time=direct&&!localStorage.getItem('mocklife-expedition-v9')?'08:30':config.hour,departure=departureForConfig({...config,hour:time});
 const loadout=createEquipmentSnapshot(currentLoadout(),equipmentEnvironment());
 if(full&&!segmented){try{const saved=JSON.parse(localStorage.getItem(SOUTH_KEY)||'null');if(saved?.session?.leg==='done'&&history.some(r=>r.id===saved.session.id))localStorage.removeItem(SOUTH_KEY);}catch{}}
 const snapshot=trailSnapshot(currentParticipant(),loadout,departure,full);
 const params=new URLSearchParams(window.location.search);
 try{const [{mountCwmWalk},routeUi,stages]=await Promise.all([
  import('./cwm-ui.mjs?build=khumbu-camera-33b'),
  segmented?import('./everest-stage-hud.mjs'):full?import('./traverse-hud.mjs?build=khumbu-camera-33'):null,
  segmented?import('./everest-stages.mjs'):null]);if(ticket!==cwmTicket||screen!=='western-cwm')return;
  if(segmented&&!document.querySelector('link[data-stage-walk]')){
   const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href=new URL('./everest-stages.css?build=stages-74',import.meta.url).href;sheet.dataset.stageWalk='';document.head.append(sheet);
  }
  const returnLabel=segmented?'返回珠峰路线':stories.fromStoryScene()?'返回故事':stories.atEverestScene()?'保存并返回路线':null;
  cwmController=mountCwmWalk(app,{snapshot,full,stages,returnLabel,routeHud:segmented?routeUi.attachStageHud:routeUi?.attachTraverseHud,onRecord:segmented?null:rememberMetric,qa:params.get('qa')==='1',storage:window.localStorage,onExit:(opts={})=>{disposeWesternCwm();if(opts.campKit)return openCampFitting(opts.campKit,stages?.stageSaveKey);if(opts.retry)return enterWesternCwm(direct,full,segmented);
   if(segmented){if(opts.restartStages){try{localStorage.removeItem(stages.stageSaveKey);}catch{}return enterWesternCwm(direct,true,true);}detail();return;}if(opts.world||stories.atEverestScene()){returnFromVisit();return;}detail();}});
 }catch(error){if(ticket!==cwmTicket)return;app.innerHTML='<section class="screen"><div class="page-content"><p>路段暂未展开。</p><button class="textbtn" data-action="'+(stories.atEverestScene()?'world':'detail')+'">'+(stories.fromStoryScene()?'返回故事':'返回珠峰路线')+'</button></div></section>';console.warn('西冰斗未载入',error);}
}
function openRouteBrief(){atlasSheet('珠峰路线',routeContent({locate:$('.detail-map-page')?.dataset.reference==='terrain'}));}
function focusDestinationRoute(){
 if(modal)closeModal();if(screen!=='detail')return;
 const page=$('.detail-map-page');
 const canLocate=continuousController&&(page?.dataset.reference==='terrain'||page?.dataset.terrainReady==='true');
 if(canLocate){stopMassifReference();page.dataset.reference='terrain';}
 openRouteBrief();
 if(canLocate)modal.showRouteOnReturn=true;
}
function moreDestination(){
 modalOpen('navigation','珠峰工具','',[
  ...(!activeMetric()?[{label:'出发前身体与装备',action:()=>{closeModal();prepare();}}]:[]),
  {label:'分段试走 · 大本营至洛子壁',action:()=>enterWesternCwm(false,true,true)},
  {label:'路线说明',action:openRouteBrief},
  {label:'地点档案与地图',action:()=>{if(stories.atEverestRoute()){closeModal();stories.openEverestArchive();}else placeReading('everest');}},
  {label:'单关练习',action:practiceModal},
  {label:'观察视角',action:terrainViews},
  {label:'数据来源与精度',action:terrainSource},
  {label:'返回山体',cancel:true,action:closeModal},
 ]);
}
async function placeReading(id){
 const opening=modal,ticket=activityPreviewTicket,place=WORLD_PLACES.find(row=>row.id===id);
 const data=await loadPlaceObservation(place).catch(()=>null);
 if(opening!==modal||ticket!==activityPreviewTicket)return;
 if(!data)return modalOpen('reading','地点资料暂未载入','<p>返回山体后可以重试。</p>',[{label:'返回山体',cancel:true,action:closeModal}]);
 const reading=data.getPlaceReading(id);
 if(place&&reading)modalOpen('reading',`${place.shortName||place.name} · 地点资料`,data.renderPlaceChapters(place,reading,data.guide),[{label:'返回观察',primary:true,cancel:true,action:closeModal}]);
}
async function loadPlaceObservation(place){
 const [preview,readings,guide]=await Promise.all([import('./activity-preview.mjs?build=field-stories-55'),import('./place-readings.mjs?build=v21.2-20261105-route-stories'),import('./field-guide.mjs?build=khumbu-field-30').then(m=>m.loadFieldGuide(place.previewProfile.activity,place.id))]);
 return {...preview,guide,getPlaceReading:readings.getPlaceReading};
}
function terrainSource(){modalOpen('reading','山体与路线的来源',`<p>珠峰与昆布群峰使用 Pléiades 卫星立体高程和 Copernicus DEM，沿用地球背景的 Mapzen 高程与 OpenStreetMap 历史路线。预览按原地形比例绘制。</p><p class="muted">采样地形用于看山与理解路线；营地、近处道具与挑战是游戏表达。底图不是实时影像，不能用作现实登山导航。</p><div class="source-links"><a href="./assets/massif-preview/sources.html" target="_blank" rel="noopener">群峰高程、历史影像与环视视角署名</a><a href="./assets/everest-source.md" target="_blank" rel="noopener">数据来源、许可与采样精度</a><a href="./assets/photography/sources.html" target="_blank" rel="noopener">珠峰历史照片 · 摄影署名与许可</a><a href="./assets/everest-source.json" download>下载本预览的高程与路线数据</a></div>`,[{label:'回到山体',cancel:true,action:closeModal}]);}
function terrainViews(){if($('.detail-map-page')?.dataset.reference==='local')return modalOpen('reading','山体视角','<p>当前视角位于昆布冰川西侧。拖动环视群峰，双指调整视野。</p>',[{label:'回到群峰',primary:true,action:()=>{closeModal();massifPreview?.reset();if($('.detail-map-page')?.dataset.terrainReady==='true'){stopMassifReference();$('.detail-map-page').dataset.reference='terrain';selectTerrainView('south');}}},{label:'返回路线',cancel:true,action:closeModal}]);const options=[['south','主峰仰望'],['north','群峰纵深'],['top','俯瞰地形']];modalOpen('selection','换个角度，看见珠峰','<p class="muted">拖动可以自由观察，也可以选择一个预设视角。</p>',[...options.map(([view,label])=>({label,choice:true,selected:selectedView===view,action:()=>{closeModal();selectTerrainView(view);}})),{label:'保持当前视角',cancel:true,action:closeModal}]);}
function focusTerrainStop(id){if(modal){modal.showRouteOnReturn=false;closeModal();}if($('.detail-map-page')?.dataset.reference==='local'){const note=$('#route-focus-note');if(note){note.textContent='正在显示昆布冰川西侧的环视视角。请打开路线说明查阅分段位置。';note.classList.remove('hidden');}return;}(continuousController||terrainController)?.focusLandmark(id);const note=$('#route-focus-note');if(note){note.classList.add('hidden');note.textContent='';}}
function refreshDetailState(){
 plan=departureForConfig();const winter=config.variant==='winter',access=accessForVariant(),missing=access.requirements.find(r=>!r.met),hint=access.allowed?'身体与技能已就绪':missing?.id==='altitude'?`当前${Number.isFinite(travel.highAltitudeMeters)?travel.highAltitudeMeters.toLocaleString():'未配置'}米级 · 需要7,000米级`:access.reason;
 $('.detail-v6')?.classList.toggle('is-winter',winter);document.querySelectorAll('[data-variant]').forEach(b=>{const selected=b.dataset.variant===config.variant;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected));});
 const nodes={'#detail-season-state':winter?'冬季进阶':'夏季体验','#detail-environment-season':winter?'冬季':'夏季','#detail-access-hint':hint,'#detail-access-reason':hint,'#detail-primary':activeMetric()?'继续这趟旅程':access.allowed?'进入大本营':winter?'查看冬季条件':'查看出发条件','#detail-window-time':`${config.hour} · ${plan.preview.departureLight}`,'#detail-window-weather':`${plan.preview.temperatureRange} · 游戏天气`};for(const [selector,text]of Object.entries(nodes)){const element=$(selector);if(element)element.textContent=text;}
 const reason=$('#detail-access-reason');if(reason)reason.hidden=access.allowed||!!activeMetric();
 (continuousController||terrainController)?.setSeason?.(config.variant);
}
function worldSource(){
 if(screen==='world'){const credits=document.querySelector('.continuous-world-source');if(credits){const tools=document.querySelector('.world-discovery-tools');if(tools)tools.open=false;credits.hidden=false;credits.open=true;credits.querySelector('summary')?.focus({preventScroll:true});return;}}
 return modalOpen('reading','从太空，到脚下', '<p>拖动地球可以寻找地点，双指缩放可以观察周边。从太空到区域优先使用站内历史影像，靠近地点时再展开该处卫星图、山体或实景。</p><p class="muted">全球底图来自 NASA Earth Observatory 的 2004 年 7 月卫星合成影像。<a href="./assets/world/orbital-imagery/source.json" target="_blank" rel="noopener">影像出处与分辨率</a>。部分近地影像使用 EOX 2016 历史资料；斐济局部使用许可另列的 EOX 2024 历史影像补齐旧数据缺测，珠峰局部影像与地形来自仓库许可素材；它们常驻同一地理场景，接边逐渐融合。高程来自 Mapzen/Terrarium 与仓库珠峰DEM。山体近景仍有采样精度边界，不代表当前天气或实地导航。</p><p>探索护照展开境外地点信息；身体、技能与专项经历决定路线资格。新地点当前以介绍和预览为主，珠峰可完整试玩。</p>',[{label:'继续探索',cancel:true,action:closeModal}]);}
function showPassportSettings({returnToList=false}={}){
 if(modal)closeModal();
 passportListReturn=returnToList;profilePanel='travel';profile();
 const button=$('[data-action="toggle-passport"]');
 button?.scrollIntoView?.({block:'center'});button?.focus?.({preventScroll:true});
}
function togglePassport(){
 if(screen!=='profile'||profilePanel!=='travel')return;
 travel.passport=!travel.passport;saveTravel();cancelPlaceWarmup();
 // Discard a pending camera request and its visibility-filtered marker set.
 // The next world visit builds its markers from this preference. It cannot
 // briefly display an overseas selection or restore the previous foreign view.
 disposeUnifiedScene();releaseLightWorld();lightView=null;regionalView=null;worldView=null;worldBookmark=null;
 if(!travel.passport){
  if(!WORLD_PLACES.some(p=>p.id===worldSelected&&p.country==='CN'))worldSelected='everest';
  worldBrowsingRegion=null;worldMode='orbit';
  worldFilters={...worldFilters,query:'',ids:null,region:'all'};
 }
 const button=$('[data-action="toggle-passport"]');
 if(button){
  button.setAttribute('aria-checked',String(travel.passport));
  const value=button.querySelector('[data-passport-value]');if(value)value.textContent=travel.passport?'开启':'关闭';
 }
 const detail=$('#passport-visible-range');if(detail)detail.textContent=passportRangeLabel(travel.passport);
 const count=$('#profile-visible-count');if(count)count.textContent=String(getExplorationProgress(history,travel).discoveredCount);
}
function returnToPassportBrowser(){
 if(stories.inDirectoryPassport()){window.history.back();return;}
 const source=document.referrer?new URL(document.referrer):null;
 if(new URLSearchParams(location.search).get('view')==='passport'&&source?.origin===location.origin&&source.pathname.replace(/[.]html$/,'').endsWith('/field-atlas/directory')){
   window.history.back();return;
 }
 world();showFilteredWorldList();
}
let atlasIndex;
async function atlasJSON(path){const r=await fetch(path);if(!r.ok)throw Error(r.status+' '+path);return r.json();}
async function loadAtlasPlace(id){
 atlasIndex??=atlasJSON('./field-atlas/content/catalog.json').then(rows=>{
   const catalog=new Map(rows.map(place=>[place.id,place]));
   for(const place of visitWorldPlaces)catalog.set(place.id,visitAtlasPlace(place.id));
   return [...catalog.values()];
 }).catch(error=>{atlasIndex=null;throw error;});
 const local=visitAtlasPlace(id);
 const [catalog,place]=await Promise.all([atlasIndex,local??atlasJSON('./field-atlas/content/places/'+encodeURIComponent(id)+'.json')]);
 return {catalog,place};
}
async function previewPlace(id,variant,visit={}){
 const progress=getExplorationProgress(history,travel);
 const place=progress.places.find(p=>p.id===id);
 if(!place||place.visible===false){
   if(!progress.discoveredIds.includes(worldSelected))worldSelected='everest';
   return showPassportSettings();
 }
 const authored=sceneVisit(id);
 if(authored&&visit.startInScene){
   leaveDetail();
   disposeUnifiedScene();
   worldSelected=id;
   screen='scene-visit';
   run=null;
   canvas=null;
   sceneView=mountSceneVisit(app,authored,()=>returnFromVisit(),visit.sceneFromStory?'返回故事':'返回地点');
   return;
 }
 if(!visit.startInScene&&!visit.workOnly){
   if(stories.visitFromGlobe(id))return;
   // A location sheet can span multiple pages. Keep the actual covered world
   // paused at its last presented frame. History carries the same pose if reclaimed.
   const keepWorld=(screen==='world'&&visit.returnTo==='地球')||(screen==='directory'&&visit.returnTo==='地点目录');
   leaveDetail();if(!keepWorld)disposeUnifiedScene();worldSelected=id;screen='spatial-detail';run=null;canvas=null;
   const ticket=activityPreviewTicket;
   const hint=document.getElementById('place-detail-style-hint');
   if(hint && hint.rel!=='preload')hint.rel='preload';
   const pending=document.createElement('section');pending.className='atlas-opening';
   pending.innerHTML='<button class="atlas-back" type="button" aria-label="返回"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m14 5-7 7 7 7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button><header><span role="status">正在展开地点…</span><strong></strong></header>';
   pending.querySelector('strong').textContent=place.shortName||place.name||'';
   pending.querySelector('button').onclick=()=>returnFromVisit();
   app.replaceChildren(pending);
   try{
     const view=import('./field-atlas/ui/place-detail.mjs').then(async module=>{
       await module.preparePlaceDetailStyles();
       return module;
     });
     const [{mountPlaceDetail},data,{comparisons}]=await Promise.all([view,loadAtlasPlace(id),import('./field-atlas/media/comparisons.mjs')]);
     if(activityPreviewTicket!==ticket||screen!=='spatial-detail')return;
     const {catalog}=data;
     const info=atlasWithPosts(data.place,getStoryFeed(progress.places),visit.storyId,visit.frameIndex);
     const visibleIds=new Set(progress.discoveredIds);
     const visibleCatalog=catalog.filter(candidate=>visibleIds.has(candidate.id));
     const trailId=routeAtPin(id,variant),trail=getTrail(trailId);
     atlasView=mountPlaceDetail(app,info,{catalog:visibleCatalog,assetBase:new URL('./',location.href).href,
      canEnter:!visit.archiveOnly&&info.playable&&place.playable,archiveOnly:visit.archiveOnly,
      restore:visit.atlasState,returnLabel:visit.returnTo,
      specialMapUrl:id==='hida-furukawa-station'?'./field-atlas/special/'+id+'.html?embed=1':null,
      fieldEntry:point=>{const entry=fieldVisitAt(id,point);return entry?.routeId===trailId?entry:null;},
      trailStart:authored?null:trail?.start,hasTrailSave:!authored&&trail&&hasTrailSave(trailId),
      comparisons:comparisons[id]||[],compare:comparisons[id]?.[0],
      onBack:()=>returnFromVisit(),onPlace:(next,state)=>stories.openFromAtlas(next,state),
      onStory:(work,state)=>stories.openWork(work,state),
      onEnter:(_,state)=>{
       stories.saveAtlas(authored?{...state,returnFocus:'enter'}:state);
       if(authored){stories.enterTrail();return;}
       const target=fieldVisitAt(id,state.selected?.id);
       stories.enterTrail(trailId,target?.routeId===trailId?target.pointId:undefined);
      }
     });
   }catch(error){if(ticket===activityPreviewTicket){console.error(error);pending.querySelector('[role=status]').textContent='地点暂未载入。';const retry=document.createElement('button');retry.className='atlas-retry';retry.textContent='重新打开';retry.onclick=()=>previewPlace(id,variant,visit);pending.querySelector('header').append(retry);}}
   return;
 }
 if(getTrail(id)&&!visit.workOnly){
  if(modal)closeModal();
  leaveDetail();disposeUnifiedScene();worldSelected=id;screen='walking-trail';run=null;canvas=null;
  const trailArrival=warmTrailArrival(id);
  const storyPlace=stories.fromStoryPlace();
  trailPage=mountTrailPage(app,{
   exitLabel:storyPlace?'返回作品':'返回世界',id:routeAtPin(id,variant),
   fieldVisit:visit.fieldVisit,startInScene:visit.startInScene,sceneReturnLabel:visit.sceneFromStory?'返回故事':null,
   onStart:storyPlace?next=>stories.enterTrail(next):undefined,
   onLeaveWalk:storyPlace?()=>stories.leavePlace():undefined,
   onSelectRoute:next=>storyPlace?stories.selectTrail(next):previewPlace(id,next),
   profile:paceProfile(currentParticipant().body),onExit:()=>{
   const url=new URL(window.location.href);
   if(worldId(url.searchParams.get('place'))===id){url.searchParams.delete('place');window.history.replaceState(window.history.state,'',url);}
   returnFromVisit({trailArrival});
  }});
  return;
 }
 if(place.playable&&!visit.workOnly)return detail();
 if(worksByPlace.has(id)) {
  if(stories.visitFromGlobe(id))return;
  const available=getStoryFeed(getExplorationProgress(history,travel).places);
  const row=available.find(s=>s.id===visit.storyId && s.editionKind==='interest') ||
   (!visit.storyId && available.find(s=>s.placeId===id && s.editionKind==='interest'));
  if(row){
   leaveDetail();worldSelected=id;screen='interest-place';run=null;canvas=null;
   interestPage=mountInterestPlace(app,{story:row,available,scroll:visit.scroll,round:visit.round,depthOpen:visit.depthOpen,onDepth:open=>stories.rememberDepth(open),returnTo:visit.returnTo,onRound:r=>stories.rememberRound(r),
    canEnterScene:stories.canEnterScene(id),
    onAuthor:(author,scroll)=>stories.openWorkAuthor(row.id,author,scroll),
    onEnterScene:scroll=>stories.enterWorkScene(scroll),onOpenPlace:scroll=>stories.openWorkPlace(scroll),
    onExit:()=>returnFromVisit(),onRead:(next,scroll)=>stories.readRelated(next,scroll)});
   return;
  }
 }
 worldCameraNavigation.cancel();leaveDetail(true);continuousController?.pause();worldSelected=id;screen='place-preview';run=null;canvas=null;
 const ticket=activityPreviewTicket;
 const visible=()=>screen==='place-preview'&&ticket===activityPreviewTicket;
 app.innerHTML=`<section class="activity-preview" data-mode="scene">${placeReferenceImage(place)}<header class="ap-header"><button class="ap-back ap-glass" data-action="world" aria-label="${stories.fromStoryPlace()?'返回作品':'返回世界'}">←</button><div class="ap-title"><h1>${esc(place.shortName||place.name)}</h1></div></header></section>`;
 const data=await loadPlaceObservation(place).catch(()=>null);
 if(!visible())return;
 if(!data){$('.activity-preview').insertAdjacentHTML('beforeend','<div class="ap-status ap-glass" role="status">观察工具暂未载入。<button data-action="place-preview">重试</button></div>');return;}
 activityPreview=data.mountActivityPreview(app,{
  exitLabel:stories.fromStoryPlace()?'返回作品':'返回世界',
  place,reading:data.getPlaceReading(id),guide:data.guide,sceneElement:unifiedStage(true),loadStyles:false,autoFocus:false,preferStill:worldRenderer==='light',
  getSceneView:()=>continuousController?.getView({diagnostics:false}),
  onCameraRequest:async(request,{signal})=>{
   if(continuousController&&continuousSceneState.state==='error')disposeUnifiedScene();
   const controller=await mountUnifiedScene('place-preview',false);
   if(signal.aborted||!visible())return {accepted:false,reason:'cancelled'};
   if(!controller)return {accepted:false,reason:'unavailable',message:'三维地形暂未载入，可查看本地影像和地点资料。'};
   if(controller.getView().selectedId!==id){
    const selected=await controller.select(id,{detail:true});
    if(signal.aborted||!visible())return {accepted:false,reason:'cancelled'};
    if(!selected)return {accepted:false,reason:'unavailable'};
   }
   return controller.focusPreview(request,{signal});
  },
  onSceneVisibilityChange:({active,reason})=>{
   if(!visible()||reason==='destroy')return;
   if(active&&!document.hidden)continuousController?.resume();else continuousController?.pause();
  },
  onExit:()=>returnFromVisit(),
 });
 activityPreview.openInitialView();
}
function showPlaceInfo(id=worldSelected){
 const place=getExplorationProgress(history,travel).places.find(p=>p.id===id);if(!place||place.visible===false)return showPassportSettings();
 atlasSheet(place.name,conceptContent({...place,skills:(place.skills||[]).map(key=>SKILLS.find(x=>x.id===key)?.name||key)}));
}
function mountProfileAvatar(){
 const host=$('#avatar-viewer'),ticket=++avatarTicket;
 if(!host||typeof document.createElement!=='function')return;
 const control=$('.avatar-portrait-action'),note=$('.avatar-note');
 function updateView({state,portraitClose}){
  if(ticket!==avatarTicket||screen!=='profile')return;
  const interactive=state==='ready';
  host.dataset.profileView=interactive?'interactive':'still';
  if(control){
   control.hidden=!interactive;
   control.textContent=portraitClose?'返回半身':'看面容';
   control.setAttribute('aria-expanded',String(interactive&&!!portraitClose));
  }
  if(note)note.textContent=interactive?'左右拖动转身':'分身静像 · 预设穿戴';
 }
 if(typeof window.WebGL2RenderingContext!=='function'){updateView({state:'fallback'});return;}
 if(control){
  control.onclick=()=>avatarController?.togglePortraitView();
  control.onkeydown=event=>{if(event.key==='Escape'&&control.getAttribute('aria-expanded')==='true'){event.preventDefault();control.click();}};
 }
 import('./avatar-viewer.mjs?build=khumbu-field-30').then(async({mountAvatar})=>{
  if(ticket!==avatarTicket||screen!=='profile')return;
  const ctrl=await mountAvatar(host,{loadout:currentLoadout(),profilePortrait:true,onState:updateView});
  if(ticket!==avatarTicket||screen!=='profile'){ctrl.destroy();return;}
  avatarController=ctrl;
 }).catch(()=>updateView({state:'fallback'}));
}
function profile(){leaveDetail();screen='profile';run=null;canvas=null;app.innerHTML=profileScreen({config,history,saved:activeMetric(),panel:profilePanel,travel,passportListReturn,progress:getExplorationProgress(history,travel),profilePortrait:true});const page=$('.profile-v5');
 // Top-level tabs retain their destinations regardless of arrival path.
 if(page)page.scrollTop=profileScroll;mountProfileAvatar();}
function profileDataPanel(panel){profilePanel=['body','skills','travel'].includes(panel)?panel:'body';$('#profile-data').innerHTML=profileData({person:currentParticipant(),travel,panel:profilePanel,passportListReturn});document.querySelectorAll('[data-profile-panel]').forEach(b=>{b.classList.toggle('active',b.dataset.profilePanel===profilePanel);b.setAttribute('aria-pressed',String(b.dataset.profilePanel===profilePanel));});}
function qualificationSettings(){if(activeMetric())return profileSettings('body');modalOpen('selection','选择起步经历','<p>选择这位分身已有的高山经历。本版提供两份预设，后续可通过分级山峰旅程积累。</p>',[{choice:true,selected:travel.highAltitudeMeters===7000,label:'已有7,000米级经历 · 可体验珠峰',action:()=>{travel.highAltitudeMeters=7000;saveTravel();closeModal();profilePanel='travel';profile();}},{choice:true,selected:travel.highAltitudeMeters===5000,label:'5,000米级经历 · 继续积累高山经验',action:()=>{travel.highAltitudeMeters=5000;saveTravel();closeModal();profilePanel='travel';profile();}},{label:'保持当前资历',cancel:true,action:closeModal}]);}
function profileSettings(kind='body'){
 if(activeMetric()){modalOpen('reading','这一程的档案已经固定','<p>身体、技能和装备按出发时的档案结算。先继续并结束这趟旅程，再切换下一趟的试玩档案。</p>',[{label:'继续上次旅程',primary:true,action:()=>{closeModal();restore();}},{label:'返回',cancel:true,action:closeModal}]);return;}
 const from=screen,technique=kind==='technique',current=technique?config.technique:config.body;
 const ids=Object.keys(technique?TECHNIQUE_PROFILES:model.BODY_PROFILES);
 const gear=technique?null:currentLoadout();
 const choices=ids.map(id=>{
  const person=getParticipant({bodyId:technique?config.body:id,techniqueId:technique?id:config.technique});
  const capabilities=technique?null:departureMeasures(packingSnapshot(person,gear));
  return {choice:true,selected:id===current,label:presetComparison(person,capabilities,kind),action:()=>{
   if(id===current){closeModal();return;}
   if(technique)config.technique=id;else config.body=id;
   saveConfig();closeModal();
   if(from==='prepare')refreshPacking();
   else if(from==='detail')detail();
   else {
    profile();
    const trigger=technique?'technique-settings':'profile-settings';
    document.querySelector('[data-action="'+trigger+'"]')?.focus({preventScroll:true});
   }
  }};
 });
 const hint=technique?'点选档案，下次出发时使用。':'能力满分 100。点选档案，下次出发时使用。';
 modalOpen('selection',technique?'攀登技能':'身体档案','<p class="preset-intent">'+hint+'</p>',choices);
 overlay.classList.add('participant-picker');
}
function bodyMetricInfo(id){const metric=BODY_METRICS.find(x=>x.id===id);if(!metric)return;const value=currentParticipant().body[id];modalOpen('reading',metric.name,`<p><strong>${metric.active?esc(value)+(metric.unit==='kg'?' kg':' / 100'):'维度已预留，个人值尚未接入'}</strong></p><p>${esc(metric.description)}</p><p>${esc(metric.influence)}</p><p class="muted">来源：游戏预设。这里展示基础能力；本局疲劳、受冷与装备负荷影响有效能力。</p>`,[{label:'回到档案',cancel:true,action:closeModal}]);}
function allBodyData(){modalOpen('reading','身体数据与作用',BODY_METRICS.map(m=>`<div class="requirement-item"><div><strong>${esc(m.name)} · ${m.active?esc(currentParticipant().body[m.id])+(m.unit==='kg'?' kg':' / 100'):'待接入'}</strong><small>${esc(m.influence)}</small></div></div>`).join('')+'<p class="muted">体力、疲劳、受冷是本局状态。氧气余量属于装备资源；这些不会被当作永久身体素质。</p>',[{label:'回到档案',cancel:true,action:closeModal}]);}
function skillInfo(id){
 const def=SKILLS.find(s=>s.id===id);if(!def)return;
 const info=getSkillInfo(id,def.active?currentParticipant().skills[id]:null);
 const description=info.active?`<p><strong>${esc(info.sceneLabel)}</strong></p><p>${esc(info.sceneEffect)}</p>`:`<p>${esc(info.description)}</p><p>${esc(info.effect)}</p>`;
 modalOpen('reading',info.name,`<p><span class="tag">${esc(info.levelLabel)}</span></p>${description}`,[{label:'回到技能档案',cancel:true,action:closeModal}]);
}

function hasLegacySaved(){try{return !!localStorage.getItem('mocklife-run-v43');}catch{return false;}}
function detail(){
 const fromStage=screen;worldSelected='everest';
 if(config.variant==='summer'&&(config.date<'2026-06-01'||config.date>'2026-08-31'))config.date='2026-07-15';if(config.variant==='winter'&&(config.date<'2026-12-01'||config.date>'2027-02-28'))config.date='2026-12-15';leaveDetail(true);screen='detail';canvas=null;if(fromStage!=='prepare')selectedView='south';plan=departureForConfig();app.innerHTML=everestScreen({backTarget:stories.placeReturnLabel(),variant:config.variant,plan,access:accessForVariant(),altitude:travel.highAltitudeMeters,saved:!!activeMetric()});$('.detail-v8')?.classList.add('detail-v9');mountPreview();
}

function equipmentEnvironment(){return {routeProfile:ROUTE_VERSION,sceneTags:['alpine'],temperatureMin:plan.outlook.minTempC,wind:plan.outlook.ridgeGustMps};}
function currentLoadout(){return normalizeLoadout(campPacking?.draft||config.equipment||config.gear,equipmentEnvironment());}
function packingSnapshot(person,input){
 const kit=resolveEquipment(input,equipmentEnvironment()),loadout={...kit.loadout,totals:kit.totals};
 const camp=campPacking?.save?.session?.snapshot;
 return camp?{...camp,loadout,packKg:loadout.totals.weightKg}:trailSnapshot(person,loadout,plan);
}
function equipmentAssessment(routeProfile=ROUTE_VERSION){
 const p=currentParticipant(),loadout=currentLoadout(),environment={...equipmentEnvironment(),routeProfile};
 if(routeProfile===ROUTE_VERSION)environment.snapshot=packingSnapshot(p,loadout);
 return assessPreparation(p.body,p.skills,loadout,environment);
}
function setEquipmentDraft(loadout,notice=''){
 const normalized=normalizeLoadout(loadout,equipmentEnvironment()),next={...config,equipment:normalized,gear:normalized.presetId||'custom'};
 if(campPacking){campPacking.draft=normalized;packingNotice=notice;refreshPacking();return true;}
 // v9 is authoritative on load. A failed write cannot leave avatar and slots
 // announcing an outfit which will disappear as soon as this page reloads.
 try{localStorage.setItem('mocklife-expedition-v9',JSON.stringify(next));}
 catch{packingNotice='未能保存这次选择，原装备仍保留。请重试。';if(screen==='prepare')refreshPacking();return false;}
 config=next;packingNotice=notice;
 try{localStorage.setItem('mocklife-config-v5',JSON.stringify(config));}catch{}
 if(screen==='prepare')refreshPacking();
 return true;
}
function refreshPacking(){
 if(screen!=='prepare')return;const person=currentParticipant(),loadout=currentLoadout(),e=equipmentAssessment();
 const continuing=!campPacking&&activeMetric();
 $('#packing-slots').innerHTML=prepareSlots(loadout,equipmentEnvironment(),packingSlot);
 $('#packing-info').innerHTML=prepareInfo({person,loadout,evaluation:e,notice:packingNotice,locked:continuing,selectedSlot:packingSlot,canUndo:!!packingPrevious,inspectionSlot:packingInspection});
 $('#packing-undo-action').disabled=!packingPrevious;
 const inspectionButton=$('[data-action="packing-inspect"]');inspectionButton.textContent=packingInspection?'返回全身':'穿戴细节';inspectionButton.setAttribute('aria-pressed',String(!!packingInspection));
 const access=accessForVariant();
 $('#packing-footer-summary').innerHTML=packingSummary({person,loadout,evaluation:e,access,selectedSlot:packingSlot});
 const depart=$('#packing-depart');
 depart.disabled=!continuing&&(!access.allowed||!e.allowed);
 depart.textContent=campPacking?(depart.disabled?'需调整装备':'穿好，回到营地'):continuing?'继续当前旅程':depart.disabled?'暂不能出发':'启程';
 if(avatarController?.setLoadout){const result=avatarController.setLoadout(loadout);if(result.status==='error')$('#packing-appearance-state').textContent='外观尚未更新，可重新选择或返回后重试。';}
}
function mountPackingAvatar(){
 if(typeof document.createElement!=='function')return;const host=$('#packing-avatar'),ticket=++avatarTicket;
 import('./avatar-viewer.mjs?build=khumbu-field-30').then(async({mountAvatar})=>{if(ticket!==avatarTicket||screen!=='prepare')return;const ctrl=await mountAvatar(host,{theme:'expedition',loadout:currentLoadout(),onState:info=>{
  if(ticket!==avatarTicket||screen!=='prepare')return;
  if(info.state==='ready')host.querySelector('.packing-avatar-loading')?.remove();
  const status=$('#packing-appearance-state');
  if('inspectionSlot' in info){packingInspection=info.inspectionSlot;const inspect=$('[data-action="packing-inspect"]');if(inspect){inspect.textContent=packingInspection?'返回全身':'穿戴细节';inspect.setAttribute('aria-pressed',String(!!packingInspection));}}
  if(info.state==='fallback'){const label=host.querySelector('.packing-avatar-loading');if(label)label.textContent='分身外观暂未展开';if(status)status.textContent='装备选择可保留；人物外观尚未载入。';}
  else if(status)status.textContent=info.appearanceStatus==='applied'?'':info.appearanceStatus==='error'?'所选装备外观尚未显示，请重试。':'正在更新穿戴外观…';
 }});if(ticket!==avatarTicket||screen!=='prepare'){ctrl.destroy();return;}avatarController=ctrl;ctrl.setLoadout(currentLoadout());ctrl.focusSlot(packingSlot);}).catch(()=>{const label=host?.querySelector('.packing-avatar-loading');if(label)label.textContent='分身外观暂未展开';});
}
function openCampFitting(id,key=SOUTH_KEY){
 let original,save;
 try{original=localStorage.getItem(key);save=unpackTrail(original,()=>true);}catch{}
 if(save?.status!=='ok'||save.session.id!==id)return enterWesternCwm(false,true,key!==SOUTH_KEY);
 campPacking={original,save,key,draft:save.session.snapshot.loadout};
 packingSlot='footwear';packingPrevious=null;packingNotice='';
 prepare();
}
function returnFromCampFitting(apply){
 if(!campPacking)return;
 if(apply&&!equipmentAssessment().allowed)return;
 const key=campPacking.key??SOUTH_KEY;
 const result=finishCampFitting(localStorage,key,campPacking,apply?createEquipmentSnapshot(currentLoadout(),equipmentEnvironment()):null);
 if(result==='unavailable'){packingNotice='旅程暂时无法保存，点下方再试一次';refreshPacking();return;}
 campPacking=null;packingPrevious=null;packingNotice='';packingInspection=null;
 if(modal)closeModal();
 enterWesternCwm(false,true,key!==SOUTH_KEY);
}
function prepare(){
 if(!campPacking&&!ensureRouteAccess())return;leaveDetail(true);disposeUnifiedScene();screen='prepare';canvas=null;
 const seed=campPacking?.save.session.snapshot;
 const wardrobeConfig=seed?{...config,...seed,hour:[Math.floor(seed.hour),Math.round((seed.hour%1)*60)].map(x=>String(x).padStart(2,'0')).join(':')}:config;
 plan=departureForConfig(wardrobeConfig);
 packingInspection=null;
 app.innerHTML=prepareScreen({config:wardrobeConfig,person:currentParticipant(),plan});
 if(campPacking){
  $('.pw-stage-title h1').textContent='营地换装';
  const back=$('.pw-header [data-action=detail]');back.dataset.action='cancel-camp-fitting';back.setAttribute('aria-label','放下试穿的装备，回到营地');
  for(const selector of ['[data-action=departure-sheet]','[data-action=packing-more]'])$('.pw-header '+selector)?.remove();
 }
 refreshPacking();mountPackingAvatar();warmKhumbuWalk(()=>screen==='prepare');
}
function openEquipmentSlot(id){
 if(!SLOTS.some(s=>s.id===id)||screen!=='prepare')return;const changed=packingSlot!==id;packingSlot=id;if(changed){packingNotice='';packingInspection=null;}avatarController?.focusSlot?.(id);refreshPacking();
}
function inspectPacking(){
 if(!avatarController){$('#packing-appearance-state').textContent='人物仍在载入，请稍后查看细节。';return;}
 const result=avatarController.inspectSlot(packingInspection?null:packingSlot);
 if(result.status==='error'||result.status==='destroyed'){$('#packing-appearance-state').textContent=result.message||'暂时无法查看穿戴细节。';return;}
 packingInspection=result.inspectionSlot;const button=$('[data-action="packing-inspect"]');button.textContent=packingInspection?'返回全身':'穿戴细节';button.setAttribute('aria-pressed',String(!!packingInspection));
}
function chooseEquipmentItem(id){
 const person=currentParticipant(),choice=choosePackingItem({loadout:currentLoadout(),itemId:id,body:person.body,skills:person.skills,environment:equipmentEnvironment()});
 if(!choice.ok){modalOpen('reading','这件装备需要哪些条件',`<p>${esc(choice.reason)}</p>`,[{label:'查看身体与技能',action:packingPerson},{label:'回到试穿',primary:true,cancel:true,action:closeModal}]);return false;}
 if(!choice.changed)return true;
 const delta=packingDifference(choice.previous,choice.loadout,equipmentEnvironment());
 const weight=`负重 ${delta.weightKg>0?'+':''}${delta.weightKg.toFixed(2)} kg`;
 const effect=choice.slotId==='oxygen'?`储气 ${totalGasL(gasLoadout(choice.loadout))} L`:choice.slotId==='footwear'?`抓地 ${delta.iceGripBonus>0?'+':''}${delta.iceGripBonus}`:choice.slotId==='iceTool'?`攀爬耗力 ${delta.climbEfficiency>0?'+':''}${delta.climbEfficiency.toFixed(2)}×`:`保温 ${delta.insulation>0?'+':''}${delta.insulation}`;
 if(!setEquipmentDraft(choice.loadout,`${weight} · ${effect}`))return false;
 packingPrevious=choice.previous;refreshPacking();return true;
}
function undoPacking(){if(!packingPrevious)return;const previous=packingPrevious;if(setEquipmentDraft(previous,'已恢复上一次换装前的配置。')){packingPrevious=null;refreshPacking();}}
function selectPackingSet(id){
 const chosen=findPackingSet(id,savedLoadouts);if(!chosen)return false;
 const person=currentParticipant(),evaluation=evaluateEquipment(person.body,person.skills,chosen,equipmentEnvironment());
 if(!evaluation.allowed){modalOpen('reading','这套方案暂不能穿戴',`<p>${evaluation.blockers.map(issue=>esc(issue.message)).join('；')}</p>`,[{label:'回到试穿',primary:true,cancel:true,action:closeModal}]);return false;}
 const before=currentLoadout();if(!setEquipmentDraft(chosen,'整套装备已选择；可继续调整单件。'))return false;
 packingPrevious=before;packingInspection=null;avatarController?.inspectSlot(null);closeModal();refreshPacking();return true;
}
function openLoadoutLibrary(manage=false){packingManage=manage;atlasSheet('配装方案',loadoutLibrary({current:currentLoadout(),saved:savedLoadouts,manage}));overlay.classList.add('is-packing');}
function packingMore(){modalOpen('navigation','整备工具','',[{label:'当前装备的作用与取舍',action:packingItemInfo},{label:'身体与技能档案',action:packingPerson},{label:'保存当前方案',action:openSaveLoadout},{label:'管理已存方案',action:()=>openLoadoutLibrary(true)},{label:'步速与南坳往返用氧',action:packingDetails},{label:'单关练习',action:practiceModal},{label:'回到穿戴',cancel:true,action:closeModal}]);}
function packingRisks(){
 const assessment=equipmentAssessment();
 const messages=assessment.warnings.map(warning=>`<p>${esc(warning.message)}</p>`).join('');
 modalOpen('reading','出发前留意',messages||'<p>当前没有额外配装预警。</p>',[{label:'回到试穿',primary:true,cancel:true,action:closeModal}]);
}
function packingItemInfo(){const item=ITEMS[currentLoadout().slots[packingSlot]];if(!item)return;modalOpen('reading',item.name,`<p>${esc(item.description)}</p><p>优势：${esc(item.benefit)}。取舍：${esc(item.tradeoff)}。</p>`,[{label:'回到试穿',primary:true,cancel:true,action:closeModal}]);}
function packingDetails(){
 const check=equipmentAssessment().oxygenCheck,path=check.roundTrip;
 const estimate=path.reason?'当前条件下需要先休整。':`预计行走 ${path.minutes} 分钟，戴罩约用 ${Math.ceil(path.litres)} L。`;
 modalOpen('reading','步速与南坳往返用氧',`<p>大本营平地起步约 ${check.flatMps?.toFixed(2)??'—'} m/s。上坡、冰面、负重和途中体力会改变步速。</p><p>从南坳补满后计算，登顶并返回南坳沿山路 ${(check.surfaceM/1000).toFixed(2)} km。${estimate}按出发身体状态、所选天气和装备，过顶脊时低姿行进。</p><p>储气 ${Math.floor(check.budgetL)} L。戴罩行走每分钟 ${check.flowLpm} L，停步每分钟 ${check.restFlowLpm} L。多停 30 分钟另用 ${check.optionalStopL} L，是否留出这份余量由你决定。</p>`,[{label:'回到穿戴',primary:true,cancel:true,action:closeModal}]);
}
function openSaveLoadout(){
 const current=currentLoadout();atlasSheet('保存配装',`<div class="atlas-sheet-handle" data-sheet-handle><span></span></div><header class="atlas-sheet-header"><div><span>YOUR LOADOUT</span><h2>给这套方案一个名字</h2></div><button class="atlas-close" data-modal="0" aria-label="取消保存方案">×</button></header><div class="equipment-drawer-body"><p class="equipment-instruction">保存的是装备组合。下次出发时，仍会按当时的身体、技能和天气重新检查。</p><label class="loadout-name-field">方案名称<input id="loadout-name" maxlength="20" value="${esc(current.presetId?current.name+' · 我的版本':current.name)}" autocomplete="off" required aria-invalid="false" aria-describedby="loadout-name-error"></label><p class="equipment-blocked hidden" id="loadout-name-error" role="alert"></p><button class="exp-primary" data-action="confirm-save-loadout">保存到方案库 <span>↗</span></button></div>`);overlay.classList.add('is-packing');
}
function clearLoadoutNameError(){const field=$('#loadout-name'),error=$('#loadout-name-error');field?.setAttribute('aria-invalid','false');if(error){error.textContent='';error.classList.add('hidden');}}
function loadoutNameError(message,invalid=true){const field=$('#loadout-name'),error=$('#loadout-name-error');field.setAttribute('aria-invalid',String(invalid));error.textContent=message;error.classList.remove('hidden');if(invalid)field.focus({preventScroll:true});}
function confirmSaveLoadout(){
 const name=$('#loadout-name').value.trim();if(!name){loadoutNameError('请给这套方案起一个名字');return;}
 const loadout=normalizeLoadout({...currentLoadout(),id:'saved-'+Date.now().toString(36),name:name.slice(0,20),presetId:null});
 const next=[loadout,...savedLoadouts];try{localStorage.setItem('mocklife-loadouts-v1',JSON.stringify(next));savedLoadouts=next;}catch{loadoutNameError('当前浏览器未能保存，请保留当前页面后重试。',false);return;}
 closeModal();setEquipmentDraft(loadout,'已保存。下次可以直接从方案库带上这一套。');
}
function confirmRemoveLoadout(id){
 const saved=savedLoadouts.find(row=>row.id===id);if(!saved)return;
 modalOpen('confirmation','移除保存的方案？',`<p>从方案库移除“${esc(saved.name)}”。当前携带的装备会保留，之后仍可另存为新方案。</p><p id="loadout-remove-error" class="equipment-blocked hidden" role="alert"></p>`,[{label:'保留方案',primary:true,cancel:true,action:openLoadoutLibrary},{label:'移除保存',danger:true,action:()=>removeSavedLoadout(id)}]);modal.kind='remove-loadout';
}
function removeSavedLoadout(id){
 const saved=savedLoadouts.find(row=>row.id===id);if(!saved)return;const next=savedLoadouts.filter(row=>row.id!==id);
 try{localStorage.setItem('mocklife-loadouts-v1',JSON.stringify(next));}catch{const error=$('#loadout-remove-error');error.textContent='未能移除，方案仍完整保留。可以稍后重试。';error.classList.remove('hidden');return;}
 const current=currentLoadout();savedLoadouts=next;
 if(current.id===id)setEquipmentDraft({...current,id:'draft-'+Date.now().toString(36),name:'未保存的配装',presetId:null},'已移除保存；当前装备仍在，这套配装尚未保存。');
 openLoadoutLibrary();
}
function packingPerson(){if(activeMetric())return profileSettings('body');modalOpen('navigation','这一程，由谁出发',`<p>${config.body==='agile'?'敏捷型':'耐力型'}分身 · ${esc(currentParticipant().techniqueName)}</p><p class="muted">身体与技能分别影响动作。更换后会重新检查当前工具的使用条件。</p>`,[{label:'调整身体档案',action:()=>profileSettings('body')},{label:'调整攀登技能',action:()=>profileSettings('technique')},{label:'回到营地',cancel:true,action:closeModal}]);}
function playShell(){leaveDetail();disposeUnifiedScene();screen='play';app.innerHTML=`<section class="screen play immersive-play field-play"><div class="play-top"><div class="row"><button class="iconbtn journey-menu-trigger" data-action="pause" aria-label="暂停与旅程工具，含慢行、休息和下撤">${icon('pause')}</button></div></div><div class="hud game-vitals" role="group" aria-label="身体与装备余量，点按查看详情">${gameVitalsMarkup({legacyIds:true,actionAttribute:'data-action="body"'})}</div><div class="scene-wrap"><canvas id="scene" aria-label="当前挑战实景画面"></canvas><div id="photo-bridge" aria-label="昆布实拍恢复的3D梯桥"></div><div id="snow-walk" aria-label="昆布冰瀑入口三维雪地行走"></div><div class="scene-topline"><div class="scene-badge" id="scene-badge"></div><button class="scene-clock" data-action="clock" aria-label="查看山中时间详情"><strong id="journey-clock"></strong><span id="journey-light"></span></button></div><div class="scene-caption"><h2 id="stage-title"></h2><p id="stage-note"></p></div><div id="path-choices" class="path-choices scene-path-choices hidden"></div><button class="scene-source" data-action="scene-source" id="scene-source-label" tabindex="-1" aria-hidden="true">实景素材 · 交互演绎</button><div class="toast hidden" id="toast" aria-live="polite"></div><div class="scene-progress"><span id="elapsed"></span><div class="bar"><span id="progress-bar"></span></div><span id="stage-percent"></span></div></div><div class="weather"><span id="temperature"></span><span id="wind"></span><button data-action="body" class="textbtn" aria-label="查看身体与现场详情">详情 ${icon('chevron-right')}</button></div><div class="play-bottom"><div class="instruction"><strong id="instruction-title" aria-hidden="true"></strong><span id="instruction-sub" aria-hidden="true"></span><span class="current-cue" id="current-cue"></span></div><button id="photo-fallback" data-action="photo-fallback" class="textbtn hidden">先用轻量实景继续</button><div id="failure-note" class="failure-note hidden" aria-live="polite"></div><div id="local-meter"></div><div id="ridge-postures" class="ridge-postures hidden" role="group" aria-label="山脊姿态"><button data-ridge-posture="upright" aria-pressed="true"><strong>直立快走</strong></button><button data-ridge-posture="low" aria-pressed="false"><strong>低姿慢行</strong></button></div><div id="outlook" class="outlook hidden"></div><div id="walk-preview" class="walk-preview hidden"></div><button id="control-pad" data-action="play-primary" aria-describedby="current-cue" aria-label="按住前进，左右拖动纠偏"><span class="pad-left">左拖</span><span class="pad-right">右拖</span><span class="primary-intent-label" id="primary-intent-label" aria-hidden="true"></span><span class="wall-gesture" id="wall-gesture" aria-hidden="true">${icon('arrow-up-right')}</span><span class="thumb" id="thumb"></span><strong class="pad-title" id="pad-title" aria-hidden="true">按住前进</strong><span class="pad-sub" id="pad-sub" aria-hidden="true"></span></button><button id="retreat-option" class="retreat-option hidden" data-action="play-retreat">开始下撤</button><button id="journey-tools" class="journey-tools hidden" data-action="pause" aria-label="行进与休息工具"><span id="journey-tools-label">正常行进 · 慢行 / 休息</span><span aria-hidden="true">＋</span></button></div></section>`;canvas=$('#scene');preloadSceneAssets();setupPad();renderHud();ensureGameLoop();}
function recordOpenJourney(v,snapshot,{journeyId}){
 const existing=history.find(record=>record.id===journeyId);
 if(existing)return true;
 const setup=snapshot.snapshot,outcome=v.outcome==='assisted'&&v.summit?'summit_assisted':v.outcome;
 const independentReturn=['complete','retreated'].includes(outcome);
 const passed=v.passedChallenges;
 const record={id:journeyId,mode:'open-field-v16',locationId:'everest',routeId:snapshot.routeId,contentVersion:snapshot.contentVersion,rulesVersion:snapshot.rulesVersion,
  qualificationVersion:v.achievement.qualificationVersion,routeChallengeComplete:v.achievement.routeChallengeComplete,qualificationComplete:v.achievement.qualificationComplete,
  time:new Date().toLocaleString('zh-CN'),outcome,title:v.reason||'珠峰南坡自由行走记录',seconds:v.activeSeconds,protections:v.protections,
  body:setup.bodyId,gear:setup.gearId,equipmentSnapshot:setup.equipmentSnapshot,forecast:setup.forecast,variant:setup.variant,
  technique:setup.techniqueId,practice:null,summit:v.summit,endReason:v.reason,choices:[],
  facts:[`亲自行走 ${v.distanceM.toFixed(0)} 缩编米；路线统一1:50。`,`上行地形通过 ${passed.filter(fact=>fact.endsWith('/outbound')).length} 项，返程通过 ${passed.filter(fact=>fact.endsWith('/returning')).length} 项。`,v.summit?'已抵达顶峰区域。':'未抵达顶峰区域。',v.reason],
  routeFacts:{gameStationM:v.gameStationM,sourceStationM:v.sourceStationM,passedChallenges:[...passed],visitedCamps:[...v.visitedCamps],endPose:v.pose},
  milestones:{version:1,locationId:'everest',variant:setup.variant,practice:false,outcome,settled:true,
   bridgePassed:passed.includes('route-bridge/outbound'),wallSegments:passed.includes('route-wall/outbound')?1:0,
   summit:v.summit,independentReturn,safeSettled:true,eligibleJourney:v.summit||passed.length>0},
 };
 const next=[record,...history].slice(0,15);
 try{localStorage.setItem('mocklife-history-v11',JSON.stringify(next));}catch{return false;}
 history=next;travel=rememberRouteCompletions(travel,history);saveTravel();return true;
}
function exportLegacySave(entry){
 try{
  const raw=localStorage.getItem(entry.key);if(raw===null)throw Error('Missing save');
  const link=document.createElement('a');link.href='data:application/json;charset=utf-8,'+encodeURIComponent(raw);link.download=entry.key+'.json';
  document.body.append(link);link.click();link.remove();return true;
 }catch{modalOpen('reading','暂时无法导出','<p>请返回旧版旅程后重试。</p>',[{label:'返回旧版旅程',cancel:true,action:openLegacyJourneys}]);return false;}
}
function openLegacyJourneys(){
 const entries=legacyJourneys(localStorage);
 modalOpen('navigation','旧版旅程',entries.length?'':'<p>这台设备没有旧版旅程。</p>',[
  ...entries.map(entry=>({label:entry.label,action:()=>openLegacySave(entry)})),
  {label:'返回旅程记录',cancel:true,action:closeModal},
 ]);
}
async function openLegacySave(entry){
 const returnButton={label:'返回旧版旅程',cancel:true,action:openLegacyJourneys};
 modalOpen('reading',entry.label,'<p>正在读取原存档…</p>',[returnButton]);
 const opening=modal;
 let saved;
 try{saved=await readLegacyJourney(localStorage,entry);}
 catch{saved={status:'unavailable'};}
 if(modal!==opening||screen!=='journeys')return;
 const canResume=saved.status==='saved'&&!entry.backup;
 const descriptions={empty:'此存档已移除。',finished:'这趟旅程已经结束。',invalid:'原存档格式无法读取，可以导出原文件。',incompatible:'这份存档需要其他版本的路线或规则，可以导出原文件。',unavailable:'旧版读取器暂未载入，可以返回重试或导出原文件。'};
 const description=descriptions[saved.status]||(entry.backup?'已保存的原始备份。':'将回到这趟旧旅程的原位置与原规则。');
 const buttons=[];
 if(canResume)buttons.push({label:'继续旧版现场',primary:true,action:()=>{
  if(entry.edition.page)return location.assign(entry.edition.page);
  if(entry.edition.kind==='challenges'){closeModal();restoreLegacy();return;}
  launchArchivedExpedition(saved.snapshot);
 }});
 if(saved.status!=='empty')buttons.push({label:'导出原文件',primary:!canResume,action:()=>exportLegacySave(entry)});
 modalOpen('confirmation',entry.label,'<p>'+description+'</p>',[...buttons,returnButton]);
}
async function launchArchivedExpedition(saved=null){
 if(modal)closeModal();leaveDetail();disposeUnifiedScene();screen='open-journey';run=null;canvas=null;
 const ticket=++openExpeditionTicket;
 app.innerHTML='<section class="screen"><div class="page-content"><p role="status">正在准备南坡连续行走场景</p><button class="textbtn" data-action="detail">返回路线</button></div></section>';
 const options={...departureForConfig(),departure:{date:config.date,time:config.hour},body:config.body,gear:config.gear,technique:config.technique,variant:config.variant,equipmentSnapshot:createEquipmentSnapshot(currentLoadout(),equipmentEnvironment())};
 try{
  const {mountEverestExpedition}=saved?.state?.rulesVersion===6
   ?await import('./alpine-field-ui.mjs?build=khumbu-stride-31')
   :await import('./alpine-expedition-ui.mjs?build=khumbu-stride-31');
  if(ticket!==openExpeditionTicket||screen!=='open-journey')return;
  openExpedition=mountEverestExpedition(app,{options,saved,onRecord:recordOpenJourney,onExit:({target='detail'}={})=>{try{expeditionAudio.setMuted(localStorage.getItem(AUDIO_STORAGE_KEY)==='1');}catch{}if(target==='world')returnFromVisit();else detail();}});
 }catch(error){
  if(ticket!==openExpeditionTicket||screen!=='open-journey')return;
  app.innerHTML='<section class="screen"><div class="page-content"><h1>路线暂未展开</h1><p>'+esc(error.message||'返回路线后可以重试。')+'</p><button class="primary" data-action="detail">返回路线</button></div></section>';
 }
}
function startOpenJourney(){
 if(campPacking)return returnFromCampFitting(true);
 if(!activeMetric()){
  if(!ensureRouteAccess())return;
  if(!equipmentAssessment().allowed){prepare();return;}
 }
 if(stories.atEverestRoute()){stories.enterTrail('south-col');return;}
 return enterWesternCwm(false,true);
}
function restore(){
 if(activeMetric())return enterWesternCwm(false,true);
 prepare();
}
function start(practiceStage=null,replaceSaved=false){if(!ensureRouteAccess())return;const equipmentCheck=equipmentAssessment(practiceStage?'everest-open-v16':'legacy-challenge');if(practiceStage?!equipmentCheck.canPractice:!equipmentCheck.allowed){if(modal)closeModal();prepare();return;}if(!practiceStage&&!replaceSaved&&hasLegacySaved()&&screen!=='result'){modalOpen('confirmation','还有一趟旅程未完成','<p>可以继续上次现场，或用本次身体、装备和天气重新开始。</p>',[{label:'继续上次旅程',primary:true,action:()=>{closeModal();restoreLegacy();}},{label:'重新开始本次旅程',action:()=>start(null,true)}]);return;}closeModal();plan=departureForConfig();const runOptions={...plan,departure:{date:config.date,time:config.hour},body:config.body,gear:config.gear,equipmentSnapshot:createEquipmentSnapshot(currentLoadout(),equipmentEnvironment()),technique:config.technique,config:{gameplayProfile:'immersive-v4',wallDirectionalGestures:true,bridgeFootsteps:true,ridgePosture:true,...(config.variant==='winter'?{bridgeWind:1.05,ridgeWindFloor:40,ridgeWindPeak:46}:{})}};run=practiceStage?createPracticeRun({...runOptions,variant:config.variant},practiceStage):model.makeRun(runOptions);run.variant=config.variant;practice=practiceStage;tutorials=new Set();lessonActions={};seenStage=null;lastEvent=run.events.length;input={held:false,u:0,reach:0,slow:false};queue={};paused=false;resumeAwait=false;pointer=null;toast=null;photoFallbackChosen=false;lastSetback=null;practiceReturnStartedAt=null;practiceReturnSkippedSeconds=0;summitShown=false;preloadSummitExperience();

 practiceStartedAt=practice?run.time:0;practiceProtections=practice?run.protections:0;playShell();checkStage();persist();}
function tutorial(key,preview=false){
 const blocked=key===run.stage&&['retreat','rest','posture'].includes(getPlayIntent(run).primaryAction);
 const lesson=challengeTeaching(key,{
  bridgeFootsteps:!!run.config.bridgeFootsteps,ridgePosture:!!run.config.ridgePosture,
  trainingResources:practice?run.practiceInitialResources:null,
  blockedAction:blocked?status().sub:'',trainingSchedule:run.practiceArrivalSource==='training-schedule',
 });
 if(preview){
  modalOpen('reading',lesson.title,lesson.html,[fieldReturnAction()]);
  return;
 }
 modalOpen('tutorial',lesson.title,lesson.html,[{label:lesson.button,primary:true,action:()=>{
  tutorials.add(key); // Legacy saves store which opening briefs were viewed.
  closeModal();renderHud();
 }}]);
}
function checkStage(){if(run.stage!==seenStage){seenStage=run.stage;input.held=false;input.u=0;pointer=null;queue={};resumeAwait=false;const key=run.stage;if(key==='ridge')preloadSummitExperience();if(['bridge','wall','ridge'].includes(key)&&!tutorials.has(key))tutorial(key);}
 if(run.local.patch==='manual'&&!tutorials.has('slip'))tutorial('slip');}
function stageProgress(){if(run.stage==='wall')return Math.min(1,(run.local.group+(run.local.step+(run.local.amount||0)/(run.local.path==='far'?run.config.wallFarAmount:run.config.wallNearAmount))/(run.local.path==='far'?2:3))/3);if(run.stage==='camp')return 1-(run.pending?.left||0)/8;return Math.min(1,run.p/(model.MAP[run.stage]?.length||1));}
function stagePercent(){const progress=Math.max(0,stageProgress());return progress<1?Math.min(99,Math.floor(progress*100)):100;}
function bridgeLastStep(){return run.stage==='bridge'&&run.p<model.MAP.bridge.length&&run.p>=model.MAP.bridge.length*(1-1/model.BRIDGE_GAIT.poseSeconds);}
function status(){const l=run.local,v=model.viewState(run);let title='',sub='',pad='',locked=false;
 if(sceneWait()){title='正在走进昆布实景';sub='这时旅程已冻结，等待人物与梯桥准备好；也可先用轻量实景。';pad='正在准备场景';locked=true;}
 else if(run.pending){title=pendingNames[run.pending.kind];sub=run.pending.kind==='protect'?'返回位置，已经消耗的资源保留。额外扣6体力、增加2疲劳。':run.pending.kind==='rest'?(run.pending.setupLeft>0?'先停稳2秒，再恢复体力；达到当前上限提前结束，天气与供氧继续。':'正在恢复体力，最多10秒；达到当前上限提前结束，天气与供氧继续。'):run.pending.kind==='camp'?'8秒补给完成后：体力+25、疲劳−3、受冷−15，仅一次。':run.pending.kind==='returning'?(practice?'本关成绩与整局记录分开，返回仍消耗身体与氧气。':'身体、受冷与氧气继续结算。登顶记录单独保留。'):'自动安全过程仍会消耗时间和资源。';pad=`${f(run.pending.left,1)} 秒`;locked=true;}
 else if(resumeAwait){title='现场已恢复，等你接手';sub='重新按下后继续；暂停前的进度与计时保留。';pad='按下继续';}
 else if(l.recoveryNeeded||run.r.stamina<3){title='体力不足，先恢复';sub='在合法休息点休息，或选择下撤。';pad='先休息或下撤';locked=true;}
 else if(run.stage==='wall'){if(l.phase==='select'){title=`第${l.group+1}段 · 选择这一段的步幅`;sub='沿同一根固定绳：小步多抓一次，大步少一步但更费力。';pad='先选择这一段的步幅';locked=true;}else if(l.phase==='bearing'){title='正在落脚站稳';sub=`站稳${v.wall.technique.bearingSeconds}秒后，脚点才会保存。`;pad='正在保存脚点';locked=true;}else if(l.committed){title='伸手、移重心、抓牢';sub='分身正按身体能力完成这一步，站稳后再滑。';pad='正在上移';locked=true;}else if(v.wall.canTransfer){title='已到支点 · 现在松手';sub=`松手后站稳${v.wall.technique.bearingSeconds}秒。继续按住仍会耗力。`;pad='松手，落脚站稳';}else{title=`第${l.group+1}段 · ${l.path==='far'?'大步跨上':'小步稳上'}`;sub=`已固定${l.step}/${l.path==='far'?2:3}步。支点在${v.wall.gestureDirection<0?'左上':'右上'}，顺着方向滑动再松手。`;pad=l.needsRelease?'先松手，再按下':l.committed?'正在伸手 · 等抓牢':input.held?'顺着支点方向滑，再松手':`向${v.wall.gestureDirection<0?'左上':'右上'}滑，抓牢`;}}
 else if(run.stage==='bridge'){const footing=model.getBridgeFooting(run);title=run.p>=18?'到了对岸，还要站稳':l.needsRelease?'已回桥头，重新出发':'保持重心，走到对岸';sub=l.needsRelease?'先松开手指，再按下重试；也可休息或下撤。':run.p>=18?`松手降低晃动，橙条留在绿区。已站稳 ${f(l.land,1)} / 0.6 秒。`:'小风由分身自行稳住。阵风时向反方向拖，松手扶绳。';pad=l.needsRelease?'先松手，再按下':run.p>=18?'松手扶绳 · 站稳后通过':input.held?'按住中 · 横拖纠偏':'按住往前走';if(footing&&!l.needsRelease&&run.p<18){title=footing.finishingStep?'这一步踩稳后就停':input.held?'正在迈步，轻轻纠偏':'脚已踩稳，扶绳站住';sub=footing.finishingStep?'松手后先踩稳已经迈出的这一步，再扶绳站住；风和身体消耗仍在继续。':'看身体往哪边晃，向反方向轻拖；小晃动分身自己稳住。';pad=footing.finishingStep?'踩稳这一步 · 随后停下':input.held?'按住往前走 · 轻拖纠偏':'按住往前走';if(bridgeLastStep()){title='再迈最后一点，到岸后松手站稳';sub='还没踩到对岸。继续按住往前走，到岸后松手扶绳，让身体站稳。';pad='按住迈到岸边';}if(input.held&&Math.abs(footing.offset)>.65&&footing.offset*footing.velocity>0){title='身体还在往外晃，早点松手';sub=bridgeLastStep()?'先轻拖或松手稳住，再迈最后一点，到岸后松手站稳。':'向反方向轻拖，或松手踩稳这一步，再扶绳站住。';}}}
 else if(run.stage==='ridge'){const e=model.environment(run),future=model.environment(run,'ridge',run.time+3),atSaved=!l.departed&&Math.abs(run.p-l.saved)<.001,budget=v.ridge.budget;title=l.needsRelease?(l.saved>=6?'中间旗点已保存':'已回到入口旗点'):Math.abs(future.wind)>Math.abs(e.wind)+3?'阵风即将增强，留意松手':Math.abs(future.wind)<Math.abs(e.wind)-3?'风势正在减弱':Math.abs(e.wind)>15?'阵风较强，先稳住':'风势平缓，把握前进窗口';sub=l.needsRelease?(l.saved>=6?'松手，再按下进入最后一段。':'先松手，再按下重试；身体消耗保留。'):`失衡 ${f(l.z,1)}/10；逆风拖动增加支撑，松手压低身体。`;pad=l.needsRelease?'先松手，再按下':'按住前进 · 松手稳住';if(atSaved&&budget&&!budget.allowed){const reason=budget.reasons.map(x=>({cold:'受冷',oxygen:'氧气',stamina:'体力'}[x])).join('、');title='已不足以完成下一段并返回';sub=`${reason}余量不足。选择下撤，或按下后转为返回。`;pad='余量不足 · 按下返回';}}
 else if(l.patch==='manual'){title='正在打滑！向左拖回中间';sub=`剩余${f(Math.max(0,4-l.timer),1)}秒 · 绿区保持0.8秒`;pad='向左拖，回中后稳住';}
 else if(l.patch==='warning'){title='抓地仍不足，即将交给你';sub='准备向左拖动，把身体拉回中间绿区。';pad='准备接手';locked=true;}
 else{title=input.slow?'角色正在慢行':'角色正在沿路线前进';sub=run.stage==='basin'&&!run.patchDone&&run.p<20?'前方有陡滑冰片。慢行或抓地装备可能让角色自行通过。':run.stage==='snow'?(input.slow?'供氧已启用；当前仍在慢行，会延长路程并多耗氧，可点“恢复正常”。':'供氧已启用。休息、停步和返回都会消耗氧气。'):'可以慢行、预约下一处休息，也可以暂停观景。';pad='沿路线自动行进';locked=true;}
 if(run.stage==='ridge'&&!run.pending&&!resumeAwait){const wind=model.environment(run);if(wind.windWarning){title=wind.windWarningText||'前方即将进入风口';sub='留意风向。风口持续暴露；逆风撑住，或松手恢复稳定后分段前进。';}else if(wind.windZone==='exposed'){title='风口持续暴露 · 逆风撑住';sub='松手可以稳住，但不会消除风。重心回绿后，逆风拖动继续。';}}
 if(run.stage==='ridge'&&run.config.ridgePosture&&!run.pending&&!resumeAwait&&!l.recoveryNeeded&&run.r.stamina>=3){
  const posture=model.getRidgePosture(run),budget=v.ridge.budget,atSaved=!l.departed&&Math.abs(run.p-l.saved)<.001;
  sub=l.needsRelease?(l.saved>=6?'松手，再按下进入最后一段；可在此选择姿态。':'先松手，再按下重试；身体消耗保留。'):`${posture.label} · 失衡 ${f(l.z,1)}/10。逆风横拖；松手原地支撑，仍会耗氧。`;
  pad=l.needsRelease?'先松手，再按下':input.held?`按住前进 · ${posture.label}`:'按住前进 · 松手支撑';
  if(posture.transitioning){title=`正在换为${posture.label}`;sub=`原地支撑 ${f(posture.transitionSeconds,1)}秒；换姿与停步都耗氧。`;pad='正在换姿 · 稍后再前进';locked=true;}
  else if(atSaved&&budget&&!budget.allowed){title='已不足以完成下一段并返回';sub=`${posture.label}的${budget.reasons.map(x=>({cold:'受冷',oxygen:'氧气',stamina:'体力'}[x])).join('、')}余量不足；可检查另一姿态预算，或下撤。`;pad='余量不足 · 按下返回';}
 }
 let cue=pad;
 if(sceneWait())cue='场景载入中 · 旅程已暂停';
 else if(run.pending)cue=`${title} · ${f(run.pending.left,1)}秒`;
 else if(resumeAwait)cue=run.stage==='wall'?`向${v.wall.gestureDirection<0?'左上':'右上'}滑，再松手继续`:'按住继续，接回这一步';
 else if(l.recoveryNeeded||run.r.stamina<3)cue='体力不足 · 打开菜单休息或下撤';
 else if(run.stage==='wall')cue=l.phase==='select'?'选择这段的步幅':l.phase==='bearing'?'抓牢了，正在落脚站稳':l.committed?'正在上移，等身体站稳':v.wall.canTransfer?'松手，让脚踩稳':l.needsRelease?'先松手，再滑向支点':`向${v.wall.gestureDirection<0?'左上':'右上'}滑，再松手抓牢`;
 else if(run.stage==='bridge'){
  const b=model.getBridgeFooting(run);
  cue=l.needsRelease?'松手，再按住重新出发':run.p>=model.MAP.bridge.length?'松手扶绳，站稳后通过':bridgeLastStep()?'按住迈到岸边，再松手站稳':b?.finishingStep?'踩稳这一步，随后停下':input.held?'轻拖纠偏 · 松手停步':lessonActions.bridge?'按住前进 · 轻拖纠偏':'按住，迈向第一根梯档';
  if(input.held&&b&&Math.abs(b.offset)>.65&&b.offset*b.velocity>0)cue='身体向外晃，先松手踩稳';
 }
 else if(run.stage==='ridge'){
  const e=model.environment(run),budget=v.ridge.budget,atSaved=!l.departed&&Math.abs(run.p-l.saved)<.001,posture=run.config.ridgePosture?model.getRidgePosture(run):null;
  cue=l.needsRelease?(l.saved>=6?'松手，再按住前往峰顶':'松手，再按住重新出发'):posture?.transitioning?'正在换姿 · 原地支撑':l.z>=7?'失衡偏高，松手支撑':`${e.windWarning?'即将进风口 · ':''}按住前进 · 向${e.wind<0?'右':'左'}拖抗风`;
  if(atSaved&&budget&&!budget.allowed&&!posture?.transitioning)cue=l.needsRelease?'余量不足 · 松手后再按住返回':'余量不足 · 按住开始返回';
 }
 else if(l.patch==='manual')cue=Math.abs(l.x)<=.25?'在稳区保持平衡':l.x>0?'向左拖回稳区':'向右拖回稳区';
 else if(l.patch==='warning')cue='脚下正在打滑 · 准备向左拖';
 else {const walk=getWalkOutlook(run,{slow:input.slow});cue=run.stage==='snow'&&input.slow?'慢行中 · 更耗氧，可在菜单恢复正常':`${input.slow?'慢行':'正在前进'}${walk?.nextStage?' · 前方'+names[walk.nextStage]:''}`;}
 const intent=getPlayIntent(run,{view:v});
 if(!run.pending&&intent.primaryAction==='retreat'){
  const reasons=intent.budget.reasons.map(reason=>({oxygen:'供氧',cold:'受冷',stamina:'体力'}[reason]||reason)).join('、');
  title='当前上行余量不足';sub=`${reasons}不足以完成下一段并返回。${intent.alternatives.length?'可检查另一姿态，或开始下撤。':'开始下撤后，由队伍检查能否独立返回。'}`;
  cue=input.held?'松手后可开始下撤':intent.alternatives.length?`${reasons}余量不足，可切换姿态`:`${reasons}余量不足，无法安全继续`;
  pad='开始下撤';locked=!!input.held;
 }else if(!run.pending&&intent.primaryAction==='posture'){
  const target=model.getRidgePosture(run,intent.targetPosture).label;title='当前姿态余量不足';sub=`可改用${target}，换姿会原地支撑并消耗供氧；也可以开始下撤。`;cue=`当前${model.getRidgePosture(run).label}余量不足`;pad=`改用${target}`;locked=!!input.held;
 }else if(!run.pending&&intent.primaryAction==='rest'){
  title='体力不足，可在这里休息';sub='休息会继续耗时和受冷；恢复后重新检查余量，也可以开始下撤。';cue='体力不足，可在这里休息';pad='在这里休息';locked=!!input.held;
 }
 return {v,title,sub,pad,locked,cue,intent};}
function meter(v){const l=run.local;if(run.pending)return `<div class="mini-progress"><span style="width:${100*Math.min(1,(run.pending.left||0)/(['protect','withdraw'].includes(run.pending.kind)?3:run.pending.kind==='rest'?10:run.pending.kind==='camp'?8:Math.max(1,model.returnSeconds(run))))}%"></span></div>`;
 if(run.stage==='bridge'||l.patch==='manual'){const x=l.x||0,safe=run.stage==='bridge'?30.8:22;return `${run.stage==='bridge'&&run.config.bridgeFootsteps?bridgeFootingLabel():''}<div class="gauge" role="img" aria-label="重心${Math.abs(x)<safe/88?'在绿色安全区':x<0?'偏左':'偏右'}"><div class="rail"><span class="safe" style="left:${50-safe/2}%;width:${safe}%"></span><span class="needle" style="left:${Math.max(1,Math.min(99,50+x*44))}%"></span></div><div class="row"><small>左侧危险</small><small>${run.stage==='bridge'?(run.p>=18?`站稳 ${f(l.land,1)} / 0.6秒`:'绿色安全区'):`稳住 ${f(l.stable,1)} / 0.8秒`}</small><small>右侧危险</small></div></div>`;}
 if(run.stage==='wall'&&l.path){const a=l.phase==='bearing'?l.bearing/model.viewState(run).wall.technique.bearingSeconds:l.amount/(l.path==='far'?run.config.wallFarAmount:run.config.wallNearAmount);return `<div class="action-meter wall-action-meter" aria-label="本步${l.phase==='bearing'?'站稳':'攀爬'} ${f(Math.min(100,a*100))}%"><span>${l.phase==='bearing'?'站稳':'攀爬'}</span><div class="mini-progress"><span style="width:${Math.min(100,a*100)}%"></span></div><strong>${f(a*100)}%</strong></div>`;}
 if(run.stage==='ridge')return `<div class="action-meter"><span>失衡</span><div class="mini-progress instability"><span style="width:${l.z*10}%;background:${l.z>=3?'#efad64':'#91dbcf'}"></span></div><strong>${f(l.z,1)}/10</strong></div>`;return '';}
function bridgeFootingLabel(){const b=model.getBridgeFooting(run);if(!b)return '';return `<div class="bridge-footing" aria-live="off" data-landing-id="${b.lastLandingId??''}" data-landing-at="${b.lastLandingAt??''}"><span>${run.p>=model.MAP.bridge.length?'到岸了，松手扶绳站稳':bridgeLastStep()?'还差最后一点，按住迈到岸边':b.finishingStep?'这一步踩稳后就停':input.held?'正在迈步':'脚已踩稳，扶绳站住'}</span><small>小晃动分身自己稳住</small></div>`;}
function selectRidgePosture(id){
 if(screen!=='play'||!run?.config.ridgePosture||run.stage!=='ridge'||run.pending||modal||paused||!['upright','low'].includes(id)||model.getRidgePosture(run).transitioning)return;
 if(id===model.getRidgePosture(run).id)return;
 queue.ridgePosture=id;renderHud();ensureGameLoop();
}
function renderRidgePostures(){
 const host=$('#ridge-postures'),enabled=run.stage==='ridge'&&run.config.ridgePosture===true&&run.phase!=='returning';host.classList.toggle('hidden',!enabled);if(!enabled)return;
 const posture=model.getRidgePosture(run),selected=queue.ridgePosture||posture.id;
 for(const id of ['upright','low']){const button=host.querySelector(`[data-ridge-posture="${id}"]`);if(!button)continue;const budget=getRidgeOutlook(run,{posture:id,fromCurrent:true});button.setAttribute('aria-pressed',String(selected===id));button.disabled=!!run.pending||posture.transitioning;button.classList.toggle('selected',selected===id);button.setAttribute('aria-label',`${model.getRidgePosture(run,id).label}，到${budget.targetLabel}约${Math.ceil(budget.moveSeconds)}秒；走完这一段加返回需氧${Math.ceil(budget.requiredOxygen)}秒，${budget.allowed?'余量可用':'余量不足'}`);}
 host.setAttribute('aria-label',`山脊姿态，当前${posture.label}。低姿较稳但慢、整段更耗氧；键盘C切换`);
}
function renderHud(){if(screen!=='play'||!run)return;const s=status(),v=s.v,e=model.environment(run),cap=100-.5*run.r.fatigue;
 $('#stamina').textContent=f(run.r.stamina);$('#cold').textContent=f(run.r.coldLoad);$('#oxygen').textContent=run.oxygenEnabled?`${f(run.r.oxygenSeconds)}s`:'未启用';
 for(const [id,p] of [['stamina',run.r.stamina/cap],['cold',run.r.coldLoad/80],['oxygen',run.oxygenEnabled?run.r.oxygenSeconds/Math.max(1,run.config.oxygen):1]])$('#'+id+'-bar').style.width=`${Math.min(100,Math.max(0,p*100))}%`;
 $('#oxygen-metric').classList.toggle('hidden',!run.oxygenEnabled);for(const [id,label,value,warning] of [['stamina','体力',f(run.r.stamina),run.r.stamina<30],['cold','受冷',f(run.r.coldLoad),run.r.coldLoad>40],['oxygen','供氧',f(run.r.oxygenSeconds)+'秒',run.oxygenEnabled&&run.r.oxygenSeconds<45]]){$('#'+id+'-metric').setAttribute('aria-label',`${label} ${value}${warning?'，已进入警戒范围':''}，点按查看身体详情`);$('#'+id+'-metric').classList.toggle('metric-warning',warning);}
 $('#cold').classList.toggle('warning',run.r.coldLoad>40);$('#stamina').classList.toggle('warning',run.r.stamina<30);$('#oxygen').classList.toggle('warning',run.oxygenEnabled&&run.r.oxygenSeconds<45);
 $('#stage-title').textContent=run.phase==='returning'?'正在返回营地':names[run.stage];$('#elapsed').textContent=clock(run.time-practiceStartedAt);$('#progress-bar').style.width=`${stageProgress()*100}%`;$('#stage-note').textContent=run.phase==='returning'?'把这一趟完整地带回来':subtitles[run.stage];
 const jt=getJourneyTime(run);$('#journey-clock').textContent=jt.time||'—';$('#journey-clock').parentElement?.setAttribute('aria-label',`山中时间 ${jt.time||'—'}，${jt.dayLabel} ${jt.lightLabel}，点按查看详情`);$('#journey-light').textContent=`${jt.dayLabel} · ${jt.lightLabel}`;$('.immersive-play')?.setAttribute('data-stage',run.stage);$('.immersive-play')?.setAttribute('data-postures',String(run.stage==='ridge'&&run.config.ridgePosture===true));$('.immersive-play')?.setAttribute('data-risk',run.stage==='ridge'&&run.local.z>=7||run.stage==='bridge'&&Math.abs(run.local.x||0)>=.85?'high':'normal');$('#stage-percent').textContent=`${stagePercent()}%`;$('#scene-source-label').textContent=run.stage==='approach'&&snowWalkReady?'昆布雪地 · 3D行走':run.stage==='bridge'?(photoBridgeReady?'昆布实拍空间 · 3D动作':sceneWait()?'昆布实拍空间载入中':'昆布实拍 · 轻量画面'):run.stage==='wall'?'洛子壁实拍 · 交互演绎':run.stage==='ridge'?'珠峰山脊实拍 · 交互演绎':'珠峰实景 · 压缩行程';
 $('#temperature').textContent=`${f(e.temp)}°C`;$('#wind').textContent=`${e.wind<0?'←':'→'} ${e.windZone==='exposed'?'风口':'风'} ${f(Math.abs(e.wind),1)} 米/秒`;$('#scene-badge').textContent=practice?'单关练习 · 用时从本关起算':({bridge:'必经挑战 1 / 3',wall:'必经挑战 2 / 3',ridge:'必经挑战 3 / 3'}[run.stage]||`沿途 · 第 ${stageOrder.indexOf(run.stage)+1} / 7 路段`);
 updatePhotoBridge();renderRidgePostures();playIntent=s.intent;const returnOnly=s.intent.kind==='retreat',intentAction=['retreat','rest','posture'].includes(s.intent.primaryAction);$('.immersive-play')?.setAttribute('data-return-only',String(returnOnly));$('.immersive-play')?.setAttribute('data-intent',s.intent.kind);if(!s.intent.showPostures)$('#ridge-postures').classList.add('hidden');$('#control-pad').classList.toggle('intent-action',intentAction);$('#primary-intent-label').innerHTML=intentAction?`${icon(s.intent.primaryAction==='rest'?'pause':s.intent.primaryAction==='posture'?'rotate-ccw':'arrow-left')}<span>${s.pad}</span>`:'';$('#retreat-option').classList.toggle('hidden',!['rest','posture'].includes(s.intent.primaryAction));
 $('#current-cue').textContent=s.intent.kind==='retreat'&&!input.held?'':s.cue;$('.immersive-play')?.setAttribute('data-pending',String(!!run.pending||sceneWait()));$('.immersive-play')?.setAttribute('data-manual',String(manual()&&!run.pending));$('#instruction-title').textContent=s.title;$('#instruction-sub').textContent=s.sub;$('#pad-title').textContent=s.pad;$('#control-pad').classList.toggle('climb',run.stage==='wall');if(run.stage==='wall'){$('#control-pad').setAttribute('data-wall-direction',v.wall.gestureDirection<0?'left':'right');$('#wall-gesture').innerHTML=icon(v.wall.canTransfer||run.local.phase==='bearing'?'check':'arrow-up-right');$('#wall-gesture').style.transform=`translate(${input.u*24}px,${-Math.min(1,input.reach||0)*24}px)`;}$('#control-pad').setAttribute('aria-label',run.stage==='wall'?'向发光支点的左上或右上方滑动并松手，发起一步攀爬':run.stage==='bridge'&&run.config.bridgeFootsteps?'按住往前走，左右轻拖纠偏，松手后先踩稳这一步，再扶绳站住':run.stage==='ridge'&&run.config.ridgePosture?'按住前进，松手原地支撑，左右拖动抗风，姿态按钮或C切换':'按住前进，左右拖动纠偏');$('#pad-sub').textContent=s.locked?'身体与环境持续结算':run.stage==='wall'?(v.wall?.canTransfer?'抓牢了 · 现在松手':run.local.committed?'分身正在按自身能力上移':`向${v.wall.gestureDirection<0?'左上':'右上'}滑动再松手 · 伸错会收回`):input.held?`施力${input.u<-.05?'向左':input.u>.05?'向右':'回中'} ${f(Math.abs(input.u)*100)}%${run.stage==='ridge'?` · 向${e.wind<0?'右':'左'}拖抗风`:''}`:run.stage==='ridge'?`风向${e.wind<0?'左':'右'}推 → 向${e.wind<0?'右':'左'}拖增加支撑`:run.stage==='bridge'&&run.config.bridgeFootsteps?(run.p>=model.MAP.bridge.length?'已到岸 · 松手站稳后通过':bridgeLastStep()?'还没到岸 · 再按住向前迈':'轻拖纠偏 · 松手踩稳这一步，再扶绳站住'):'按下点为原点 · 左右拖动施力';if(!s.locked&&run.stage==='bridge')$('#pad-sub').textContent=run.config.bridgeFootsteps?'按住，左右轻拖 · 松手先踩稳':'按住，左右轻拖 · 松手扶绳站稳';if(!s.locked&&run.stage==='ridge')$('#pad-sub').textContent='按住，左右轻拖 · 松手原地支撑';$('#control-pad').classList.toggle('pad-locked',s.locked);$('#control-pad').setAttribute('aria-disabled',String(s.locked));if(intentAction)$('#control-pad').setAttribute('aria-label',`${s.pad}，${s.cue}。${s.intent.primaryAction==='retreat'?'模型将检查独立返回或队伍接应。':''}`);
 $('#thumb').style.transform=run.stage==='wall'?`translateY(${-Math.min(1,input.reach||0)*40}px)`:`translateX(${input.u*75}px)`;$('#control-pad').classList.toggle('holding',input.held);$('#control-pad').classList.toggle('held',input.held);$('#control-pad').classList.toggle('at-contact',!!v.wall?.canTransfer);$('#local-meter').innerHTML=meter(v);$('#local-meter').classList.toggle('wall-idle',run.stage==='wall'&&!run.pending&&!input.held&&!run.local.committed&&run.local.phase!=='bearing');
 renderOutlook(v,s.intent);
 const walk=['approach','basin','snow'].includes(run.stage)&&!run.local.patch&&!run.pending&&run.phase!=='returning';$('#journey-tools').classList.toggle('hidden',!walk);$('#journey-tools').setAttribute('aria-hidden',String(!walk));$('#journey-tools-label').textContent=input.slow?'慢行中 · 恢复正常 / 休息':run.restRequest?'已预约休息 · 行进设置':'行进设置 · 慢行 / 休息';
 const select=run.stage==='wall'&&run.local.phase==='select'&&!run.pending;$('#path-choices').classList.toggle('hidden',!select);$('#control-pad').classList.toggle('selecting-path',select);if(select){
 const choices=$('#path-choices');
 if(choices.dataset.group!==String(run.local.group)||!choices.querySelector('[data-path="near"]')){choices.innerHTML=['near','far'].map(p=>`<button class="choice" data-path="${p}"><strong></strong><small></small></button>`).join('');choices.dataset.group=String(run.local.group);}
 for(const p of ['near','far']){const assessment=v.wall.paths[p],button=choices.querySelector(`[data-path="${p}"]`);if(!button)continue;button.disabled=!assessment.feasible;button.querySelector('strong').textContent=p==='near'?'小步稳上':'大步跨上';button.querySelector('small').textContent=assessment.feasible?(p==='near'?'3步 · 较省力':'2步 · 更费力'):assessment.reason;}
 }
 $('#photo-fallback').classList.toggle('hidden',!sceneWait());
 const failure=$('#failure-note'),feedback=playFeedback();failure.classList.toggle('hidden',!lastSetback||!!run.pending||!feedback);if(feedback&&lastSetback&&!run.pending&&failure.dataset.summary!==feedback.summary){failure.dataset.summary=feedback.summary;failure.innerHTML=`<button class="feedback-summary" data-action="body" aria-label="${esc(feedback.summary)}，查看完整动作反馈"><span>${esc(feedback.summary)}</span><span aria-hidden="true">详情 ↗</span></button>`;}
 syncExpeditionAudio();
 const t=$('#toast');if(toast&&performance.now()<toast.until){t.className=`toast ${toast.tone||'notice'}`;t.textContent=toast.text;}else t.className='toast hidden';
 syncGameVitals($('.hud.game-vitals'),{stamina:run.r.stamina,staminaCap:cap,fatigue:run.r.fatigue,coldLoad:run.r.coldLoad,oxygenSeconds:run.r.oxygenSeconds,oxygenCapacity:run.config.oxygen,oxygenEnabled:run.oxygenEnabled});
}

function renderOutlook(v,intent=getPlayIntent(run,{view:v})){
 const walk=getWalkOutlook(run,{slow:input.slow}), normal=walk&&!run.local.patch&&!run.pending&&!run.local.recoveryNeeded;
 $('#walk-preview').classList.add('hidden');$('#control-pad').classList.toggle('auto-hidden',!!normal);
 if(normal){$('#walk-preview').innerHTML=`<div><strong>${walk.label}</strong><small>${walk.nextRestLabel}${run.restRequest?' · 已预约':''}</small></div><button class="textbtn" data-action="preview-next" aria-label="预习下一处挑战操作">预习 ↗</button>`;}
 const out=$('#outlook');
 if(run.stage==='ridge'&&run.config.ridgePosture){
  const visible=!run.pending&&run.phase!=='returning';out.classList.toggle('hidden',!visible);if(!visible)return;
  const b=intent.budget||getRidgeOutlook(run),limits=b.reasons.map(x=>({cold:'受冷',stamina:'体力',oxygen:'供氧'}[x])).join('、');
  out.classList.toggle('warning',!b.allowed);out.setAttribute('aria-label',`到${b.targetLabel}这一段加返回，需氧约${Math.ceil(b.requiredOxygen)}秒，含救回与缓冲；${b.allowed?'余量可用':limits+'不足'}。详细说明可打开身体详情。`);
  out.innerHTML=`<button class="ridge-budget-summary" data-action="body" aria-label="展开到${b.targetLabel}这一段与返回的完整模型预算"><span>${b.allowed?`到${b.targetLabel} + 返回`:`${limits}不足`}</span><strong>${b.allowed?`需氧${Math.ceil(b.requiredOxygen)}秒 ↗`:'预算详情 ↗'}</strong></button>`;return;
 }
 const saved=run.stage==='ridge'&&!run.pending&&!run.local.departed;
 out.classList.toggle('hidden',!saved);
 if(saved){const b=getRidgeOutlook(run);out.classList.toggle('warning',!b.allowed);out.innerHTML=`<div class="row"><strong>${b.allowed?'下一段与返回预留':'下一段余量不足'}</strong><span>约${f(b.moveSeconds)}秒前进</span></div><small>供氧需约${Math.ceil(b.requiredOxygen)}秒，现有${f(run.r.oxygenSeconds)}秒 · ${b.allowed?'含一次救回、返回与缓冲；等风另耗氧':'限制：'+b.reasons.map(x=>({cold:'受冷接近上限',stamina:'体力不足',oxygen:'供氧不足'}[x])).join('、')}</small>`;}
}
function hasQueuedAction(){return !!(queue.rest||queue.backtrack||queue.retreat||queue.path||queue.cancelRest||queue.wallMove||queue.ridgePosture);}

function requestPlayAction(action){
 if(screen!=='play'||!run||modal||paused||run.pending||input.held)return;
 const intent=getPlayIntent(run),allowed=action==='retreat'?['retreat','rest','posture'].includes(intent.primaryAction):intent.primaryAction===action&&['rest','posture'].includes(action);if(!allowed)return;
 pointer=null;input.held=false;input.u=0;input.reach=0;resumeAwait=false;if(action==='posture'){selectRidgePosture(intent.targetPosture);return;}queue=action==='rest'?{rest:true}:{retreat:true};renderHud();ensureGameLoop();
}
function playFeedback(){
 const recent=run?.events?.findLast?.(event=>['protection','wallAimMiss'].includes(event.type));
 if(lastSetback?.startsWith('再向'))return {summary:'上滑距离不足，脚点保留',detail:lastSetback};
 if(!recent)return lastSetback?{summary:lastSetback,detail:lastSetback}:null;
 if(recent.type==='wallAimMiss')return {summary:'刚才伸错方向，脚点保留',detail:`支点在${recent.expected<0?'左上':'右上'}方，刚才伸错方向。脚点保留，收回后再向支点方向滑动。`};
 const c=recent.failureContext,direction=c?.kind==='ridge-wind'&&c.wind?`风向${c.wind>0?'右':'左'}推，向${c.wind>0?'左':'右'}拖抗风`:c?.kind==='bridge-balance'&&c.lean?`重心偏${c.lean>0?'右':'左'}，向${c.lean>0?'左':'右'}轻拖`:'身体未稳住';
 return {summary:`已救回 · ${direction} · −6体力 / +2疲劳`,detail:`${getSetbackAdvice(recent)} 体力−6，疲劳+2；此前的时间与身体消耗保留。`};
}
function setupPad(){
 const pad=$('#control-pad'),area=$('.scene-wrap');
 for(const surface of [pad,area]){
  surface.addEventListener('pointerdown',e=>{if(surface===area&&e.target.closest('button'))return;if(pointer!==null||modal||paused||screen!=='play'||!manual())return;const s=status();if(['retreat','rest','posture'].includes(s.intent.primaryAction)){if(surface===pad){e.preventDefault();requestPlayAction(s.intent.primaryAction);}return;}if(s.locked&&!resumeAwait)return;e.preventDefault();lastSetback=null;pointer=e.pointerId;origin=e.clientX;originY=e.clientY;surface.setPointerCapture(pointer);resumeAwait=false;input.held=true;input.u=0;input.reach=0;renderHud();ensureGameLoop();});
  surface.addEventListener('pointermove',e=>{if(pointer!==e.pointerId)return;e.preventDefault();const logical=(e.clientX-origin)*390/pad.getBoundingClientRect().width;input.u=Math.max(-1,Math.min(1,Math.abs(logical)<4?0:logical/64));if(run.stage==='wall')input.reach=Math.max(0,Math.min(1,(originY-e.clientY)/64));});
  surface.addEventListener('pointerup',e=>{if(pointer!==e.pointerId)return;e.preventDefault();if(run.stage==='wall'){if((input.reach||0)>=.75){queue.wallMove=true;queue.wallAim=Math.max(-1,Math.min(1,(e.clientX-origin)/Math.max(32,originY-e.clientY)));}else{const direction=model.wallGestureTarget(run)<0?'左上':'右上';lastSetback=`再向${direction}滑远一点，松手抓牢。可以滑出操作区。`;}}input.held=false;input.u=0;input.reach=0;pointer=null;renderHud();ensureGameLoop();});
  surface.addEventListener('pointercancel',e=>{if(pointer===e.pointerId)pause('触摸被系统中断，现场已冻结');});surface.addEventListener('contextmenu',e=>e.preventDefault());
 }
}
// Record an observable result from the model separately from viewing the opening brief.
const lessonForAction={bridgeFootPlant:'bridge',bridgePassed:'bridge',footholdSaved:'wall'};
function recordLessonAction(event){
 const key=lessonForAction[event.type];
 if(key&&!lessonActions[key])lessonActions[key]={event:event.type,time:event.time};
}
function events(){while(lastEvent<run.events.length){const e=run.events[lastEvent++];recordLessonAction(e);let text={protection:'安全绳已启动 · 体力−6，疲劳+2',bridgePassed:'越过冰隙 · 梯桥挑战完成',footholdSaved:'落脚已站稳 · 本步位置已保存',wallGroupPassed:'这一段冰壁完成',campCompleted:'补给完成 · 启程冲顶',campResupplied:'补给完成 · 启程冲顶',campBenefit:'补给完成 · 体力+25，疲劳−3，受冷−15',slipAutoRecovered:'角色自行收步稳住，改走雪道',slipSaved:'救险成功，继续沿雪道前进',patchPassed:'已通过冰片',ridgeCheckpoint:'到达中间旗点',summit:'你站上了顶峰！现在返回营地',earlyRelease:'还没到位，先退回本步起点',withdraw:'沿绳收回，不额外扣失误代价',restBooked:'已预约下一处休息点',bookedRestStarted:'到达休息点，开始休息',restEnded:'休息结束，继续旅程'}[e.type];if(e.type==='ridgePostureChanged')text=`换为${e.posture==='low'?'低姿慢行':'直立快走'} · 原地支撑0.4秒`;if(e.type==='returnStarted'){lastSetback=null;text='开始返回 · '+String(e.reason||'主动下撤').replace(/cold/g,'受冷').replace(/stamina/g,'体力').replace(/oxygen/g,'氧气');}if(e.type==='upwardBlocked'){text='下一段余量不足：'+(e.reasons||[]).map(r=>({cold:'受冷',stamina:'体力',oxygen:'氧气'}[r]||r)).join('、');}if(e.type==='wallAimMiss'){lastSetback=`支点在${e.expected<0?'左上':'右上'}方，伸错方向，正在收回。脚点保留，收回后可再试。`;text=lastSetback;}if(e.type==='protection'){const c=e.failureContext,advice=c?.kind==='ridge-wind'&&c.wind?`风把身体推向${c.wind>0?'右':'左'}侧，失衡累积到10。下次向${c.wind>0?'左':'右'}拖抗风，或松手支撑。`:c?.kind==='bridge-balance'&&c.lean?`重心持续偏${c.lean>0?'右':'左'}。下次向${c.lean>0?'左':'右'}轻拖；松手后先踩稳这一步。`:getSetbackAdvice(e);lastSetback=(run.stage==='bridge'?'安全绳已将你拉回桥头':run.stage==='wall'?'已拉回上一脚点':'已拉回上一旗点')+'。'+advice+' 体力−6 / 疲劳+2。';text=advice;}if(e.type==='footholdContact'){text=run.local.committed?'支点已抓牢，正在落脚站稳':'到位了！现在松手，落脚站稳';vib();}if(e.type==='protection'||e.type==='ridgeCheckpoint')vib();if(text){const warning=['protection','wallAimMiss','upwardBlocked','earlyRelease'].includes(e.type),moment=['bridgePassed','wallGroupPassed','campCompleted','campResupplied','campBenefit','slipSaved','ridgeCheckpoint','summit','returnStarted','restBooked','bookedRestStarted','restEnded'].includes(e.type);if(warning&&lastSetback)toast=null;else if(warning)toast={text,until:performance.now()+3500,tone:'warning'};else if(moment)toast={text,until:performance.now()+1800,tone:'moment'};else if(e.type==='footholdSaved'||e.type==='footholdContact'){$('#control-pad')?.setAttribute('data-feedback',e.type);}}}}
function tick(){
 if(screen!=='play'||!run||modal||paused||summitPresentation)return;
 if(resumeAwait){if(!hasQueuedAction())return;resumeAwait=false;input.held=false;input.u=0;}
 const hadSummit=run.summit,stage=run.stage,position=run.p,patch=run.local.patch,offset=run.local.x;
 model.step(run,{...input,...queue},.05);queue={};
 if(stage==='ridge'&&!lessonActions.ridge&&input.held&&run.p>position&&run.phase==='playing')
  lessonActions.ridge={event:'ridgeAdvanced',time:run.time};
 if(patch==='manual'&&!lessonActions.slip&&offset*input.u<0&&Math.abs(run.local.x)<Math.abs(offset))
  lessonActions.slip={event:'slipCorrected',time:run.time};
 events();syncExpeditionAudio();
 if(run.summit&&!hadSummit&&!summitShown){showSummitPresentation();return;}
 if(practice&&!run.finished&&run.stage!==practice)model.startReturn(run,'单关练习完成');
 if(practice&&run.phase==='returning'&&!run.finished){settlePracticeReturn();return;}
 if(run.finished){result();return;}checkStage();
}

function journeyRestState(){
 const v=model.viewState(run),next=model.MAP[run.stage]?.rest?.some(p=>p>run.p+.001);
 return {allowed:!sceneWait()&&!run.pending&&(v.canRest||next||run.restRequest),label:run.restRequest?'取消休息预约':v.canRest?'休息 · 最多10秒':'预约下一处休息',detail:v.canRest?'停稳后恢复体力；达到当前上限提前结束，天气与供氧继续':next?'走到下一处合法休息点时自动开始':'此处没有可用休息点'};
}
function fieldReturnAction(){
 if(paused)return {label:'回到暂停',cancel:true,action:showPauseMenu};
 return {label:'回到现场',cancel:true,action:()=>{resumeAwait=touchResume();closeModal();}};
}
function journeyRoute(){modalOpen('reading','这一趟，走到哪里了',`<div class="timeline">${stageOrder.map((s,i)=>`<p><small>${i+1}</small><span>${names[s]} ${i<stageOrder.indexOf(run.stage)?'✓':s===run.stage?'← 当前位置':''}</span></p>`).join('')}</div><p class="muted">保存点只保存位置，身体消耗跨路段保留。登顶后仍须返回。</p>`,[fieldReturnAction()]);}
function confirmJourneyRetreat(returnToPause=false){
 modalOpen('confirmation',practice?'结束这次练习？':'现在开始下撤？','<p>本局消耗保留。角色先从危险位置收回，再检查能否独立返回；余量不足时由队伍接应。</p>',[{label:practice?'确认结束练习':'确认下撤',danger:true,action:()=>{paused=false;closeModal();input.held=false;input.u=0;resumeAwait=false;if(practice){endPractice();return;}queue={retreat:true};ensureGameLoop();}},{label:returnToPause?'回到暂停':'继续挑战',primary:true,cancel:true,action:returnToPause?showPauseMenu:fieldReturnAction().action}]);
}
function journeyMenuAction(action){
 if(modal?.kind!=='journey')return;
 if(action==='sound'){expeditionAudio.toggleMuted();syncSoundSwitches(overlay,!expeditionAudio.diagnostics().muted);return;}
 if(action==='slow'||action==='normal'){input.slow=action==='slow';for(const button of overlay.querySelectorAll('[data-pace]'))button.setAttribute('aria-pressed',String((button.dataset.pace==='slow')===input.slow));renderHud();return;}
 if(action==='body'){bodyModal();return;}
 if(action==='route'){journeyRoute();return;}
 if(action==='retreat'){confirmJourneyRetreat(true);return;}
 if(action==='rest'&&!journeyRestState().allowed)return;
 if(action==='backtrack'&&(run.stage!=='wall'||!run.local.path||run.pending))return;
 if(action==='exit'){persist();closeModal();paused=false;world();return;}
 if(action!=='rest'&&action!=='backtrack')return;
 paused=false;resumeAwait=false;closeModal();
 if(action==='rest')queue=run.restRequest?{cancelRest:true}:{rest:true};
 if(action==='backtrack')queue.backtrack=true;
 renderHud();ensureGameLoop();
}
function pause(reason='旅程已暂停'){
 expeditionAudio.pause();
 if(summitPresentation){summitExperience?.pause();persist();return;}
 if(screen!=='play'||!run||run.finished||paused)return;
 if(modal){persist();return;}
 paused=true;persist();showPauseMenu();
}
function showPauseMenu(){
 const rest=journeyRestState(),walk=['approach','basin','snow'].includes(run.stage)&&!run.local.patch;
 const env=model.environment(run),time=getJourneyTime(run),restLabel=run.restRequest?'取消预约':model.viewState(run).canRest?'原地休息':'预约休息';
 modalOpen('journey','已暂停',`<div class="journey-menu-scroll" role="region" aria-label="旅程设置"><div class="pause-location"><span>${names[run.stage]} <strong>${stagePercent()}%</strong></span><time aria-label="山中时刻 ${time.time||'—'}"><small>山中时刻</small><br>${time.time||'—'}</time><small>游玩时间<br>${clock(run.time-practiceStartedAt)}</small></div><p class="pause-freeze">时间与身体消耗已冻结</p>${soundSwitch(!expeditionAudio.diagnostics().muted,'data-journey-action="sound"')}${walk?`<div class="game-setting-row"><span>行进速度</span><div class="game-segment" role="group" aria-label="行进速度"><button data-journey-action="normal" data-pace="normal" aria-pressed="${!input.slow}">正常</button><button id="slow-button" data-journey-action="slow" data-pace="slow" aria-pressed="${input.slow}">慢行</button></div></div>`:''}<div class="pause-shortcuts"><button id="rest-button" class="pause-shortcut" data-journey-action="rest" ${!rest.allowed?'disabled aria-disabled="true"':''} aria-label="${esc(rest.label+'，'+rest.detail)}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Zm12 1h2a3 3 0 0 1 0 6h-2M3 22h16M7 2v3m4-3v3"/></svg><span>${restLabel}</span><small>${run.restRequest?'已安排':model.viewState(run).canRest?'最多10秒':'下一休息点'}</small></button><button class="pause-shortcut" data-journey-action="body">${icon('user-round')}<span>身体</span><small>${f(env.temp)}°C · 风 ${f(Math.abs(env.wind),1)}</small></button><button class="pause-shortcut" data-journey-action="route">${icon('mountain-snow')}<span>路线</span><small>查看本次进度</small></button></div>${!rest.allowed?`<p class="pause-available-note">${esc(rest.detail)}</p>`:''}${run.stage==='wall'&&run.local.path?`<button id="backtrack-button" class="textbtn" data-journey-action="backtrack" ${run.pending?'disabled':''}>安全回到本段入口</button>`:''}<div class="pause-footer-actions"><button data-journey-action="exit">${icon('arrow-left')} ${practice?'退出练习':'保存退出'}</button><button data-journey-action="retreat" class="is-danger">${practice?'结束练习':'开始下撤'} ${icon('arrow-down')}</button></div><details class="journey-credits"><summary>素材与录音来源</summary><a href="./assets/audio/SOURCES.md" target="_blank" rel="noopener">录音来源与处理说明</a><a href="./assets/photography/sources.html" target="_blank" rel="noopener">摄影与场景来源</a></details></div>`,[{label:'继续旅程',primary:true,action:()=>{paused=false;resumeAwait=touchResume();closeModal();renderHud();ensureGameLoop();}}]);
}

function manual(){return run&&(['bridge','wall','ridge'].includes(run.stage)||run.local.patch==='manual');}
function touchResume(){return manual()&&!run.pending&&!(run.stage==='wall'&&(['select','bearing'].includes(run.local.phase)||run.local.committed));}
function restoreLegacy(){const previousConfig=config;try{const s=JSON.parse(localStorage.getItem('mocklife-run-v43'));if(!s) return world();run=s.run;run.rested=new Set(run.rested);run.paused=false;config={...config,...s.config};config.technique=run.techniqueId||'guided';practice=s.practice;practiceStartedAt=0;practiceProtections=0;summitShown=run.summit;tutorials=new Set(s.tutorials);lessonActions={...s.lessonActions};plan=departureForConfig();seenStage=run.stage;lastEvent=run.events.length;paused=false;queue={};input={held:false,u:0,slow:false};resumeAwait=touchResume();playShell();if(s.presentation?.kind==='summit'&&run.summit){showSummitPresentation(s.presentation);return;}if(['bridge','wall','ridge'].includes(run.stage)&&!tutorials.has(run.stage))tutorial(run.stage);else if(run.local.patch==='manual'&&!tutorials.has('slip'))tutorial('slip');toast={text:'上次现场已恢复，资源和天气不重置',until:performance.now()+4000};}catch{
 config=previousConfig;run=null;journeys();
 modalOpen('reading','旧版三挑战暂时无法恢复','<p>可在旧版旅程中导出原文件。</p>',[{label:'返回旧版旅程',cancel:true,action:openLegacyJourneys}]);
}}
function wallBodyDetails(){
 if(run.stage!=='wall')return '';
 return `<div class="card"><p>第${run.local.group+1}段步幅 · 沿同一根固定绳，每次只抓一个支点。</p>${['near','far'].map(id=>{const a=model.assessWallPath(run,id);return `<p>${id==='near'?'小步稳上 · 3步':'大步跨上 · 2步'}：${a.feasible?`约${f(a.time)}秒，耗体力${f(a.cost,1)}`:esc(a.reason)}。</p>`;}).join('')}<small>步幅用时与消耗按当前身体、装备和天气计算；小步多抓一次，大步更费力。选定后仍须亲自完成每次滑动。</small></div>`;
}
function ridgeBodyDetails(){
 if(run.stage!=='ridge'||!run.config.ridgePosture||run.phase==='returning'||run.summit)return '';
 const posture=model.getRidgePosture(run),current=getRidgeOutlook(run),low=getRidgeOutlook(run,{posture:'low',fromCurrent:true});
 const budgets=['upright','low'].map(id=>{const b=getRidgeOutlook(run,{posture:id,fromCurrent:true}),name=model.getRidgePosture(run,id).label;return `<p>${name}：到${b.targetLabel}约${Math.ceil(b.moveSeconds)}秒；走完这一段 + 返回需氧约${Math.ceil(b.requiredOxygen)}秒${b.allowed?'':'，余量不足'}。</p>`;}).join('');
 return `<div class="card"><p>当前${posture.label} · 失衡${f(run.local.z,1)}/10。失衡到10会救回上一旗点，身体消耗保留。</p>${budgets}<small>这是到${current.targetLabel}这一段的预算，含一次救回、返回与缓冲；不是整条山脊的总余程。低姿迎风面${f(low.windExposure*100)}%、速度${f(low.speedFactor*100)}%，走得更久、整段更耗氧。换姿需0.4秒，原地支撑和等风也会耗氧。</small></div>`;
}
function bodyModal(){if(!run)return;const live=status(),feedback=playFeedback();const a=model.getCapabilities(run.body,run.gear,run.r),v=model.viewState(run);modalOpen('reading','你的身体，此刻',`<p class="live-situation"><strong>${esc(live.title)}</strong><br>${esc(live.sub)}</p><div class="two-col stats"><div><strong>${f(run.r.stamina,1)} / ${f(v.bodyState.staminaCap,1)}</strong><small>体力 / 当前可恢复上限</small></div><div><strong>${f(run.r.fatigue,1)}</strong><small>累积疲劳 · 普通休息不减</small></div><div><strong>${f(run.r.coldLoad,1)} / 80</strong><small>受冷程度 / 严重状态线</small></div><div><strong>${run.oxygenEnabled?f(run.r.oxygenSeconds)+'秒':'尚未启用'}</strong><small>供氧剩余时间</small></div></div><p class="muted">疲劳每增加2分，体力上限下降1分。体力低于30、受冷超过40会削弱动作；受冷到80或启用后氧气耗尽，由队伍协助撤离。</p>${run.stage==='bridge'&&run.config.bridgeFootsteps?'<p class="muted">梯桥保护：重心越界持续0.6秒会被拉回桥头，另扣6体力、增加2疲劳；此前的耗时与消耗不返还。桥上停步仍会耗力、受风。</p>':''}${feedback?`<div class="card recent-feedback"><p>最近一次动作反馈</p><p>${esc(feedback.detail)}</p></div>`:''}${wallBodyDetails()}${ridgeBodyDetails()}<p class="muted">本局技能：冰镐${getSkillInfo('iceTool',run.skills?.iceTool??1).levelLabel} · 固定绳${getSkillInfo('fixedRope',run.skills?.fixedRope??1).levelLabel}。出发后保持本局档案。</p><div class="card"><p>当前平衡 ${f(a.balance,1)} / 基础 ${run.body.balance}<br>当前力量 ${f(a.strength,1)} / 基础 ${run.body.strength}<br>速度 ${f(a.speedMultiplier*100)}% · 体力成本 ${f(a.staminaCostMultiplier,2)}倍</p><small>由身体、装备负担、疲劳与受冷共同计算。</small></div>`,[fieldReturnAction()]);}
function result(){leaveDetail();screen='result';pointer=null;input.held=false;const pr=practice?getPracticeResult(practice,run,practiceStartedAt):null;const [title,description]=pr?[pr.title,pr.description]:outcomes[run.outcome],seconds=pr?Math.max(0,(practiceReturnStartedAt??run.time)-practiceStartedAt):run.time,protectionCount=Math.max(0,run.protections-practiceProtections),facts=getRunFacts(run,{startedAt:practiceStartedAt,practice}),record={time:new Date().toLocaleString('zh-CN'),outcome:practice?(pr.passed?'practice_passed':'practice_ended'):run.outcome,title,seconds,protections:protectionCount,body:run.bodyId,gear:run.gearId,equipmentSnapshot:run.equipmentSnapshot?structuredClone(run.equipmentSnapshot):null,forecast:run.forecast,variant:run.variant||null,technique:run.techniqueId||'guided',milestones:buildExplorationMilestones(run,practice),practice,summit:!practice&&run.summit,endReason:getOutcomeReason(run,{practice,passed:pr?.passed}),facts,choices:run.wallChoices.filter(x=>x.time>=practiceStartedAt)};travel=rememberRouteCompletions(travel,[record]);saveTravel();history.unshift(record);history=history.slice(0,15);try{localStorage.setItem('mocklife-history-v11',JSON.stringify(history));if(!practice)localStorage.removeItem('mocklife-run-v43');}catch{}
 const reason=getOutcomeReason(run,{practice,passed:pr?.passed});const keyEvents=run.events.filter(e=>e.time>=practiceStartedAt&&['bridgePassed','wallGroupPassed','protection','summit','returnStarted','restStarted','campBenefit'].includes(e.type));
 const equipmentNote=run.protections?'失误回退只改变位置，之前的消耗没有重置。':run.equipmentSnapshot?`${run.equipmentSnapshot.name} · ${f(run.gear.weightKg,1)}kg。身体、负重与天气共同影响这次消耗。`:run.gearId==='grip'?'冰面方案：更易站稳，高处仍会积累受冷。':'防寒方案：受冷较慢，也承担行动负担。';
 app.innerHTML=renderJourneyAftermath({run,practice,practiceResult:pr,seconds,protectionCount,facts,reason,keyEvents,startedAt:practiceStartedAt,returnSkipped:practiceReturnSkippedSeconds>0,endTime:getJourneyTime(run),startTime:practice?getJourneyTime(run,practiceStartedAt):{time:run.departure?.time},equipmentNote});canvas=null;}

function journeyEdition(record){
 if(record.practice)return '单关练习';
 if(record.mode==='open-field-v16')return '旧版南坡 · 1:50 缩编';
 if(!record.mode&&Array.isArray(record.choices))return '旧版三挑战';
 if(record.variant==='summer')return '夏季珠峰';
 if(record.variant==='winter')return '冬季珠峰';
 return '珠峰南坡 · 季节未记录';
}
function journeys(){
 leaveDetail();screen='journeys';run=null;
 const archives=legacyJourneys(localStorage);
 app.innerHTML=`<section class="screen scroll expedition-log">${top('profile','旅程记录')}<div class="page-content"><h1>走过的路，<br>会留下来。</h1>${activeMetric()?'<button class="primary" data-action="restore">继续尚未完成的旅程 →</button>':''}${archives.length?'<button class="btn secondary" data-action="legacy-journeys">旧版旅程与备份</button>':''}${history.length?history.map(h=>`<div class="card"><div class="row"><strong>${journeyEdition(h)} · ${h.practice?'单关记录':h.summit?'已登顶':'未登顶'}</strong><span class="tag">${formatJourneyDuration(h.seconds)}</span></div><p>${esc(h.title||(h.practice?'单关练习记录':outcomes[h.outcome]?.[0]||'旅程记录'))}</p>${h.endReason&&h.endReason!==h.title?`<p class="muted">${esc(h.endReason)}</p>`:''}<small>${esc(h.time)} · ${h.protections}次安全绳保护</small>${h.facts?.length?`<details><summary>${h.mode==='south-col-metric'&&!h.reviewVersion?'沿途记录':'回顾选择与消耗'}</summary>${[...new Set(h.facts)].filter(x=>x!==h.title&&x!==h.endReason).map(x=>`<p>${esc(x)}</p>`).join('')}</details>`:''}</div>`).join(''):'<div class="card"><h2>你的第一段经历，还在等你</h2><p class="muted">去世界中选择珠峰，完成一次旅程后在这里回顾。</p><button class="primary" data-action="detail">去珠峰 →</button></div>'}</div>${nav('journeys')}</section>`;canvas=null;app.querySelectorAll('.expedition-log details').forEach(el=>el.addEventListener('toggle',()=>{if(el.open)el.scrollIntoView({block:'nearest',behavior:'instant'});}));}

function openSnowTrial(){
 if(!ensureRouteAccess())return;const equipmentCheck=equipmentAssessment();if(!equipmentCheck.canPractice){closeModal();prepare();return;}
 closeModal();leaveDetail();disposeUnifiedScene();screen='snow-trial';const ticket=++snowTrialTicket;
 app.innerHTML='<div class="snow-trial-entry" role="status">正在进入昆布雪地…</div>';
 const options={...departureForConfig(),departure:{date:config.date,time:config.hour},body:config.body,gear:config.gear,technique:config.technique,equipmentSnapshot:createEquipmentSnapshot(currentLoadout(),equipmentEnvironment())};
 import('./field-lab-snow-trial.mjs?build=khumbu-stride-31').then(({mountSnowTrial})=>{if(ticket!==snowTrialTicket||screen!=='snow-trial')return;snowTrial=mountSnowTrial(app,{options,onExit:()=>{snowTrial=null;snowTrialTicket++;detail();}});}).catch(()=>{if(ticket!==snowTrialTicket)return;app.innerHTML='<section class="screen"><div class="page-content"><h1>雪地尚未载入</h1><p>请返回珠峰后重试。</p><button data-action="detail" class="primary">返回珠峰</button></div></section>';});
}
function practiceModal(){modalOpen('navigation','选择一段练习',`<p class="practice-context">${config.body==='agile'?'敏捷型':'耐力型'} · ${esc(currentLoadout().name)}</p><p class="practice-boundary">独立练习，不影响本次旅程，不计登顶。</p>`,[
 {label:'昆布雪地',description:'局部自由探索 · 主动往返',action:openSnowTrial},
 {label:'冰瀑梯桥',description:'跨越冰隙，控制落脚与重心',action:()=>start('bridge')},
 {label:'洛子冰壁',description:'沿固定绳，选择步幅与支点',action:()=>start('wall')},
 {label:'顶峰山脊',description:'观察阵风，选择行进姿态',action:()=>start('ridge')},
 {label:'调整身体与装备',secondary:true,action:()=>{closeModal();prepare();}},
]);}
function departureChanged(e){
 if(!departureDraft||modal?.kind!=='departure'||!['departure-date','departure-hour'].includes(e.target.id))return false;
 const dateField=$('#departure-date'),hourField=$('#departure-hour'),date=typeof dateField?.value==='string'?dateField.value:departureDraft.date,hour=typeof hourField?.value==='string'?hourField.value:departureDraft.hour;
 const min=departureDraft.variant==='winter'?'2026-12-01':'2026-06-01',max=departureDraft.variant==='winter'?'2027-02-28':'2026-08-31';
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<min||date>max||dateField?.checkValidity&&!dateField.checkValidity()){dateField?.reportValidity?.();dateField?.focus?.();return false;}
 if(!['01:00','05:00','09:00','13:00','17:00','21:00'].includes(hour))return false;
 departureDraft={...departureDraft,date,hour};$('#forecast-card').innerHTML=forecastCard(departureForConfig(departureDraft));return true;
}
app.addEventListener('change',departureChanged);overlay.addEventListener('change',e=>{if(e.target.id==='world-region'){worldFilters.region=e.target.value;refreshWorldResults();}else departureChanged(e);});overlay.addEventListener('input',e=>{if(e.target.id==='world-query'){worldFilters.query=e.target.value;refreshWorldResults();}else if(e.target.id==='loadout-name')clearLoadoutNameError();});
app.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.mainTab){
  if(screen==='stories')return;
  const tab=b.dataset.mainTab,shown=screen==='world'?'globe':screen;
  if(tab!==shown)stories.selectMainTab(tab);
  return;
}if(b.dataset.profilePanel){profileDataPanel(b.dataset.profilePanel);return;}if(b.dataset.bodyMetric){bodyMetricInfo(b.dataset.bodyMetric);return;}if(b.dataset.skillInfo){skillInfo(b.dataset.skillInfo);return;}if(b.dataset.variant){setVariant(b.dataset.variant);return;}if(b.dataset.globe){globeController?.[b.dataset.globe]?.();return;}if(b.dataset.worldDepth){worldDepthAction(b.dataset.worldDepth);return;}if(b.dataset.worldMode){if(regionalController||regionalLoading){exitRegional({overview:true});return;}if(b.dataset.worldMode==='orbit'&&worldBrowsingRegion)selectWorldPlace(worldSelected);else requestWorldCamera('mode',{mode:b.dataset.worldMode});return;}if(b.dataset.placeInfo){showPlaceInfo(b.dataset.placeInfo);return;}if(b.dataset.placePreview){previewPlace(b.dataset.placePreview);return;}if(b.dataset.routeStop){focusTerrainStop(b.dataset.routeStop);return;}if(b.dataset.view){$('#route-focus-note')?.classList.add('hidden');selectTerrainView(b.dataset.view);return;}if(b.dataset.terrainAction){const a=b.dataset.terrainAction;if(a==='retry'){terrainController?.destroy();terrainController=null;mountPreview(true);}else if(a==='expand')toggleTerrainExpanded();else if(a==='reset')selectTerrainView('south');else terrainController?.[a]?.();return;}if(b.dataset.equipmentSlot){openEquipmentSlot(b.dataset.equipmentSlot);return;}if(b.dataset.equipmentCandidate){chooseEquipmentItem(b.dataset.equipmentCandidate);return;}if(b.dataset.equipmentPreset){selectPackingSet(b.dataset.equipmentPreset);return;}if(b.dataset.body){config.body=b.dataset.body;saveConfig();prepare();return;}if(b.dataset.gear){setEquipmentDraft(b.dataset.gear);return;}if(b.dataset.ridgePosture){selectRidgePosture(b.dataset.ridgePosture);return;}if(b.dataset.path){queue.path=b.dataset.path;return;}const action=b.dataset.action;const handlers={'play-primary':()=>{if(e.detail===0)requestPlayAction(getPlayIntent(run).primaryAction);},'play-retreat':()=>requestPlayAction('retreat'),world:()=>returnFromVisit(),stories:()=>stories.fromGlobe(),detail:()=>screen==='world'?previewPlace('everest'):detail(),prepare,'retry-world':retryUnifiedScene,'cancel-camp-fitting':()=>returnFromCampFitting(false),'packing-person':packingPerson,'loadout-library':openLoadoutLibrary,'save-loadout':openSaveLoadout,'confirm-save-loadout':confirmSaveLoadout,'packing-more':packingMore,'packing-details':packingDetails,'packing-risks':packingRisks,'packing-item-info':packingItemInfo,'packing-inspect':inspectPacking,'packing-undo':undoPacking,'departure-sheet':openDeparture,'destination-route':focusDestinationRoute,'more-destination':moreDestination,'route-brief':openRouteBrief,'terrain-views':terrainViews,'world-list':openWorldDirectory,'region-list':()=>worldList(worldBrowsingRegion?.ids||null),'browse-world':openWorldDirectory,'focus-destination':()=>requestWorldCamera('select',{detail:true}),passport:showPassportSettings,'toggle-passport':togglePassport,'return-place-browser':returnToPassportBrowser,'place-preview':()=>previewPlace(worldSelected),'profile-settings':()=>profileSettings('body'),'qualification-settings':qualificationSettings,'technique-settings':()=>profileSettings('technique'),'body-all':allBodyData,'avatar-reset':()=>avatarController?.reset(),'route-access':showRouteAccess,'winter-route':()=>setVariant('winter'),'world-source':worldSource,'photo-fallback':usePhotoFallback,clock:clockModal,'scene-source':()=>{modalOpen('reading','实景与互动的边界','<p>冰瀑入口复用 lijinchen 的 PR #7：约52米照片推断的雪地几何、动捕行走与登山杖；本局进度、天气、负重和暂停由原旅程驱动，未接入独立演示的假心率、血氧或体力规则。局部路线按游戏进度压缩，不是等比例登山路线。梯桥复用原3D登山者、梯子与绳索。冰壁和山脊使用已署名的实景照片，镜头、风雪和动作提示为游戏演绎。</p><p class="muted">照片并非实时影像；山中时刻用于游戏调色与环境演算。单张照片恢复不等于可自由环绕的实测场景。</p><p>铝梯脚步：Eelke / CC BY 3.0，经 OpenGameArt 裁切版。</p><p><a href="./assets/audio/SOURCES.md" target="_blank" rel="noopener">录音来源与处理说明</a> · <a href="./assets/audio/THIRD_PARTY_AUDIO.txt" target="_blank" rel="noopener">第三方声音署名与许可</a></p><p><a href="./assets/photography/sources.html" target="_blank" rel="noopener">摄影署名、许可与复用代码来源</a> · <a href="./assets/snow-trek-pr7/photo-patch/provenance.json" target="_blank" rel="noopener">PR #7 局部重建来源</a></p>',[{label:'继续旅程',primary:true,cancel:true,action:()=>{resumeAwait=touchResume();closeModal();}}]);},start:()=>start(),retry:()=>start(practice),journeys,profile,restore,practice:practiceModal,'start-journey':startOpenJourney,'legacy-journeys':openLegacyJourneys,'terrain-source':terrainSource,'preview-next':()=>{const w=getWalkOutlook(run);if(w)tutorial(w.nextStage,true);},pause:()=>pause(),body:bodyModal,route:journeyRoute,slow:()=>{input.slow=!input.slow;renderHud();},rest:()=>{queue=run.restRequest?{cancelRest:true}:{rest:true};},backtrack:()=>{queue.backtrack=true;},retreat:()=>{if(practice)endPractice();else confirmJourneyRetreat();}};handlers[action]?.();if(screen==='play')ensureGameLoop();});
overlay.addEventListener('click',e=>{const own=e.target.closest('button');if(own?.dataset.departureVariant){setDepartureVariant(own.dataset.departureVariant);return;}if(own?.dataset.journeyAction){journeyMenuAction(own.dataset.journeyAction);return;}if(own?.dataset.loadoutSelect){selectPackingSet(own.dataset.loadoutSelect);return;}if(own?.dataset.loadoutRemove){confirmRemoveLoadout(own.dataset.loadoutRemove);return;}if(own?.dataset.action==='apply-departure'){applyDeparture();return;}if(own?.dataset.action==='manage-loadouts'){openLoadoutLibrary(!packingManage);return;}if(own?.dataset.action==='save-loadout'){openSaveLoadout();return;}if(own?.dataset.action==='confirm-save-loadout'){confirmSaveLoadout();return;}if(own?.dataset.atlasAction){atlasAction(own.dataset.atlasAction);return;}if(own?.dataset.worldActivity){worldFilters.activity=own.dataset.worldActivity;worldFilters.kind='all';refreshWorldResults();return;}if(own?.dataset.worldKind){worldFilters.kind=own.dataset.worldKind;refreshWorldResults();return;}if(own?.dataset.routeStop){focusTerrainStop(own.dataset.routeStop);return;}if(own?.dataset.action==='everest-stories'){placeReading('everest');return;}if(own?.dataset.action==='route-access'){closeModal();showRouteAccess();return;}if(modal?.atlas&&e.target===overlay){closeModal();return;}const b=e.target.closest('[data-world-select]');if(!b?.dataset.worldSelect)return;closeModal();if(screen!=='world')world();selectWorldPlace(b.dataset.worldSelect);});
// The walking scenes own their own sound banks. Unlock this expedition mix on
// a real gesture in its own journey or on an action that launches/restores it.
function unlockJourneySound(event){
 if(!event.isTrusted)return;
 if(screen==='play'||screen==='prepare'||event.target.closest?.('[data-action="restore"],[data-action="start"],[data-practice],#packing-depart'))expeditionAudio.unlock();
}
document.addEventListener('pointerdown',unlockJourneySound,{capture:true});
document.addEventListener('keydown',unlockJourneySound,{capture:true});
document.addEventListener('visibilitychange',()=>{
 if(screen!=='world')return;
 const controller=worldRenderer==='light'?lightWorld:continuousController;
 if(document.hidden){worldCameraNavigation.suspend();controller?.pause();}
 else if(!modal){controller?.resume();worldCameraNavigation.flush();}
 syncWorldCameraStatus();
});
document.addEventListener('visibilitychange',()=>{if(activityPreview){if(document.hidden)activityPreview.pause();else activityPreview.resume();}if(document.hidden)pause('应用进入后台，现场已冻结');else if(summitPresentation){summitExperience?.resume();syncExpeditionAudio();}});window.addEventListener('blur',()=>pause('窗口失去焦点，现场已冻结'));window.addEventListener('pagehide',persist);window.addEventListener('focus',()=>{if(summitPresentation){summitExperience?.resume();syncExpeditionAudio();}});
window.addEventListener('keydown',e=>{if(summitPresentation){if(e.code==='Escape'){e.preventDefault();summitExperience?.skip();}return;}if(screen==='detail'&&e.code==='Escape'&&!modal){toggleTerrainExpanded(false);return;}if(modal){if(e.code==='Escape'){e.preventDefault();dismissModal();return;}if(e.code==='Tab'){const items=[...overlay.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary,a[href]')].filter(node=>typeof node.getClientRects!=='function'||node.getClientRects().length>0);if(items.length){e.preventDefault();const current=items.indexOf(document.activeElement),next=(current+(e.shiftKey?-1:1)+items.length)%items.length;items[next].focus();}}return;}if(screen!=='play'||paused||run.pending)return;if(e.repeat&&(e.code==='Space'&&!input.held||e.code.startsWith('Arrow')&&!input.u))return;if(e.code==='KeyC'&&!e.repeat&&run.stage==='ridge'&&run.config.ridgePosture){e.preventDefault();selectRidgePosture(model.getRidgePosture(run).id==='low'?'upright':'low');return;}if(e.code==='Space'&&e.target?.closest?.('button')&&e.target.closest('button').id!=='control-pad')return;if(e.code==='Space'&&manual()){const intent=getPlayIntent(run);if(['retreat','rest','posture'].includes(intent.primaryAction)){e.preventDefault();if(!e.repeat)requestPlayAction(intent.primaryAction);return;}e.preventDefault();resumeAwait=false;input.held=true;lastSetback=null;if(run.stage==='wall')input.reach=1;}if(e.code==='ArrowLeft'){input.u=-1;if(run.stage==='wall')input.wallAim=-1;}if(e.code==='ArrowRight'){input.u=1;if(run.stage==='wall')input.wallAim=1;}ensureGameLoop();});window.addEventListener('keyup',e=>{if(e.code==='Space'){if(screen==='play'&&!modal&&!paused&&run?.stage==='wall'&&input.held){queue.wallMove=true;queue.wallAim=input.wallAim??0;ensureGameLoop();}input.held=false;input.u=0;input.reach=0;input.wallAim=0;}if(e.code.startsWith('Arrow'))input.u=0;});
function frame(now){gameLoopActive=false;if(summitPresentation){accumulator=0;return;}syncExpeditionAudio();const dt=Math.min(.1,(now-prevFrame)/1000||0);prevFrame=now;if(screen==='play'&&!modal&&!paused&&!sceneWait()&&(!resumeAwait||hasQueuedAction())){accumulator+=dt;let n=0;while(accumulator>=.05&&n++<4){accumulator-=.05;tick();if(screen!=='play'||modal||paused||resumeAwait){accumulator=0;break;}}}else accumulator=0;
 if(canvas&&now-lastDraw>=33){lastDraw=now;syncSnowWalk();syncPhotoBridge();if(!(photoBridgeReady&&run?.stage==='bridge')&&!(snowWalkReady&&run?.stage==='approach'))drawScene(canvas,run,{hud:'scene-v11',screen:screen==='play'?'play':screen==='result'?'result':'detail',now:screen==='play'?run.time:now/1000,playIntent,held:input.held,u:input.u,slow:input.slow});}if(screen==='play'&&!modal&&!paused&&now-lastHud>100){lastHud=now;renderHud();}if(now-savedAt>2000){savedAt=now;if(screen==='play')persist();}if(screen==='play'&&!modal&&!paused&&(!resumeAwait||hasQueuedAction())){gameLoopActive=true;requestAnimationFrame(frame);}}
function enterBasecamp(){
 screen='basecamp-entry';
 const probe=new URLSearchParams(location.search).get('test');
 if(probe==='basin'){
   fetch('./assets/journey/basin-environment-sample.json').then(response=>{
     if(!response.ok)throw Error('场景载入失败');
     return response.json();
   }).then(snapshot=>{if(screen==='basecamp-entry')launchArchivedExpedition(snapshot);})
     .catch(()=>{if(screen==='basecamp-entry')location.replace('./everest-field.html?start=basecamp');});
   return;
 }
 if(['bridge','wall','ridge','summit','bottle','cold','heat','gas-empty'].includes(probe)){launchArchivedExpedition();return;}
 app.innerHTML='<section class="screen"><div class="page-content"><h1>珠峰南坡 · 大本营</h1><button class="primary" data-action="prepare">查看整备</button><button class="textbtn" data-action="world">返回世界</button></div></section>';
 if(!accessForVariant().allowed){detail();showRouteAccess();return;}
 if(config.variant!=='summer'||checkDepartureOnEntry){prepare();return;}
 startOpenJourney();
}
const linkedTrail=new URLSearchParams(window.location?.search).get('place');
const directDestination=new URLSearchParams(location.search).get('destination');
const entryView=new URLSearchParams(location.search).get('view');
if(entryView==='directory'&&!window.history.state?.mocklifeStories){
 const standalone=new URL('./field-atlas/directory.html',location.href);
 standalone.search=location.search;standalone.searchParams.delete('view');location.replace(standalone.href);
}
else if(entryView==='passport'&&window.history.state?.mocklifeStories?.surface==='directory-passport')stories.start();
else if(new URLSearchParams(location.search).get('walk')==='stages')enterWesternCwm(true,true,true);
else if(WORLD_PLACES.some(p=>p.id===directDestination))stories.openPlace(directDestination);
else if(getTrail(linkedTrail)&&travel.passport)stories.openPlace(worldId(linkedTrail));else if(new URLSearchParams(window.location?.search).get('walk')==='south-col')enterWesternCwm(true,true);else if(new URLSearchParams(window.location?.search).get('walk')==='western-cwm')enterWesternCwm(true);else if(new URLSearchParams(window.location?.search).get('start')==='basecamp')enterBasecamp();else if(new URLSearchParams(location.search).get('view')==='passport')showPassportSettings({returnToList:true});else if(new URLSearchParams(location.search).get('view')==='globe')stories.startGlobe();else stories.start(new URLSearchParams(location.search).get('story'));
