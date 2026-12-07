import {hhmm,clamp} from './cwm-walk-state.mjs';
import {bindFieldCameraTouch} from './field-camera-touch.mjs?build=khumbu-camera-33';
import {soundSwitch,syncSoundSwitches} from './game-controls.mjs?build=v21.2-20261105-route-stories';
import {createExpeditionAudio} from './field-lab-audio-system.mjs?build=khumbu-field-30';
import {createEverestDescentAudio} from './everest-descent-audio.mjs';
import {createAscentAudio} from './everest-ascent-audio.mjs?build=everest-ascent-116';
const style=new URL('./cwm-walk.css?build=everest-ascent-91',import.meta.url).href;
const svg=(d,v='0 0 24 24')=>'<svg aria-hidden="true" viewBox="'+v+'" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
const strideReasons=Object.freeze({rope:'绳段慢行',steep:'陡滑处慢行',condition:'身体需要缓步',altitude:'高处慢行',obstacle:'前方无法通过'});
const strideMark=svg('m6 15 6-4 6 4m-12-5 6-4 6 4');
const pauseIcon=svg('M8.5 5v14M15.5 5v14'),arrow=svg('M5 12h14m-6-6 6 6-6 6');
const musicIcon='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
const meters=n=>n>=1000?(n/1000).toFixed(1)+' km':Math.max(0,Math.round(n))+' m';
export function mountCwmWalk(host,{snapshot,onExit,storage,qa=false,full=false,routeHud=null,onRecord=null,returnLabel=null,stages=null,embeddedShell=false,initialMuted=false,onReady=null,initialStop=null,onStatus=null}){
 if(!document.querySelector('link[data-cwm-style]')){const link=document.createElement('link');link.rel='stylesheet';link.href=style;link.dataset.cwmStyle='';document.head.append(link);}
 const root=document.createElement('section');root.className='cwm-walk'+(embeddedShell?' is-shell-embedded':'');root.setAttribute('aria-label',stages?'珠峰南坡分段试走':full?'珠峰南坡完整米制旅程':'西冰斗真实尺度步行');host.replaceChildren(root);
 root.innerHTML=`<div class="cwm-frame"></div><header class="cwm-head" hidden><div><span data-read="place">珠峰南坡</span><h1>${full?'珠峰南坡':'西冰斗'}</h1><small data-read="fix"></small></div><button class="cwm-pause" data-cmd="pause" aria-label="暂停步行">${pauseIcon}</button></header>
 <button class="cwm-course" data-cmd="bearing" aria-label="朝向下一处路线"><i>${svg('M12 3 17 18l-5-3-5 3z')}</i><span data-read="goal"></span></button>
 <button type="button" class="cwm-wall-gaze" data-cmd="look" hidden>${svg('M2 18 9 8l3 5 3-8 7 13M5 21h14')}仰望冰壁</button>
 <div class="cwm-gesture" tabindex="0" role="region" aria-label="拖动环视，双指缩放；方向键观察，加减键缩放"></div>
 <div class="cwm-foot" hidden><div class="cwm-stick" role="group" aria-label="${full?'移动摇杆：向前推过上沿奔跑，收回圈内步行，松手停下。键盘 W A S D 移动，按住 Shift 向前跑。':'移动摇杆，键盘 W A S D 可移动'}"><span></span>${full?'<i class="cwm-stride-mark" aria-hidden="true">'+strideMark+'</i>':''}</div><span class="cwm-teach" data-read="teach" hidden></span>${full?'<output class="cwm-stride-feedback" aria-live="off" hidden></output>':''}</div>
 <div class="cwm-note" role="status" hidden></div><div class="cwm-panel" role="region" aria-label="现场状态"></div>`;
 const el=q=>root.querySelector(q),cmd=(label,key,cl='')=>'<button type="button" data-cmd="'+key+'" class="'+cl+'">'+label+'</button>';
 const panel=el('.cwm-panel'),field=el('.cwm-frame'),stick=el('.cwm-stick'),gesture=el('.cwm-gesture'),note=el('.cwm-note');
 let sharedAudioCtx=null;
 function getSharedAudioContext(){
  if(sharedAudioCtx)return sharedAudioCtx;
  const AudioCtx=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!AudioCtx)return null;
  try{sharedAudioCtx=new AudioCtx({latencyHint:'interactive'});}catch{sharedAudioCtx=null;}
  return sharedAudioCtx;
 }
 const syncBgmLabel=tr=>{const node=el('[data-read="bgm-track"]');if(node&&tr?.title)node.textContent=tr.title+' · 换一首';};
 const head=el('.cwm-head'),foot=el('.cwm-foot'),course=el('.cwm-course'),ctl=new AbortController(),audio=createExpeditionAudio({walkableSummit:full,audioContextFactory:getSharedAudioContext,autoSuspend:false}),ascentAudio=createAscentAudio({getContext:getSharedAudioContext,onTrackChange:syncBgmLabel}),descentAudio=createEverestDescentAudio({getContext:getSharedAudioContext,getSharedBus:()=>ascentAudio.getSharedBus?.()}),keys=new Set(),pointers=new Map(),axis={x:0,y:0,run:false};
 const musicTrackRow=()=>{const tr=ascentAudio.getCurrentTrack?.();const label=tr?.title?(tr.title+' · 换一首'):'随机配乐 · 换一首';return '<button type="button" class="sc-list-row" data-cmd="next-track"><span class="sc-list-left">'+musicIcon+'<span>背景配乐</span></span><span class="sc-list-val" data-read="bgm-track">'+label+'</span></button>';};
 if(initialMuted&&!audio.diagnostics().muted)audio.toggleMuted();
 descentAudio.setMuted(audio.diagnostics().muted);
 ascentAudio.setMuted(audio.diagnostics().muted);
 const strideOutput=el('.cwm-stride-feedback');
 const strideHint=el('.cwm-stride-mark');
 const isDesktopPointer=matchMedia('(pointer:fine) and (hover:hover)').matches;
 const freeMoveLabel=isDesktopPointer?(full?'移动摇杆：向前推过上沿奔跑，收回圈内步行，松手停下。键盘 W A S D 移动，按住 Shift 向前跑。':'移动摇杆，键盘 W A S D 可移动'):(full?'移动摇杆：向前推过上沿奔跑，收回圈内步行，松手停下。':'移动摇杆控制步行方向');
 stick.setAttribute('aria-label',freeMoveLabel);
 const teachEl=el('[data-read=teach]');
 if(teachEl)teachEl.style.transition='opacity 0.55s ease';
 const runSound={events:[],phase:'playing',stage:'basin',time:0,p:0,pending:null};let journeyHUD=null,scene,st='loading',disposed=false,sid=null,raf=0,last=0,lastHud=-100,noteTimer,teachShowTimer=0,teachFadeTimer=0,lastAttachedHint=false,autoFlagPhotoTimer=0,autoSummitPosterUrl='',loadRetryTimer,badSave=false,tuckPointerId=null,flarePointerId=null,divePointerId=null,braceHeld=false,lastDescentMode='walk',audioUnlocked=false,pendingOpeningRadio=null,unlockCueTimer=0;
 const listen=(target,type,fn,opt={})=>target.addEventListener(type,fn,{...opt,signal:ctl.signal});
 const announce=(t,ms=4100)=>{note.textContent=t;note.hidden=false;clearTimeout(noteTimer);noteTimer=setTimeout(()=>{note.hidden=true;},ms);};
 function hideTransientTeach(immediate=false){
  clearTimeout(teachShowTimer);teachShowTimer=0;
  clearTimeout(teachFadeTimer);teachFadeTimer=0;
  if(!teachEl)return;
  if(immediate){
   teachEl.hidden=true;teachEl.style.opacity='';teachEl.style.visibility='';
   return;
  }
  if(!teachEl.hidden){
   teachEl.style.opacity='0';
   teachFadeTimer=setTimeout(()=>{
    teachFadeTimer=0;
    if(teachEl){teachEl.hidden=true;teachEl.style.visibility='';}
   },560);
  }
 }
 function showTransientTeach(text,durationMs=2600){
  if(!teachEl||!text)return;
  clearTimeout(teachShowTimer);clearTimeout(teachFadeTimer);
  teachEl.textContent=text;
  teachEl.hidden=false;
  teachEl.style.visibility='visible';
  teachEl.style.opacity='1';
  teachShowTimer=setTimeout(()=>{teachShowTimer=0;hideTransientTeach(false);},durationMs);
 }
 function setPanel(markup){panel.innerHTML=markup;panel.hidden=!markup;const open=!!markup;gesture.inert=open;foot.inert=open;head.inert=open;course.inert=open;root.dataset.overlay=st;}
 function mode(state){st=state;root.dataset.state=st;const l=state==='loading'||state==='error';head.hidden=l;el('[data-cmd=look]').hidden=true;course.hidden=state!=='walking';foot.hidden=state!=='walking';if(state!=='walking')journeyHUD?.updateSightlines?.();}
 function clearStride(){axis.x=axis.y=0;axis.run=false;stick.firstElementChild.style.transform='';if(strideOutput){foot.removeAttribute('data-stride');strideOutput.hidden=true;}}
 function releaseTuck(){tuckPointerId=null;scene?.triggerDescentAction?.('tuck',false);el('[data-cmd="descent-tuck"]')?.classList.remove('is-active');}
 function releaseFlare(){flarePointerId=null;scene?.triggerDescentAction?.('flare',false);el('[data-cmd="descent-flare"]')?.classList.remove('is-active');}
 function releaseDive(){divePointerId=null;scene?.triggerDescentAction?.('dive',false);el('[data-cmd="descent-dive"]')?.classList.remove('is-active');}
 function clearInputs(){keys.clear();releaseTuck();releaseFlare();releaseDive();scene?.triggerDescentAction?.('jump-hold',false);if(braceHeld){braceHeld=false;if(lastDescentMode==='walk')scene?.ascentCommand?.('ascent-brace',{active:false});}cameraTouch.reset();const captured=sid;sid=null;if(captured!==null&&stick.hasPointerCapture(captured))stick.releasePointerCapture(captured);clearStride();for(const id of pointers.keys()){if(gesture.hasPointerCapture(id))gesture.releasePointerCapture(id);}pointers.clear();}
 function exit(opts={}){
  if(opts.campKit){
   clearInputs();scene?.pause();audio.pause();descentAudio.silence();ascentAudio.silence();
   if(badSave||!scene?.save()){play();announce('换装前需保存旅程，请稍后再试',3200);return;}
   cancelAnimationFrame(raf);raf=0;last=0;mode('pause');onExit(opts);return;
  }else if(scene&&!badSave){
   scene.save();
  }
  controller.destroy();onExit(opts);
 }
 const loadTitle=initialStop==='ski'?'顶峰滑雪速降':initialStop==='glide'?'顶峰滑翔伞飞降':initialStop==='summit'?'珠峰顶峰':'珠峰南坡';
 function loading(t){mode('loading');clearTimeout(loadRetryTimer);setPanel('<div class="cwm-intro"><span>珠穆朗玛峰 · 8,848.86 m</span><h2>'+loadTitle+'</h2><div class="cwm-load-bar" aria-hidden="true"><i></i></div><p role="status" data-load></p><div class="cwm-small-tools"><button type="button" data-cmd="retry" class="cwm-quiet" hidden>重新载入</button>'+cmd(returnLabel||'返回路线','exit','cwm-quiet')+'</div></div>');el('[data-load]').textContent=t;loadRetryTimer=setTimeout(()=>{const r=el('[data-cmd=retry]');if(r&&st==='loading')r.hidden=false;},8000);}
 function pause(){if(!scene||st!=='walking')return;clearTimeout(noteTimer);note.hidden=true;clearInputs();scene.pause();audio.pause();descentAudio.silence();ascentAudio.silence();scene.save();cancelAnimationFrame(raf);raf=0;last=0;mode('pause');const s=scene.status();
  if(journeyHUD){journeyHUD.paused();el('[data-cmd=resume], [data-cmd=stage-leave]')?.focus({preventScroll:true});return;}
  setPanel('<section class="cwm-menu"><span>'+ (s.testVisit?'测试定位 · 不计入步行':'珠峰南坡 · '+(s.phase==='out'?'去往壁脚':s.phase==='done'?'已回到营地':'返回二号营地'))+'</span><h2>在这里停一会儿</h2><p>'+hhmm(s.time)+'　·　'+Math.round(s.altM).toLocaleString('en-US')+' m</p>'+cmd('继续步行 '+arrow,'resume','cwm-main')+
   musicTrackRow()+soundSwitch(!audio.diagnostics().muted,'data-cmd="sound"')+'<div class="cwm-small-tools">'+cmd(s.testVisit?'回到步行处':(returnLabel||'回到路线'),s.testVisit?'unvisit':'exit')+(qa?cmd('测试 · 下一观察点','visit'):'')+'<a href="./assets/cwm/about.html" target="_blank" rel="noopener">路段资料 ↗</a></div></section>');el('[data-cmd="resume"]').focus({preventScroll:true});}
 function play(){clearInputs();scene.resume();last=0;mode('walking');setPanel('');refresh();if(!raf&&!qaStepping)raf=requestAnimationFrame(frame);}
 let previousAudio=null,summitStart=null;
 function routeAudioEvent(type,time=runSound.time){const ev=runSound.events;if(ev.length>96){runSound.events=[];audio.update({run:runSound});}runSound.events.push({type,time,landingNumber:Math.floor(runSound.p*1.8),footSide:Math.floor(runSound.p*1.8)%2?'right':'left'});}
 function updateSound(s){runSound.p=s.distanceM;runSound.time=s.seconds;
  const dm=s.descentMode||'walk';
  const asc=s.ascent||null;
  const body=s.journey?.body||null;
  const flyOn=Boolean(s.flyoverActive||asc?.flyover?.active);
  descentAudio.update({active:st==='walking',mode:dm,ski:dm==='ski'?s.descent:null,glide:dm==='glide'?s.descent:null,stormLevel:s.weather?.stormAudio??0,altM:s.altM});
  ascentAudio.update({
   active:st==='walking',
   mode:dm,
   ascentState:{
    act:asc?.act?.id||'',
    phase:s.phase,
    camp:s.journey?.camp?'camp':'',
    inCamp:Boolean(s.journey?.camp||s.altM<5420),
    summitReached:Boolean(asc?.summitReached||s.phase==='summit'),
    crestReveal:Boolean(asc?.crest?.active),
    crestId:asc?.crest?.active?(asc?.crest?.id||''):'',
    stamina:(body?.stamina??100)/100,
    oxygen:(body?.oxygenL??100)/Math.max(1,body?.capacityL??100),
    onOxygen:Boolean(body?.onOxygen),
    oxygenHighFlow:Boolean(asc?.supplies?.oxygenHighFlow),
    gustActive:asc?.gust?.state==='active'||asc?.gust?.state==='warning',
    flyoverActive:flyOn,
    gazeActive:Boolean(s.gazeMode),
   },
   flyoverActive:flyOn,
   altM:s.altM,
   windMps:s.journey?.env?.wind??scene.snapshot.windMps,
   solarHour:s.solarHour??s.time,
   moving:Boolean((s.paceCurrent??0)>0.1||s.gait?.active),
   speedMps:s.paceCurrent??0,
   speedKmh:s.descent?.speedKmh??s.descent?.airspeedKmh??((s.paceCurrent??0)*3.6),
   airTime:s.descent?.airTime??0,
   grounded:s.descent?(s.descent.grounded??false):(s.grounded??true),
   gazeActive:Boolean(s.gazeMode),
  });
  const windDuck=ascentAudio.getWindDuckMultiplier?.()??1;
  if(dm==='ski'){
   runSound.stage=s.descent?.grounded?'snow':'ridge';
   const spd=s.descent?.speedMps??0,carve=Math.abs(s.descent?.edge??0);
   runSound.p=(previousAudio?.skiP??0)+(s.descent?.grounded&&spd>4?spd*0.022*(0.5+carve*1.4):0);
   const windMps=Math.min(45,(s.journey?.env.wind??14)+spd*1.25)*windDuck;
   previousAudio={step:0,stage:runSound.stage,phase:s.phase,footing:false,skiP:runSound.p};
   audio.update({run:runSound,environment:{wind:windMps,exposure:0.88,ridgeExposure:Math.min(1,0.35+spd/28)},active:st==='walking',summitBeat:null});
   return;
  }
  if(dm==='glide'){
   runSound.stage='ridge';
   const air=s.descent?.airspeedMps??12,therm=s.descent?.thermalName?8:0,cloud=s.descent?.inCloudDeck?5:0;
   const windMps=Math.min(45,10+air*1.35+therm+cloud)*windDuck;
   previousAudio={step:0,stage:'ridge',phase:s.phase,footing:false};
   audio.update({run:runSound,environment:{wind:windMps,exposure:0.96,ridgeExposure:0.88},active:st==='walking',summitBeat:null});
   return;
  }
  if(s.journey){runSound.stage=s.journey.kind==='rope'?'wall':s.journey.kind||'basin';}let beat=null;if(s.journey){
   const step=Math.floor(s.distanceM/(runSound.stage==='bridge'?.53:.60)),prev=previousAudio;
   if(st==='walking'&&prev?.stage===runSound.stage&&step===prev.step+1){
    if(runSound.stage==='bridge')routeAudioEvent('bridgeFootPlant');
    else if(runSound.stage==='wall'&&!s.journey.footing&&!prev.footing)routeAudioEvent('footholdContact');
   }
   if(s.phase==='summit'){summitStart??=s.seconds;const since=s.seconds-summitStart;beat=since<1.8?'arrival':since<5?'reveal':'settled';}
   else{if(prev?.phase==='summit'&&s.phase==='back')beat='return';summitStart=null;}
   previousAudio={step,stage:runSound.stage,phase:s.phase,footing:!!s.journey.footing};}
  const shelter=(s.campAcoustics??1)*windDuck;
  audio.update({run:runSound,environment:{
    wind:(s.journey?.env.wind??scene.snapshot.windMps)*shelter,
    exposure:(s.journey?.env.basin?.44:.65)*shelter,
  },active:st==='walking',summitBeat:beat});}
 function setStrideReadout(gait){if(!strideOutput)return;
  const label=gait?.active?'奔跑':strideReasons[gait?.reason]||'';
  if(!label){if(!strideOutput.hidden){strideOutput.hidden=true;foot.removeAttribute('data-stride');}return;}
  const tone=gait.active?'run':'walk';if(foot.dataset.stride!==tone)foot.dataset.stride=tone;
  if(strideOutput.textContent!==label)strideOutput.textContent=label;strideOutput.hidden=false;
 }
 function refresh(){if(!scene)return;const s=scene.status();const dm=s.descentMode||'walk';const attached=Boolean(s.journey?.attached);
  const modeChanged=dm!==lastDescentMode;
  root.dataset.descentMode=dm;lastDescentMode=dm;
  setStrideReadout(dm!=='walk'||attached?null:s.gait);
  if(strideHint){
   const hideStride=attached||dm!=='walk';
   if(strideHint.hidden!==hideStride)strideHint.hidden=hideStride;
   stick.setAttribute('aria-label',dm==='ski'?'刻滑转向摇杆：左右刻滑，上推抱团加速，下拉刹刃':dm==='glide'?'滑翔伞控伞摇杆：左右盘旋，上推俯冲，下拉拉刹':attached?'移动摇杆，沿固定绳慢行。松手站稳。':freeMoveLabel);
   if(modeChanged){
    if(dm==='ski'){showTransientTeach(isDesktopPointer?'AD 刻滑 · W 俯冲 · Space 起跳 · 空中 E 展翼':'摇杆刻滑 · 上推俯冲 · 空中点展翼',3600);}
    else if(dm==='glide'){showTransientTeach(isDesktopPointer?'AD 盘旋 · W 俯冲 · Space 拉刹':'摇杆盘旋 · 拉刹抬升',3400);}
    else{hideTransientTeach(true);}
   }
   if(dm==='walk'){
    if(attached&&!lastAttachedHint){showTransientTeach('沿绳前行',2600);}
    else if(!attached&&lastAttachedHint){hideTransientTeach(false);}
    else if(!attached&&isDesktopPointer&&full&&!s.openingTitle?.active&&!s.flyoverActive&&!window.__everestDesktopWhisperShown){
     window.__everestDesktopWhisperShown=true;
     showTransientTeach('WASD 漫步 · 拖动环视 · Q 引路风 · E 探索 · J 风物志',5200);
    }
    lastAttachedHint=attached;
   }else{
    lastAttachedHint=false;
   }
  }
  el('[data-cmd=look]').hidden=st!=='walking'||dm!=='walk'||!s.atWall||s.zoom>11||s.looking;
  if(!journeyHUD){el('[data-read="place"]').textContent=s.testVisit?'珠峰南坡 · 测试定位':s.phase==='done'?'珠峰南坡 · 已往返':'珠峰南坡';
  el('h1').textContent=s.stationM>scene.route.at(-1).stationM-65?'洛子壁脚':s.stationM<38?'西冰斗 · 二号营地':'西冰斗';
  el('[data-read="fix"]').textContent=hhmm(s.time)+'　'+Math.round(s.altM).toLocaleString('en-US')+' m';
  el('[data-read="goal"]').textContent=(s.phase==='out'?'洛子壁脚':s.phase==='back'?'二号营地':'已返回二号营地')+(s.phase==='done'?'':'　'+meters(s.leftM));}
  course.firstElementChild.style.transform='rotate('+(-((s.bearing-s.heading)*180/Math.PI))+'deg)';
  if(journeyHUD){journeyHUD.refresh(s);journeyHUD.updateSightlines?.(s);el('[data-cmd=look]').hidden=st!=='walking'||dm!=='walk'||!s.atWall||s.zoom>11||s.looking||!!s.journey.primary||s.journey.attached||!!s.fieldOffer||Boolean(s.flyoverActive);}
  if(qa)root.dataset.walk=JSON.stringify(s);
  updateSound(s);
 }
 function integratedInput(){let x=axis.x+(keys.has('d')?1:0)-(keys.has('a')?1:0),y=axis.y+(keys.has('w')?1:0)-(keys.has('s')?1:0);const n=Math.max(1,Math.hypot(x,y));return{x:x/n,y:y/n,run:full&&y/n>.38&&(axis.run||keys.has('shift'))};}
 function tick(dt){if(!scene||st!=='walking')return;const u=integratedInput(),lr=(keys.has('arrowright')?1:0)-(keys.has('arrowleft')?1:0),ud=(keys.has('arrowup')?1:0)-(keys.has('arrowdown')?1:0);
  if(lr||ud)scene.observe(lr*dt*215,ud*dt*195);scene.move(u,dt);}
 function frame(now){raf=0;if(disposed||st!=='walking')return;
  const frameMs=last?now-last:0,dt=Math.min(.1,Math.max(0,frameMs/1000));last=now;scene.frameCadence(frameMs);tick(dt);const cameraM=scene.draw(dt);
  const sl=scene.sightlineState?.();
  const cadPhase=Number.isFinite(sl?.ascent?.cadence?.beatPhase)?sl.ascent.cadence.beatPhase:sl?.ascent?.cadencePhase;
  if(Number.isFinite(cadPhase))journeyHUD?.tickBeat?.(cadPhase,sl?.ascent?.cadenceSweetSpot??sl?.ascent?.cadenceWindow??null);
  const flyNow=Boolean(sl?.flyoverActive);
  const hudCadence=(lastDescentMode==='walk'&&!flyNow)?220:90;
  if(now-lastHud>hudCadence){refresh();if(!flyNow)scene.autosave();lastHud=now;}else{if(Number.isFinite(cameraM))journeyHUD?.updateMapZoom?.(cameraM);journeyHUD?.updateSightlines?.(sl,now);}
  if(!qaStepping)raf=requestAnimationFrame(frame);
 }
 function touch(){
  const shared=getSharedAudioContext();
  if(shared&&shared.state==='suspended')shared.resume().catch(()=>{});
  ascentAudio.unlock();
  descentAudio.unlock();
  audio.unlock().catch(()=>{});
  if(!audioUnlocked){
   audioUnlocked=true;
   clearTimeout(unlockCueTimer);
   unlockCueTimer=setTimeout(()=>{
    unlockCueTimer=0;
    if(disposed||audio.diagnostics().muted)return;
    if(pendingOpeningRadio){
     const queued=pendingOpeningRadio;
     pendingOpeningRadio=null;
     ascentAudio.playCue('radio',queued);
    }else if(st==='walking'){
     ascentAudio.playCue('welcome');
    }
   },180);
  }
 }
 function teach(){}
 function zoomBy(mult){scene.zoom(mult);if(journeyHUD?.isGazeMode?.()){scene.draw(0);const sl=scene.sightlineState?.();journeyHUD.syncGazeControls?.(sl);journeyHUD.updateSightlines?.(sl);}}
 listen(root,'pointerdown',e=>{
  if(st!=='walking')return;
  const tuckBtn=e.target.closest('[data-cmd="descent-tuck"]');
  if(tuckBtn){e.preventDefault();touch();tuckPointerId=e.pointerId;try{tuckBtn.setPointerCapture(e.pointerId);}catch{}tuckBtn.classList.add('is-active');scene?.triggerDescentAction?.('tuck',true);return;}
  const flareBtn=e.target.closest('[data-cmd="descent-flare"]');
  if(flareBtn){e.preventDefault();touch();flarePointerId=e.pointerId;try{flareBtn.setPointerCapture(e.pointerId);}catch{}flareBtn.classList.add('is-active');scene?.triggerDescentAction?.('flare',true);return;}
  const diveBtn=e.target.closest('[data-cmd="descent-dive"]');
  if(diveBtn){e.preventDefault();touch();divePointerId=e.pointerId;try{diveBtn.setPointerCapture(e.pointerId);}catch{}diveBtn.classList.add('is-active');scene?.triggerDescentAction?.('dive',true);}
 });
 const releaseDescentPointer=e=>{
  const touchFallback=e?.pointerType==='touch';
  if(tuckPointerId!==null&&(e.pointerId===tuckPointerId||touchFallback))releaseTuck();
  if(flarePointerId!==null&&(e.pointerId===flarePointerId||touchFallback))releaseFlare();
  if(divePointerId!==null&&(e.pointerId===divePointerId||touchFallback))releaseDive();
 };
 const releaseDescentTouchEnd=e=>{
  if(!e?.touches||e.touches.length===0){
   if(tuckPointerId!==null)releaseTuck();
   if(flarePointerId!==null)releaseFlare();
   if(divePointerId!==null)releaseDive();
  }
 };
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])listen(root,evt,releaseDescentPointer);
 for(const evt of ['pointerup','pointercancel'])listen(window,evt,releaseDescentPointer);
 for(const evt of ['touchend','touchcancel'])listen(window,evt,releaseDescentTouchEnd,{passive:true});
 listen(root,'click',e=>{const b=e.target.closest('[data-cmd]');if(!b)return;
  if(b.dataset.cmd?.startsWith('ascent-')||['action','field-observe','start-ski','start-glide','start-freeride','descent-tuck','descent-jump','descent-restart','descent-dive','dismount','jump-stop','toggle-fpv','toggle-gaze','toggle-gaze-climber','toggle-gaze-clean','exit-gaze','toggle-env-drawer','cycle-mood','cycle-weather','cycle-quality','toggle-pins','toggle-panorama','capture-poster','next-track'].includes(b.dataset.cmd))touch();
  if(journeyHUD?.command(b.dataset.cmd,b)){if(b.dataset.cmd==='ascent-brace')braceHeld=Boolean(scene?.status?.()?.ascent?.supplies?.bracing);return;}
  switch(b.dataset.cmd){case 'look':if(st==='walking'){clearInputs();scene.lookAtWall();refresh();}break;case 'visit':{const t=scene.visitTestStop();play();if(!journeyHUD)announce('测试定位 · '+t,2500);else{clearTimeout(noteTimer);note.hidden=true;}break;}case 'unvisit':scene.returnFromTest();play();announce('回到刚才的步行处',2300);break;case 'start-ski':if(scene?.startDescent('ski')){play();refresh();}break;case 'start-glide':if(scene?.startDescent('glide')){play();refresh();}break;case 'start-freeride':{const lid=b.dataset.line;if(lid&&scene?.startFreerideLine?.(lid)){play();refresh();}break;}case 'descent-restart':if(scene?.restartDescent?.()){play();refresh();announce('已瞬时重开速降',1800);}break;case 'descent-jump':scene?.triggerDescentAction('jump',true);break;case 'toggle-fpv':{const on=scene?.toggleFpv?.();announce(on?'GoPro 第一人称视角':'动态追尾视角',2000);if(st==='walking')scene?.draw?.(0);refresh();break;}case 'toggle-gaze':{scene?.toggleGazeMode?.();if(st==='walking')scene?.draw?.(0);refresh();break;}case 'toggle-gaze-climber':{scene?.toggleGazeClimber?.();if(st==='walking')scene?.draw?.(0);refresh();break;}case 'exit-gaze':{scene?.toggleGazeMode?.(false);if(st==='walking')scene?.draw?.(0);refresh();break;}case 'toggle-panorama':{const on=scene?.togglePanorama?.();announce(on?'喜马拉雅高空全景（滚轮可继续拉远至星际视角）':'已返回近景体验视角',2400);if(st==='walking')scene?.draw?.(0);refresh();break;}case 'cycle-mood':{const m=scene?.cycleLightingMood?.();if(m)announce('光影氛围 · '+m.label,2200);if(st==='walking')scene?.draw?.(0);refresh();break;}case 'cycle-weather':{const w=scene?.cycleWeatherPreset?.();if(w)announce('实时天气 · '+w.label,2400);if(st==='walking')scene?.draw?.(0);refresh();break;}case 'cycle-quality':{const q=scene?.cycleQualityMode?.();if(q)announce('画质模式 · '+q.label,2200);if(st==='walking')scene?.draw?.(0);refresh();break;}case 'ascent-auto-cruise':{const cur=Boolean(scene?.status?.()?.autoCruise??scene?.sightlineState?.()?.autoCruise);const next=b.dataset.on!=null?(b.dataset.on==='1'||b.dataset.on==='true'):!cur;const res=typeof scene?.setAutoCruise==='function'?scene.setAutoCruise(next):scene?.ascentCommand?.('ascent-auto-cruise',{active:next});const on=typeof res==='boolean'?res:Boolean(res?.active??next);announce(on?'漫步巡航 · 轻触屏幕停止':'已停止漫步巡航',2000);refresh();break;}case 'capture-poster':case 'ascent-capture-poster':{scene?.capturePosterPhoto?.();break;}case 'dismount':if(scene?.startDescent('walk')){play();refresh();}break;case 'jump-stop':{const id=b.dataset.stop;if(id&&scene?.jumpToExpeditionPoint(id)){if(id==='base')autoSummitPosterUrl='';play();refresh();}break;}case 'exit':exit();break;case 'pause':pause();break;case 'resume':touch();play();break;case 'bearing':if(st==='walking'){scene.faceTrail();refresh();}break;case 'next-track':{const tr=ascentAudio.nextTrack(lastDescentMode==='walk'?'ascent':'descent');syncBgmLabel(tr);if(tr?.title)announce('♪ 随机配乐 · '+tr.title,2400);break;}case 'sound':audio.toggleMuted();descentAudio.setMuted(audio.diagnostics().muted);ascentAudio.setMuted(audio.diagnostics().muted);syncSoundSwitches(root,!audio.diagnostics().muted);break;case 'retry':controller.destroy();onExit({retry:true});break;}});
 const stickMove=e=>{const r=stick.getBoundingClientRect(),k=r.width*.37,dx=(e.clientX-r.x-r.width*.5)/k,dy=(r.y+r.height*.5-e.clientY)/k,raw=Math.hypot(dx,dy),n=Math.max(1,raw);axis.x=dx/n;axis.y=dy/n;
  // Two thresholds: a thumb resting near the edge does not chatter between gaits.
  axis.run=full&&lastDescentMode==='walk'&&axis.y>.38&&raw*.37>=(axis.run?.46:.56);
  const reach=axis.run?.82:.57;stick.firstElementChild.style.transform='translate('+axis.x*k*reach+'px,'+(-axis.y*k*reach)+'px)';};
 listen(stick,'pointerdown',e=>{if(st!=='walking'||sid!==null)return;e.preventDefault();touch();teach();sid=e.pointerId;scene.releaseLook();stick.setPointerCapture(sid);stickMove(e);});
 listen(stick,'pointermove',e=>{if(sid===e.pointerId)stickMove(e);});
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])listen(stick,evt,e=>{if(sid!==e.pointerId)return;sid=null;clearStride();});
 let stickAssistTap=null,lastStickAssistTap={time:0,x:0,y:0};
 listen(gesture,'pointerdown',e=>{
  if(e.pointerType!=='touch'||st!=='walking'||lastDescentMode!=='walk'||!panel.hidden||journeyHUD?.isAscentModalOpen?.())return;
  if(sid!==null&&e.pointerId!==sid&&axis.y>0.78){
   stickAssistTap={id:e.pointerId,sx:e.clientX,sy:e.clientY,t:performance.now()};
  }
 },{passive:true});
 listen(gesture,'pointerup',e=>{
  if(!stickAssistTap||e.pointerId!==stickAssistTap.id)return;
  const tap=stickAssistTap;stickAssistTap=null;
  if(st!=='walking'||lastDescentMode!=='walk'||!panel.hidden||journeyHUD?.isAscentModalOpen?.())return;
  const nowMs=performance.now();
  if(sid!==null&&axis.y>0.78&&nowMs-tap.t<=280&&Math.hypot(e.clientX-tap.sx,e.clientY-tap.sy)<=14){
   if(nowMs-lastStickAssistTap.time<=340&&Math.hypot(e.clientX-lastStickAssistTap.x,e.clientY-lastStickAssistTap.y)<=42){
    lastStickAssistTap.time=0;
    const cur=Boolean(scene?.getAutoCruise?.()??scene?.status?.()?.autoCruise);
    const on=Boolean(scene?.setAutoCruise?.(!cur));
    announce(on?'漫步巡航 · 轻触屏幕停止':'已停止漫步巡航',2000);
    refresh();
   }else{
    lastStickAssistTap={time:nowMs,x:e.clientX,y:e.clientY};
   }
  }
 },{passive:true});
 listen(gesture,'pointercancel',e=>{if(stickAssistTap&&e.pointerId===stickAssistTap.id)stickAssistTap=null;},{passive:true});
 const gap=()=>{const p=[...pointers.values()];return p.length===2?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0;};
 const handleCanvasTap=(x,y)=>{if(journeyHUD?.isGazeClean?.()){journeyHUD.setGazeClean(false);return;}scene.touchScene(x,y);};
 const cameraTouch=bindFieldCameraTouch({root,view:gesture,stick,listen,enabled:()=>st==='walking'&&panel.hidden&&!journeyHUD?.isAscentModalOpen?.(),beginLook(){touch();scene.releaseLook();},look:(dx,dy)=>scene.observe(dx,dy),zoom:zoomBy,tap:handleCanvasTap,stopStick(){sid=null;clearStride();}});
 listen(gesture,'pointerdown',e=>{if(e.pointerType==='touch'||st!=='walking'||pointers.size>=2||journeyHUD?.isAscentModalOpen?.())return;e.preventDefault();touch();gesture.setPointerCapture(e.pointerId);scene.releaseLook();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,tappable:pointers.size===0});if(pointers.size>1)for(const p of pointers.values())p.tappable=false;});
 listen(gesture,'pointermove',e=>{const prev=pointers.get(e.pointerId);if(!prev)return;const old=gap(),dx=e.clientX-prev.x,dy=e.clientY-prev.y;prev.x=e.clientX;prev.y=e.clientY;if(Math.hypot(prev.x-prev.sx,prev.y-prev.sy)>7)prev.tappable=false;
  if(pointers.size===2){const next=gap();if(next>7&&old>7)zoomBy(Math.pow(old/next,1.8));}
  else scene.observe(dx,-dy);});
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])listen(gesture,evt,e=>{const p=pointers.get(e.pointerId);if(evt==='pointerup'&&p?.tappable&&st==='walking'&&panel.hidden&&!journeyHUD?.isAscentModalOpen?.()&&Math.hypot(p.sx-e.clientX,p.sy-e.clientY)<=7)handleCanvasTap(e.clientX,e.clientY);pointers.delete(e.pointerId);});
 listen(root,'wheel',e=>{if(st!=='walking'||!panel.hidden||journeyHUD?.isAscentModalOpen?.())return;e.preventDefault();zoomBy(Math.exp(clamp(e.deltaY,-200,200)*.0045));},{passive:false});
 listen(window,'keydown',e=>{if(disposed||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase();
  if(k==='escape'||e.code==='Escape'){
   if(embeddedShell&&document.querySelector('.ml-modal-backdrop, .v3-atelier-backdrop, .v3-wc-backdrop, .ml-lightbox'))return;
   if(journeyHUD?.isAscentModalOpen?.()){e.preventDefault();e.stopImmediatePropagation();journeyHUD.closeAscentModal();return;}
   if(e.defaultPrevented)return;
   if(st==='walking'&&journeyHUD?.isGazeMode?.()){e.stopImmediatePropagation();if(journeyHUD.isGazeClean?.()){journeyHUD.setGazeClean(false);return;}scene?.toggleGazeMode?.(false);scene?.draw?.(0);refresh();journeyHUD?.updateSightlines?.(scene?.sightlineState?.());return;}
   if(st==='walking'&&scene?.status?.()?.panoramaMode){e.preventDefault();e.stopImmediatePropagation();scene?.togglePanorama?.(false);scene?.draw?.(0);refresh();announce('已返回近景体验视角',2000);return;}
   if(st==='walking'&&scene?.cancelCrestCinema?.()){e.preventDefault();e.stopImmediatePropagation();scene?.draw?.(0);refresh();return;}
   if(st==='walking'&&journeyHUD?.closeOpenDrawer?.()){e.stopImmediatePropagation();return;}
   if(st==='walking'&&journeyHUD?.cancelField?.()){e.stopImmediatePropagation();clearInputs();refresh();return;}
   if(st==='pause'&&!panel.hidden&&journeyHUD?.backFromPanel?.()){e.stopImmediatePropagation();return;}
   if(embeddedShell){if(st==='pause'&&!panel.hidden){e.stopImmediatePropagation();play();}return;}
   if(st==='walking')pause();else if(st==='pause')play();return;
  }
  if(st!=='walking'||journeyHUD?.isAscentModalOpen?.())return;
  if(k==='o'&&!e.repeat&&full){
   e.preventDefault();touch();clearInputs();scene?.toggleGazeMode?.();scene?.draw?.(0);refresh();journeyHUD?.updateSightlines?.(scene?.sightlineState?.());return;
  }
  if(k==='r'&&!e.repeat&&(lastDescentMode==='ski'||lastDescentMode==='glide')){
   e.preventDefault();touch();clearInputs();if(scene?.restartDescent?.()){journeyHUD?.clearSummary?.();scene?.draw?.(0);refresh();announce('已瞬时重开速降',1800);}return;
  }
  if(k==='v'&&!e.repeat&&full){
   e.preventDefault();touch();const on=scene?.toggleFpv?.();announce(on?(lastDescentMode==='walk'?'第一人称步行视角':'GoPro 第一人称视角'):(lastDescentMode==='walk'?'第三人称跟拍视角':'动态追尾视角'),2000);scene?.draw?.(0);refresh();return;
  }
  if(k==='p'&&!e.repeat&&full){
   e.preventDefault();touch();const on=scene?.togglePanorama?.();announce(on?'喜马拉雅高空全景':'已返回近景体验视角',2200);scene?.draw?.(0);refresh();return;
  }
  if(k==='l'&&!e.repeat&&full){
   e.preventDefault();touch();const m=scene?.cycleLightingMood?.();if(m)announce('光影氛围 · '+m.label,2200);scene?.draw?.(0);refresh();return;
  }
  if(k==='g'&&!e.repeat&&full){
   e.preventDefault();touch();const w=scene?.cycleWeatherPreset?.();if(w)announce('实时天气 · '+w.label,2400);scene?.draw?.(0);refresh();return;
  }
  if(k==='h'&&!e.repeat&&full&&journeyHUD?.togglePins){
   e.preventDefault();const on=journeyHUD.togglePins();announce(on?'已开启 3D 远景地标指引':'已隐藏 3D 地标指引',1800);return;
  }
  if(k==='n'&&!e.repeat&&full){
   e.preventDefault();touch();const tr=ascentAudio.nextTrack(lastDescentMode==='walk'?'ascent':'descent');syncBgmLabel(tr);if(tr?.title)announce('♪ 随机配乐 · '+tr.title,2400);return;
  }
  if(full&&lastDescentMode==='walk'&&!journeyHUD?.isGazeMode?.()){
   if(k==='q'&&!e.repeat){e.preventDefault();touch();scene?.ascentCommand?.('ascent-scan');refresh();return;}
   if(k==='e'&&!e.repeat){
    e.preventDefault();touch();
    const asc=scene?.sightlineState?.()?.ascent;
    if(asc?.nearbyWonder&&!(asc?.activeWonderStory?.explicitInspect&&asc?.activeWonderStory?.id===asc.nearbyWonder.id)){e.stopImmediatePropagation();scene?.ascentCommand?.('ascent-inspect-relic',{relicId:asc.nearbyWonder.id});}
    else if(asc?.nearbyCairn&&!asc.nearbyCairn.liked){e.stopImmediatePropagation();scene?.ascentCommand?.('ascent-cairn-like',{cairnId:asc.nearbyCairn.id});}
    else if(asc?.steepBlueIce||(asc?.slopeDeg||0)>=18){scene?.ascentCommand?.('ascent-piton');}
    refresh();return;
   }
   if(k==='t'&&!e.repeat){e.preventDefault();touch();scene?.ascentCommand?.('ascent-thermos');refresh();return;}
   if(k==='f'&&!e.repeat){e.preventDefault();touch();scene?.ascentCommand?.('ascent-o2');refresh();return;}
   if(k==='c'&&!e.repeat){e.preventDefault();touch();braceHeld=true;scene?.ascentCommand?.('ascent-brace',{active:true});refresh();return;}
   if(k==='enter'&&!e.repeat){
    const sl=scene?.sightlineState?.();
    if(sl?.flyoverActive){e.preventDefault();touch();scene?.ascentCommand?.('ascent-skip-flyover');refresh();return;}
    if(sl?.ascent?.readyForFlyover){e.preventDefault();touch();scene?.ascentCommand?.('ascent-next-act');refresh();return;}
   }
  }
  if((k==='e'||k==='f')&&!e.repeat&&lastDescentMode==='ski'&&!journeyHUD?.isGazeMode?.()){
   const ds=scene?.status?.()?.descent;
   if(ds&&!ds.grounded&&(ds.airTime||0)>0.16){
    e.preventDefault();touch();if(scene?.startDescent?.('glide')){play();refresh();}return;
   }
  }
  if(k===' '||e.code==='Space'){
   if(lastDescentMode==='ski'){e.preventDefault();e.stopImmediatePropagation();touch();if(!e.repeat)scene?.triggerDescentAction?.('jump-hold',true);return;}
   if(lastDescentMode==='glide'){e.preventDefault();e.stopImmediatePropagation();touch();scene?.triggerDescentAction?.('flare',true);return;}
   if(full&&lastDescentMode==='walk'&&!journeyHUD?.isGazeMode?.()){e.preventDefault();e.stopImmediatePropagation();touch();if(!e.repeat){scene?.ascentCommand?.('ascent-cadence');refresh();}return;}
  }
  if(k==='w'&&lastDescentMode==='glide'){scene?.triggerDescentAction?.('dive',true);}
  if(k==='s'&&lastDescentMode==='glide'){scene?.triggerDescentAction?.('flare',true);}
  if((full&&k==='shift')||['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown','+','=','-','_'].includes(k)){
   if(e.repeat&&!keys.has(k)&&!['+','=','-','_'].includes(k))return;e.preventDefault();touch();teach();if(k==='+'||k==='=')zoomBy(.69);else if(k==='-'||k==='_')zoomBy(1.45);else keys.add(k);}
 },{capture:true});
 listen(window,'keyup',e=>{const k=e.key.toLowerCase();keys.delete(k);if(k==='w'&&lastDescentMode==='glide'){scene?.triggerDescentAction?.('dive',false);}if(k==='s'&&lastDescentMode==='glide'){scene?.triggerDescentAction?.('flare',false);}if(k==='c'&&lastDescentMode==='walk'&&braceHeld){braceHeld=false;scene?.ascentCommand?.('ascent-brace',{active:false});refresh();}if(k===' '||e.code==='Space'){scene?.triggerDescentAction?.('flare',false);if(lastDescentMode==='ski')scene?.triggerDescentAction?.('jump-hold',false);}});
 listen(document,'visibilitychange',()=>{if(document.hidden){if(embeddedShell)controller.pause();else pause();}});listen(window,'pagehide',()=>{clearInputs();scene?.save();});
 listen(window,'blur',()=>{clearInputs();if(st==='walking'&&!embeddedShell)pause();});
 const ro=new ResizeObserver(()=>{if(scene&&st!=='walking')scene.draw(0);});ro.observe(host);
 let qaStepping=false;const controller={
  save(){clearInputs();if(!badSave)scene?.save();},
  pause(){
   if(!scene||st!=='walking')return;
   clearTimeout(noteTimer);note.hidden=true;clearInputs();
   scene.pause();audio.pause();descentAudio.silence();ascentAudio.silence();if(!badSave)scene.save();
   cancelAnimationFrame(raf);raf=0;last=0;mode('pause');
   if(!embeddedShell){
    if(journeyHUD)journeyHUD.paused();
    else pause();
   }
  },
  resume(){
   if(!scene||disposed)return;
   if(st!=='walking')play();
  },
  setLoadout(loadout){
   if(!scene||disposed||typeof scene.setLoadout!=='function')return false;
   const ok=scene.setLoadout(loadout);
   if(ok)refresh();
   return Boolean(ok);
  },
  setMuted(nextMuted){
   if(Boolean(audio.diagnostics().muted)!==Boolean(nextMuted)){
    audio.toggleMuted();
    descentAudio.setMuted(audio.diagnostics().muted);
    ascentAudio.setMuted(audio.diagnostics().muted);
    syncSoundSwitches(root,!audio.diagnostics().muted);
   }
  },
  jumpToExpeditionPoint(id){
   if(!scene||disposed)return null;
   if(id==='base')autoSummitPosterUrl='';
   journeyHUD?.clearSummary?.();
   const name=scene.jumpToExpeditionPoint?.(id);
   if(name){play();refresh();}
   return name;
  },
  ascentCommand(cmdName,payload){
   if(!scene||disposed)return null;
   touch();
   if(cmdName==='ascent-expedition-replay')autoSummitPosterUrl='';
   const res=scene.ascentCommand?.(cmdName,payload);
   if(cmdName==='ascent-brace')braceHeld=typeof payload?.active==='boolean'?payload.active:Boolean(res?.bracing??scene?.status?.()?.ascent?.supplies?.bracing);
   refresh();
   return res;
  },
  startDescent(m){
   if(!scene||disposed)return false;
   journeyHUD?.clearSummary?.();
   const ok=scene.startDescent?.(m);
   if(ok){play();refresh();}
   return ok;
  },
  startFreerideLine(lineId){
   if(!scene||disposed)return false;
   journeyHUD?.clearSummary?.();
   const ok=scene.startFreerideLine?.(lineId);
   if(ok){play();refresh();}
   return ok;
  },
  restartDescent(){
   if(!scene||disposed)return false;
   journeyHUD?.clearSummary?.();
   const ok=scene.restartDescent?.();
   if(ok){play();refresh();}
   return ok;
  },
  toggleGazeMode(force){
   if(!scene||disposed)return false;
   const on=scene.toggleGazeMode?.(force);
   scene.draw?.(0);refresh();
   return Boolean(on);
  },
  toggleGazeClimber(force){
   if(!scene||disposed)return false;
   const on=scene.toggleGazeClimber?.(force);
   scene.draw?.(0);refresh();
   return Boolean(on);
  },
  setGazeFov(fov){
   const out=scene?.setGazeFov?.(fov);
   if(scene&&st==='walking')scene.draw?.(0);
   journeyHUD?.syncGazeControls?.(scene?.sightlineState?.());
   return out;
  },
  setSolarHour(hour){
   const out=scene?.setSolarHour?.(hour);
   if(scene&&st==='walking')scene.draw?.(0);
   journeyHUD?.syncGazeControls?.(scene?.sightlineState?.());
   return out;
  },
  triggerDescentAction(act,pressed=true){return scene?.triggerDescentAction?.(act,pressed)??false;},
  runHudCommand(name,dataset=null){
   if(!scene||disposed||!journeyHUD?.command)return false;
   touch();
   const fakeBtn=dataset?{dataset}:null;
   return Boolean(journeyHUD.command(name,fakeBtn));
  },
  toggleFpv(force){
   if(!scene||disposed)return null;
   const cur=Boolean(scene.status?.()?.fpv);
   const next=(typeof force==='boolean')?(force===cur?cur:Boolean(scene.toggleFpv?.())):Boolean(scene.toggleFpv?.());
   scene.draw?.(0);refresh();
   return next?'first':'third';
  },
  setSelfieFraming(on){
   if(!scene||disposed)return false;
   const ok=Boolean(scene.setSelfieFraming?.(Boolean(on)));
   if(ok){scene.draw?.(0);refresh();}
   return ok;
  },
  setLightingMood(id){
   if(!scene||disposed)return null;
   const m=scene.setLightingMood?.(id);
   scene.draw?.(0);refresh();
   return m||null;
  },
  jumpToAct(actId){
   if(!scene||disposed||!actId)return false;
   journeyHUD?.clearSummary?.();
   if(actId==='summit'||actId==='ski'||actId==='glide'||actId==='base'){
    const ok=scene.jumpToExpeditionPoint?.(actId);
    if(ok){play();refresh();return true;}
   }
   const res=scene.ascentCommand?.('ascent-jump-act',{actId});
   if(res){play();refresh();return true;}
   return false;
  },
  closeInnerModal(){
   if(disposed)return false;
   if(journeyHUD?.isAscentModalOpen?.()){journeyHUD.closeAscentModal?.();return true;}
   if(journeyHUD?.isGazeMode?.()){journeyHUD.command?.('exit-gaze');return true;}
   if(scene?.status?.()?.panoramaMode){scene.togglePanorama?.(false);scene.draw?.(0);refresh();return true;}
   if(scene?.cancelCrestCinema?.()){scene.draw?.(0);refresh();return true;}
   if(journeyHUD?.closeOpenDrawer?.()){return true;}
   if(st==='pause'){play();return true;}
   return false;
  },
  captureLiveFrame(){
   if(!scene||disposed)return null;
   try{scene.draw?.(0);}catch{}
   const dataUrl=scene.capturePosterPhoto?.();
   if(dataUrl)return {dataUrl};
   return field.querySelector('canvas')||null;
  },
  getCameraPose(){
   const s=scene?.status?.();
   if(!s)return null;
   return {
    routeId:'everest-south-col',
    act:s.ascent?.act?.id||null,
    stationM:Math.round(s.ascent?.stationM??s.distanceM??0),
    altM:Math.round(s.altM??5256),
    descentMode:s.descentMode||'walk',
   };
  },
  capturePosterPhoto(){return scene?.capturePosterPhoto?.()||autoSummitPosterUrl||null;},
  setAutoCruise(on){const res=scene?.setAutoCruise?.(on);refresh();return res;},
  playSetPiece(id,opts){touch();return ascentAudio.playSetPiece(id,opts);},
  nextTrack(m){touch();const tr=ascentAudio.nextTrack(m);syncBgmLabel(tr);return tr;},
  getCurrentTrack(){return ascentAudio.getCurrentTrack?.()||null;},
  status(){return scene?.status?.()||null;},
  destroy(){if(disposed)return;disposed=true;clearInputs();cancelAnimationFrame(raf);clearTimeout(noteTimer);clearTimeout(teachShowTimer);clearTimeout(teachFadeTimer);clearTimeout(autoFlagPhotoTimer);clearTimeout(loadRetryTimer);clearTimeout(unlockCueTimer);ro.disconnect();scene?.dispose();journeyHUD?.dispose?.();descentAudio.dispose();ascentAudio.dispose();audio.dispose();if(sharedAudioCtx&&sharedAudioCtx.state!=='closed'){try{sharedAudioCtx.close().catch(()=>{});}catch{}}sharedAudioCtx=null;ctl.abort();if(qa)delete root.cwmAudit;root.remove();}
 };
 if(full&&routeHud){const link=document.createElement('link');if(!document.querySelector('[data-traverse-css]')){link.rel='stylesheet';link.href=new URL('./traverse-hud.css?build=everest-ascent-116',import.meta.url).href;link.dataset.traverseCss='';document.head.append(link);}
 journeyHUD=routeHud({root,cmd,arrow,qa,returnLabel,changePanel:setPanel,sceneRef:()=>scene,play,pause,exit,now:()=>st,record:onRecord,announce,clock:hhmm,onAudioUnlock:touch,capturePosterPhoto:()=>{const stNow=scene?.status?.();const atSummitWalk=Boolean(stNow&&(stNow.phase==='summit'||stNow.ascent?.summitReached)&&stNow.descentMode==='walk');if(!atSummitWalk&&autoSummitPosterUrl)return autoSummitPosterUrl;return scene?.capturePosterPhoto?.()||autoSummitPosterUrl;},setAutoCruise:(on)=>scene?.setAutoCruise?.(on),switchMarkup:()=>musicTrackRow()+soundSwitch(!audio.diagnostics().muted,'data-cmd="sound"')});}
 loading('正在连接珠峰实景引擎…');onStatus?.('正在连接珠峰实景引擎…');
 const loadSceneMod=async()=>{let err;for(let i=0;i<3;i++){try{return await import('./cwm-scene.mjs?build=everest-ascent-116');}catch(e){err=e;if(i<2)await new Promise(r=>setTimeout(r,350*(i+1)));}}throw err;};
 loadSceneMod().then(({loadCwmScene})=>loadCwmScene(field,{snapshot,storage,signal:ctl.signal,qa,full,stages,initialStop,onStatus:t=>{const v=el('[data-load]');if(v)v.textContent=t;const bar=el('.cwm-load-bar i');if(bar){const mbMatch=t.match(/已载入\s+([\d.]+)\s*MB/);const mb=mbMatch?parseFloat(mbMatch[1]):0;let pct=18;if(t.startsWith('3/3'))pct=92;else if(t.startsWith('2/3'))pct=Math.min(88,Math.round(38+mb*3.2));else if(t.startsWith('1/3'))pct=Math.min(36,Math.round(22+mb*5));bar.style.width=pct+'%';}onStatus?.(t);},
  onSaveProblem(t){badSave=true;announce(t,8000);},
  onArrival(raw,time){
   const isObj=Boolean(raw&&typeof raw==='object');
   const k=isObj?raw.type:raw;
   const payload=isObj?raw:null;
   if(!k)return;
   if(typeof k==='string'&&k.startsWith('ascent-')){
    switch(k){
     case 'ascent-scan':ascentAudio.playCue('scan',payload);if(payload?.summary)announce('引路风 · '+String(payload.summary).replace(/^扫描完成\s*·\s*/,''),2600);return;
     case 'ascent-cadence-pulse':if(payload?.quality==='perfect'||payload?.quality==='good')ascentAudio.playCue('cadence',{tier:payload.flowTier||1});return;
     case 'ascent-flow-tier':ascentAudio.playCue('cadence',{tier:payload?.flowTier||2});journeyHUD?.pushCallout?.('呼吸心流 ×'+(payload?.flowTier||2)+' · 步频提速','gold');return;
     case 'ascent-piton':ascentAudio.playCue('piton',payload);announce('已打入安全冰锥 · 体力回升，锚点护持生效',2700);return;
     case 'ascent-piton-empty':announce('随身冰锥已用完（营地或下幕自动补给）',2400);return;
     case 'ascent-thermos':
      ascentAudio.playCue('thermos',payload);
      announce(payload?.auto?'气温骤降 · 已饮热姜茶回暖':'热姜茶回暖 · 体力 +45%，严寒大幅驱散',payload?.auto?2200:2800);
      return;
     case 'ascent-thermos-empty':announce('保温壶已空',2200);return;
     case 'ascent-o2-valve':
      ascentAudio.playCue('o2-valve',{highFlow:payload?.highFlow});
      if(payload?.auto){
       const altM=Number.isFinite(payload?.altM)?payload.altM:7900;
       const altLabel=altM>=7800&&altM<=8050?'7,900':Math.round(altM).toLocaleString('en-US');
       announce(`海拔 ${altLabel} m · 已自动开启高原供氧`,2400);
      }else{
       announce(payload?.highFlow?'氧气阀 4L 高流爆发 · 体力极速恢复':'氧气阀 2L 节能巡航',2600);
      }
      return;
     case 'ascent-o2-empty':announce('氧气瓶余气已耗尽 · 请注意体力',3200);return;
     case 'ascent-cairn-like':ascentAudio.playCue('cairn-like',payload);announce('已向山友玛尼堆致意 · 体力与士气回升',2600);return;
     case 'ascent-cairn-placed':
      ascentAudio.playCue('cairn-like',payload);
      if(payload?.isSummit&&payload?.auto){
       announce('经幡已立于 8,848.86 m 世界之巅',2800);
       clearTimeout(autoFlagPhotoTimer);
       autoFlagPhotoTimer=setTimeout(()=>{
        autoFlagPhotoTimer=0;
        if(disposed||st!=='walking')return;
        const snap=scene?.capturePosterPhoto?.();
        if(snap)autoSummitPosterUrl=snap;
        journeyHUD?.setSummitPosterPhoto?.(snap);
       },180);
       refresh();
      }else{
       announce(payload?.isSummit?'你的个人经幡已插在 8,848.86m 珠峰顶峰！':'已在此留下一座同行玛尼堆',3200);
      }
      return;
     case 'ascent-auto-cruise-toggle':
      announce(payload?.active?'漫步巡航 · 轻触屏幕停止':'已停止漫步巡航',2000);
      refresh();return;
     case 'ascent-radio':
      if(!audioUnlocked){pendingOpeningRadio=payload||{};}
      else{ascentAudio.playCue('radio',payload);}
      journeyHUD?.showAscentRadio?.(payload);return;
     case 'ascent-radio-reply':ascentAudio.playCue('radio',payload);if(payload?.replyText)announce(payload.replyText,3200);return;
     case 'ascent-gust-warning':ascentAudio.playCue('gust-warn',payload);return;
     case 'ascent-avalanche':ascentAudio.playCue('avalanche',payload);announce('远处冰川雪崩回响 · 请稳住步伐',3400);return;
     case 'ascent-wonder':
     case 'ascent-wonder-discovered':
     case 'ascent-wonder-inspect':{
      const w=payload?.wonder||payload;
      const isExplicit=k==='ascent-wonder-inspect'||Boolean(payload?.explicitInspect);
      if(w?.kind==='memorial'&&isExplicit){
       ascentAudio.playCue('tribute',payload);
      }else{
       ascentAudio.playCue('wonder',payload);
      }
      if(typeof journeyHUD?.showAscentWonder==='function'){journeyHUD.showAscentWonder(w?{...w,_explicitInspect:isExplicit}:w);}
      else{
       const wTitle=w?.title||'';
       const wFact=w?.fact||w?.description||'';
       if(wTitle)announce((isExplicit?'':'发现高原印记 · ')+wTitle+(wFact?' — '+wFact:''),isExplicit?5200:4800);
      }
      refresh();return;
     }
     case 'ascent-overlook-reveal':{
      ascentAudio.playCue('overlook',payload);
      const ovTitle=payload?.title||payload?.overlook?.title||'';
      const ovSub=payload?.subtitle||payload?.overlook?.subtitle||'';
      if(ovTitle)announce(`豁然开朗 · ${ovTitle}${ovSub?' — '+ovSub:''}`,4600);
      refresh();return;
     }
     case 'ascent-tribute':{
      ascentAudio.playCue('tribute',payload);
      const tTitle=payload?.title||payload?.wonder?.title||'致敬前行者';
      announce(`静默献石 · ${tTitle}（心神安宁 · 体力微复）`,4600);
      refresh();return;
     }
     case 'ascent-ambient-cue':{
      if(audioUnlocked&&payload?.cue)ascentAudio.playCue(payload.cue,payload);
      return;
     }
     case 'ascent-crest':
      ascentAudio.playSetPiece(payload?.id||'crest-cwm',payload);
      refresh();return;
     case 'ascent-flyover-start':ascentAudio.playCue('flyover',payload);refresh();return;
     case 'ascent-flyover-complete':case 'ascent-act-jumped':refresh();return;
     case 'ascent-act-ready':
     case 'ascent-act-goal':
      ascentAudio.playCue('act-ready',payload);
      if(payload?.nextAct){
       announce(`山垭已通 · 可随时掠山前往 ${payload.nextAct.shortTitle}，或继续自由探索`,4000);
      }
      refresh();return;
     case 'ascent-summit':
     case 'ascent-summit-conquered':
      ascentAudio.playSetPiece('summit',payload);
      ascentAudio.playCue('summit',payload);
      refresh();return;
     case 'ascent-echo':ascentAudio.playCue('echo',payload);journeyHUD?.showAscentEcho?.(payload);return;
     case 'ascent-expedition-complete':ascentAudio.playSetPiece('summit',payload);ascentAudio.playCue('summit',payload);journeyHUD?.openAscentExpeditionCard?.(payload?.summary);return;
     case 'ascent-pack-changed':announce('远征轻装配置已更新',2400);return;
     case 'ascent-mode-changed':announce(payload?.mode==='realistic'?'已切换：1:1 写实全程模式（15.51 km 完整徒步）':'已切换：5 幕实景精选模式（原尺珠峰 + 3D 山脊飞越）',3200);return;
     default:return;
    }
   }
   if(k==='summit-rope'){routeAudioEvent('bridgeGrip');audio.update({run:runSound});return;}
   if(k==='range-wait'){announce('山系影像仍在载入，可以继续观察这里',3400);return;}
   const mult=Math.max(1,Math.round(payload?.multiplier??payload?.mult??payload?.combo??scene?.status?.()?.freeride?.multiplier??scene?.status?.()?.freeride?.combo??1));
   if(k==='ski-land'){
    const impactVy=Number.isFinite(payload?.normalImpact)?payload.normalImpact:(Number.isFinite(payload?.impactVy)?payload.impactVy:7.5);
    const landStrength=clamp(impactVy/9.0,0.35,1.4);
    descentAudio.triggerImpact('ski-land',landStrength);
    ascentAudio.slamAirHush?.(landStrength);
    if(payload?.heavy){
     journeyHUD?.pushCallout?.(payload?.airDropM>=16?`重压稳住 · 落差 ${payload.airDropM} m`:'重压稳住！','gold');
    }else{
     const spinCount=payload?.spinCount||0;
     const grabSec=payload?.grabSec||0;
     const stomped=Boolean(payload?.stomped);
     if(spinCount>=1||grabSec>0.25||stomped){
      descentAudio.playFlowCue?.('stomp',mult);
      const pts=payload?.pts||(spinCount>=1?spinCount*450:grabSec>0.25?320:300);
      const label=spinCount>=1?`${spinCount*360}° 空中回转${grabSec>0.25?' · 抓板':''} +${pts}`:grabSec>0.25?`空中抓板完美落地 +${pts}`:`完美落地 +${pts}`;
      journeyHUD?.pushCallout?.(label,spinCount>=1?'epic':'gold');
     }
    }
   }else if(k==='ski-scrape'){
    descentAudio.triggerImpact('ski-scrape',clamp((payload?.impactMps||5)/9,0.4,1.2));
    journeyHUD?.pushCallout?.(payload?.kind==='serac'?'擦碰冰塔!':payload?.kind==='tent'?'擦过营地!':'擦碰岩块!','gold');
   }else if(k==='ski-tumble'){
    descentAudio.triggerImpact('ski-crash',1.25);
    ascentAudio.slamAirHush?.(1.3);
    const reason=payload?.reason||'';
    const crashMsg=reason==='rock'?'撞上岩块 · 失衡翻滚'
     :reason==='serac'?'撞上冰塔 · 失衡翻滚'
     :reason==='tent'?'撞上营地 · 失衡翻滚'
     :reason==='cliff'?'撞入陡壁 · 失衡翻滚'
     :reason==='drop'?`高空重摔 · 落差 ${payload?.dropM||0} m`
     :reason==='spin'?'侧身落地 · 失衡翻滚'
     :'失衡翻滚 · 正在稳住雪板';
    journeyHUD?.pushCallout?.(crashMsg,'epic');
   }else if(k==='ski-jump'){
    descentAudio.triggerImpact('ski-jump',0.72);
   }else if(k==='glide-landed'){
    const sink=Math.abs(payload?.sinkMps??3.6);
    const landStrength=clamp(sink/5.5,0.35,1.15);
    descentAudio.triggerImpact('glide-landed',landStrength);
    ascentAudio.slamAirHush?.(landStrength);
   }
   if(k==='base-ski-pop'){
    descentAudio.playFlowCue?.('base-pop',mult);
    routeAudioEvent('bridgeRelease',time);audio.update({run:runSound});
    journeyHUD?.pushCallout?.('极限跳伞连携!','epic');
    announce('极限跳伞开伞 · 空中慢镜切换滑翔伞!',3400);
    return;
   }
   if(k==='ski-carve-boost'){
    descentAudio.playFlowCue?.('carve',mult);
    journeyHUD?.pushCallout?.(payload?.label||'满刃弹射加速','gold');
    return;
   }
   if(k==='glide-proximity'){
    descentAudio.playFlowCue?.('proximity',mult);
    journeyHUD?.pushCallout?.(payload?.label||(mult>1?`贴脊极速 ×${mult}`:'贴脊极速!'),'epic');
    return;
   }
   if(k==='course-gate'){
    descentAudio.playFlowCue?.('gate',mult);
    const pts=payload?.points??payload?.pts;
    journeyHUD?.pushCallout?.(payload?.label||(pts?`穿门加速 +${pts}`:'穿门加速'),'gold');
    return;
   }
   if(k==='course-ring'){
    descentAudio.playFlowCue?.('ring',mult);
    const pts=payload?.points??payload?.pts;
    journeyHUD?.pushCallout?.(payload?.label||(pts?`高空穿环 +${pts}`:'高空穿环加速'),'cyan');
    return;
   }
   if(k==='course-kicker'){
    descentAudio.playFlowCue?.('kicker',mult);
    const pts=payload?.points??payload?.pts;
    journeyHUD?.pushCallout?.(payload?.label||(pts?`雪台飞跃 +${pts}`:'雪台飞跃!'),'gold');
    return;
   }
   if(k==='course-proximity'){
    descentAudio.playFlowCue?.('proximity',mult);
    const pts=payload?.points??payload?.pts;
    journeyHUD?.pushCallout?.(payload?.label||(pts?`贴脊极速 ×${mult} +${pts}`:`贴脊极速 ×${mult}`),'epic');
    return;
   }
   if(k==='course-sprint'){
    descentAudio.playFlowCue?.('carve',mult);
    const pts=payload?.points??payload?.pts;
    journeyHUD?.pushCallout?.(payload?.label||(pts?`破百极速 +${pts}`:'破百极速!'),'cyan');
    return;
   }
   if(k==='course-finish'){
    descentAudio.playFlowCue?.('finish',mult);
    journeyHUD?.pushCallout?.(payload?.label||'挑战完赛!','epic');
    refresh();
    return;
   }
   if(k==='course-start'){
    const isTouch=Boolean(globalThis.matchMedia?.('(pointer: coarse)')?.matches||(navigator?.maxTouchPoints||0)>0);
    announce('挑战开始 · '+(payload?.label||'珠峰速降挑战')+(isTouch?'':'（按 R 秒重开）'),3200);
    return;
   }
   if(k==='descent-restart'||k==='ski-scrape'||k==='ski-recovered')return;
   const descentAudioMap={'ski-start':'bridgeGrip','ski-jump':'bridgeWindRising','ski-land':'footholdSaved','ski-tumble':'protection','ski-finish-base':'footholdSaved','glide-launch':'bridgeWindRising','glide-airborne':'bridgeRelease','glide-landed':'footholdSaved','descent-dismount':'bridgeRelease'}[k];
   if(descentAudioMap){
    if(k==='ski-start'||k==='glide-launch')ascentAudio.startDescentDropIn?.(k==='glide-launch'?'glide':'ski');
    routeAudioEvent(descentAudioMap,time);audio.update({run:runSound});
    const noteMap={'ski-start':'雪板已锁紧 · 纵情刻滑粉雪','ski-finish-base':'已滑抵珠峰大本营 5,256 m · 完整速降完成','glide-launch':'伞翼充气助跑中 · 迎风滑行起飞','glide-airborne':'离地升空 · 御风飞降喜马拉雅','glide-landed':'安全着陆收伞 · 已切回自由徒步','descent-dismount':'已收起速降装备 · 恢复徒步'};
    if(noteMap[k])announce(noteMap[k],k==='ski-finish-base'?5600:2600);
    return;
   }
   if(journeyHUD){
    const f={fieldLadder:'fieldLadder','footing-high':'footholdContact','footing-deep':'footholdSaved','footing-slip':'protection',clipped:'bridgeGrip',caught:'protection',rest:'campBenefit',low:'bridgeWindRising'}[k]||(typeof k==='string'&&k.startsWith('crossed:')?'bridgeRelease':null);
    if(f){routeAudioEvent(f,time);if(typeof k==='string'&&k.startsWith('footing-'))audio.update({run:runSound});}
    journeyHUD.receive(k);return;
   }
   if(k==='vista'){announce('抬头望去，前方是整面洛子壁',3800);return;}if(k==='wall')announce('抵达洛子壁脚　·　回望西冰斗',5200);else announce('回到二号营地　·　这段往返已走完',6000);}
 })).then(s=>{if(disposed){s.dispose();return;}scene=s;if(!embeddedShell&&!initialStop&&(s.resumedPaused||(stages&&s.status().stageFinished))){mode('walking');refresh();pause();}else play();requestAnimationFrame(()=>onReady?.());
  if(s.summitPositionAdjusted&&!initialStop)announce('峰顶脚线已更新，已接回上次的行进位置',4200);
  if(qa){root.cwmAudit=Object.freeze({fieldSites:()=>scene.fieldSites?.(),status:()=>scene.status(),route:()=>scene.route.map(p=>({...p})),audio:()=>({...audio.diagnostics(),descentDsp:descentAudio.diagnostics(),ascentScore:ascentAudio.diagnostics()}),
   jumpToExpeditionPoint:(id)=>controller.jumpToExpeditionPoint(id),jumpToAct:(id)=>controller.jumpToAct(id),runHudCommand:(n,d)=>controller.runHudCommand(n,d),closeInnerModal:()=>controller.closeInnerModal(),ascentCommand:(c,p)=>controller.ascentCommand(c,p),startDescent:(m)=>controller.startDescent(m),startFreerideLine:(id)=>controller.startFreerideLine(id),restartDescent:()=>controller.restartDescent(),triggerDescentAction:(act,p)=>controller.triggerDescentAction(act,p),
   capturePosterPhoto:()=>controller.capturePosterPhoto(),setAutoCruise:(on)=>controller.setAutoCruise(on),playSetPiece:(id,opts)=>controller.playSetPiece(id,opts),nextTrack:(m)=>controller.nextTrack(m),getCurrentTrack:()=>controller.getCurrentTrack(),
   toggleFpv:()=>{const r=scene.toggleFpv?.();refresh();return r;},togglePanorama:(on)=>{const r=scene?.togglePanorama?.(on);scene?.draw?.(0);refresh();return r;},toggleGazeMode:(f)=>controller.toggleGazeMode(f),toggleGazeClimber:(f)=>controller.toggleGazeClimber(f),setGazeFov:(fov)=>controller.setGazeFov(fov),setSolarHour:(h)=>controller.setSolarHour(h),cycleLightingMood:()=>{const m=scene.cycleLightingMood?.();refresh();return m;},setLightingMood:(id)=>{const m=scene.setLightingMood?.(id);refresh();return m;},
   cycleWeatherPreset:()=>{const w=scene.cycleWeatherPreset?.();refresh();return w;},setWeatherPreset:(id)=>{const w=scene.setWeatherPreset?.(id);refresh();return w;},cycleQualityMode:()=>{const q=scene.cycleQualityMode?.();refresh();return q;},setQualityMode:(id)=>{const q=scene.setQualityMode?.(id);refresh();return q;},projectLandmarks:()=>scene.projectLandmarks?.()||[],
   // The test clock accepts time only. A bounded positive tick repeats the SAME live input + Rapier solve. No pose setter or scripted route.
   clock(on){qaStepping=!!on;cancelAnimationFrame(raf);raf=0;last=0;if(!on&&st==='walking')raf=requestAnimationFrame(frame);},
   advance(seconds,visible=true){if(!qaStepping||st!=='walking'||!Number.isFinite(seconds)||seconds<0||seconds>12)throw Error('Invalid test clock interval');
    const n=Math.round(seconds*60);for(let i=0;i<n;i++)tick(1/60);if(visible){scene.draw(Math.min(.1,seconds));refresh();}scene.autosave();return scene.status();},
   draw(){scene.draw(.1);refresh();return scene.status();}});}
 }).catch(error=>{if(disposed||error?.name==='AbortError'||/abort|离开现场/i.test(String(error?.message||error)))return;mode('error');const detail=error?.message?('（'+String(error.message).slice(0,60)+'）'):'';setPanel('<section class="cwm-menu"><h2>暂时不能进入这段山路</h2><p>网络波动导致三维资源未完整下载'+detail+'，可点击重试。</p>'+cmd('重新载入','retry','cwm-main')+cmd(returnLabel||'返回路线','exit','cwm-quiet')+'</section>');console.error('Cwm scene failed',error);});
 return controller;
}

