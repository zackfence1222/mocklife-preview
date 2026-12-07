import {symbol} from './field-symbols.mjs';
import {getTrail,getTrailCover,isNewTrail,isLongTrail,alternateTrail,PARK_NOTES} from './national-trails.mjs';
import {lastSection,mapGeometry} from './trail-route.mjs';
import {bindFieldCameraTouch} from './field-camera-touch.mjs?build=khumbu-camera-33';
import {soundSwitch,syncSoundSwitches} from './game-controls.mjs?build=v21.2-20261105-route-stories';
import {createTrailAudio} from './trail-audio.mjs';
import {trailActionMarkup,makeTrailAction,journalButton,journalMarkup,fullShotMarkup} from './trail-play-view.mjs';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shape={back:'m15 5-7 7 7 7',right:'M4 12h15m-7-7 7 7-7 7',pause:'M9 5v14m6-14v14',play:'m8 4 11 8-11 8z',map:'m2 5 6-2 8 3 6-2v15l-6 2-8-3-6 2zm6-2v15m8-12v15',close:'m5 5 14 14M19 5 5 19',eye:'M2 12c3-4.3 6.1-6.2 10-6.2s7 1.9 10 6.2c-3 4.3-6.1 6.2-10 6.2S5 16.3 2 12zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0z',aim:'m12 2 6 17-6-4-6 4z',info:'M12 11v6m0-10v.5',walk:'m6 13 6-5 5 3m-7 9 2-7 4 6',step:'m6 14 6-5 6 5m-12-5 6-5 6 5'};
const icon=(key)=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6"><path d="${shape[key]||''}"/></svg>`;
const button=(cmd,label,glyph,extra='')=>`<button type="button" class="nt-round ${extra}" data-nt="${cmd}" aria-label="${escape(label)}">${icon(glyph)}</button>`;
const base=id=>'./assets/national-trails/'+id+'/';
const data=async(url,signal)=>{const r=await fetch(url,{signal});if(!r.ok)throw Error('资料未载入 '+r.status);return r.json();};
function versioned(url){
  const version=document.body.dataset.version;if(version)url.searchParams.set('build',version);
  return url;
}
async function optionalTrailPack(id,parent){
  const ctl=new AbortController(),abort=()=>ctl.abort();
  if(parent.aborted)return null;
  parent.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(abort,4200);
  try{return await data(versioned(new URL('./assets/trail-play/'+id+'.json',import.meta.url)),ctl.signal);}
  catch{return null;}
  finally{clearTimeout(timer);parent.removeEventListener('abort',abort);}
}
function mapFace(model,route,expanded){
  const project=p=>model.project(p[0],p[2]);
  const a=project(route[0]),b=project(route.at(-1));
  return `<svg class="nt-map-svg" viewBox="0 0 200 200" aria-hidden="true">
   <path d="${model.path}" fill="none" stroke="#233838" stroke-width="${expanded?5:9}"/>
   <path d="${model.path}" fill="none" stroke="#f0d398" stroke-width="${expanded?2.8:6}" stroke-linecap="round" stroke-linejoin="round"/>
   <circle cx="${a[0]}" cy="${a[1]}" r="${expanded?3.2:6}" fill="#dde7dc" stroke="#344240" stroke-width="1.5"/>
   <circle cx="${b[0]}" cy="${b[1]}" r="${expanded?4:7.5}" fill="#e4c282" stroke="#33403e" stroke-width="2"/>
   <g data-nt-pin hidden><circle r="${expanded?6:12}" fill="#1a302c"/><path d="M0 -7 4.1 4 0 2.4 -4.1 4z" transform="scale(${expanded?1.05:2})" fill="#fff"/></g></svg>`;
}
function linkCSS(name,tag){
  if(document.head.querySelector('link[data-trail-style="'+tag+'"]'))return;
  const e=document.createElement('link');e.rel='stylesheet';e.href=versioned(new URL(name,import.meta.url));e.dataset.trailStyle=tag;document.head.append(e);
}
export function hasTrailSave(id){
 try{
  const saved=JSON.parse(localStorage.getItem('mocklife/walk-short/1/'+id)||'null');
  return saved?.v===1&&saved.id===id&&saved.leg!=='done'&&Array.isArray(saved.foot);
 }catch{return false;}
}
export function mountTrailPage(host,{id,profile,onExit,onSelectRoute,fieldVisit,onStart,onLeaveWalk,startInScene=false,sceneReturnLabel=null,exitLabel='返回世界'}){
  linkCSS('./trail-page.css','page');
  const trail=getTrail(id),cover=getTrailCover(id),root=document.createElement('section'),lifetime=new AbortController();
  const discoveryHints=!fieldVisit && trail.discoveryHints!==false;
  const fieldExitLabel=sceneReturnLabel||'返回地点';
  const leaveWalk=()=>onLeaveWalk ? onLeaveWalk() : preview();
  root.className='nt-page';root.dataset.place=id;root.setAttribute('aria-label',trail.name);host.replaceChildren(root);
  const query=s=>root.querySelector(s),listen=(el,type,handler,opt={})=>el.addEventListener(type,handler,{...opt,signal:lifetime.signal});
  const audio=createTrailAudio(id,lifetime.signal);
  const creditsFile=trail.cover?.creditsFile||'./assets/national-trails/covers/'+(isNewTrail(id)?'ten-sources':'sources')+'.json';
  let mode='preview',rows=null,model=null,last=null,scene=null,sceneAbort=null,dead=false,gesture=null,stickId=null,drag=null,keys=new Set(),vec=[0,0],wantsRun=false,attempt=0,fromPanel='preview',lastFocus=null,src=null,showHint=true;
  let previewDataError=false,previewFetch=0,fieldAction=null,shotId=null;
  let cameraHintAt=null,cameraHintSeen=false,seekingTrail=false,stoppedAtBoundary=false;
  try{cameraHintSeen=localStorage.getItem('mocklife/short-trails/camera-hint')==='1';}catch{}
  function acknowledgeCamera(){
    if(cameraHintSeen)return;
    cameraHintSeen=true;
    try{localStorage.setItem('mocklife/short-trails/camera-hint','1');}catch{}
  }
  const setMode=m=>{mode=m;root.dataset.mode=m;};
  const fieldPointers=new Set(),pausedPointers=new Set(),oldClicks=new Map();
  listen(root,'pointerdown',e=>{
    pausedPointers.delete(e.pointerId);oldClicks.delete(e.pointerId);
    if(mode==='walking')fieldPointers.add(e.pointerId);
  },{capture:true});
  listen(root,'pointerup',e=>{
    fieldPointers.delete(e.pointerId);
    if(!pausedPointers.delete(e.pointerId))return;
    oldClicks.set(e.pointerId,{x:e.clientX,y:e.clientY,until:performance.now()+600});
    e.preventDefault();
  },{capture:true});
  listen(root,'pointercancel',e=>{fieldPointers.delete(e.pointerId);pausedPointers.delete(e.pointerId);},{capture:true});
  listen(root,'click',e=>{
    // Opening a sheet underneath a held stick must not turn that old release
    // into a click on the journal, sound switch, resume or exit. Keyboard
    // activation and a new physical press remain effective immediately.
    if(!e.detail)return;
    for(const [id,released] of oldClicks){
      if(performance.now()>released.until){oldClicks.delete(id);continue;}
      if(e.pointerId===id||(!e.pointerId&&Math.hypot(e.clientX-released.x,e.clientY-released.y)<10)){
        oldClicks.delete(id);e.preventDefault();e.stopImmediatePropagation();break;
      }
    }
  },{capture:true});
  function holdOldReleases(){for(const id of fieldPointers)pausedPointers.add(id);fieldPointers.clear();}
  function stopMove(releaseCapture=true){
    keys.clear();
    const stick=query('.nt-stick'),oldStick=stickId;stickId=null;
    if(releaseCapture&&oldStick!=null&&stick?.hasPointerCapture(oldStick))stick.releasePointerCapture(oldStick);
    drag=null;vec=[0,0];wantsRun=false;scene?.move(0,0,false);const knob=query('.nt-knob');if(knob)knob.style.transform='translate(0,0)';}
  function stopScene(){fieldAction?.reset();fieldAction=null;stopMove();gesture?.reset();gesture=null;sceneAbort?.abort();sceneAbort=null;scene?.dispose();scene=null;audio.play(false);}
  function shortLength(){return rows?Math.round(rows.at(-1)[3]):null;}
  function photo(){return `<img class="nt-cover" src="${cover.largePath}" style="object-position:${cover.position}" alt="${escape(cover.subject)}" fetchpriority="high" decoding="async">`;}
  function preview(){
    stopScene();setMode('preview');last=null;
    root.innerHTML=`<div class="nt-photo-stage" style="background-image:url('${cover.path}');background-position:${cover.position}">${photo()}</div><nav class="nt-top">${button('world',exitLabel,'back')}${button('info','地点资料与影像来源','info','nt-info-button')}</nav>
    <div class="nt-intro"><p class="nt-eyebrow">${escape(trail.area)}</p><h1>${trail.name.split(' · ').map(part=>`<span class="nt-name-part">${escape(part)}</span>`).join('<span class="nt-name-separator"> · </span>')}</h1>
    <button type="button" class="nt-route-link" data-nt="map"><span class="nt-trace" style="--trace-image:url('${base(id)}route-map.webp')" aria-hidden="true">${icon('map')}</span><span class="nt-route-caption"><strong>${escape(trail.start)} → ${escape(trail.end)}</strong><small data-nt-distance>步行路线</small></span><span aria-hidden="true">›</span></button>
    <button type="button" class="nt-primary" data-nt="start"><span>${!fieldVisit && hasTrailSave(id)?'继续虚拟场景':'进入虚拟场景'}</span>${icon('right')}</button></div>`;
    if(rows)syncLength();else fetchPreviewData();
  }
  function syncLength(){
    const d=query('[data-nt-distance]');if(d)d.textContent='单程 '+(shortLength()>=1000?(shortLength()/1000).toFixed(2)+' km':shortLength()+' m');
    const trace=query('.nt-trace');if(trace&&model&&rows)trace.innerHTML=mapFace(model,rows,false);
  }
  async function fetchPreviewData(){
    const ticket=++previewFetch;previewDataError=false;
    try{
      const full=await data(versioned(new URL(base(id)+'route.json',import.meta.url)),lifetime.signal);if(dead||ticket!==previewFetch)return;
      rows=((isNewTrail(id)||isLongTrail(id))?full:lastSection(full,trail.lengthLimitM));model=mapGeometry(rows);syncLength();
      if(mode==='map')renderPanel('map',false);
    }catch{if(dead||ticket!==previewFetch)return;previewDataError=true;if(mode==='map')renderPanel('map',false);}
  }
  function resumeWalk(){
    if(!scene||last?.leg==='done')return;
    query('.nt-panel')?.remove();setMode('walking');scene.resume();syncWalk(scene.status());
    query('[data-nt="pause"]')?.focus({preventScroll:true});
  }
  function closePanel(){
    if(mode==='photo')return renderPanel('journal',false);
    if(mode==='journal'||(mode==='map'&&fromPanel!=='preview')){fromPanel='walking';return renderPanel('pause',false);}
    if(mode==='pause'){if(last?.leg!=='done')resumeWalk();return;}
    query('.nt-panel')?.remove();setMode('preview');if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
  }
  function mapMarkup(){
    if(!rows)return `<p role="status">${previewDataError?'路线图暂未载入。':'正在展开路线…'}</p>${previewDataError?'<button data-nt="retry-route">重新载入路线</button>':''}`;
    return `<figure class="nt-route-map" style="--route-map:url('${base(id)}route-map.webp')">${mapFace(model,rows,true)}<span class="nt-north">N ↑</span><figcaption>${shortLength()} m · 单程</figcaption></figure>
    <div class="nt-legend"><span><i></i>${escape(trail.start)}</span><span><b></b>${escape(trail.end)}</span></div>`;
  }
  function renderPanel(name,capture=true){
    if(capture&&mode!==name){fromPanel=mode;lastFocus=document.activeElement;}
    if(mode==='walking'){holdOldReleases();stopMove();gesture?.reset();fieldAction?.reset();scene?.pause();scene?.persist();if(scene)last=scene.status();}
    query('.nt-panel')?.remove();setMode(name);
    const panel=document.createElement('div');panel.className='nt-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
    let body='',title='',action='',actionCmd='dismiss',tools='';
    if(name==='info'){
      title='地点手记';body=`<p>${escape(trail.about)}</p><p>${PARK_NOTES[id]?escape(PARK_NOTES[id].located)+'</p><p>'+escape(PARK_NOTES[id].inferred):trail.dataNote?escape(trail.dataNote):isNewTrail(id)?escape('地势按当地高程制作，路径、植被与近处构件的依据见地理资料。') : id==='highline'?'步道按航片和公园图描绘。楼体采用纽约市建筑轮廓与楼高，高架离地高度、窗面和车流为模拟。':'路线据美国国家公园管理局步道数据，山形和岸线据美国地质调查局高程及航空影像。步道旁的岩石、草木和动物为现场特征的模拟。'}</p>
      <div class="nt-credits">${PARK_NOTES[id]?'<a href="./assets/park-walks/'+id+'.html" target="_blank" rel="noopener">逐块定位依据 ↗</a>':''}<a href="${trail.source}" target="_blank" rel="noopener">地点与路线 ↗</a> <a href="${creditsFile}" target="_blank" rel="noopener" data-credit>摄影与许可 ↗</a> <a href="./assets/national-trails/sound/credits.txt" target="_blank" rel="noopener">脚步录音 ↗</a><a href="./assets/national-trails/sound/ambience-credits.txt" target="_blank" rel="noopener">环境录音 ↗</a><a href="${base(id)}${id==='highline'?'sources':'terrain-sources'}.json" target="_blank" rel="noopener">地理数据 ↗</a>${isNewTrail(id)&&!PARK_NOTES[id]?'<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap 贡献者 ↗</a>':''}${['riffelsee','saolourenco','thingvellir','birhakeim'].includes(id)?'<a href="./assets/ten-world-context/surface-sources.json" target="_blank" rel="noopener">近景制作与来源 ↗</a>':''}${isNewTrail(id)?'':'<a href="./assets/national-trails/details/sources.json" target="_blank" rel="noopener">现场材质与许可 ↗</a>'}</div>`;
    }else if(name==='map'){
      title=trail.short;body=mapMarkup();
      const alt=alternateTrail(id);
      if(fromPanel==='preview'&&alt&&onSelectRoute)body+=`<button type="button" class="nt-route-link" data-nt="alternate">${icon('map')}${isLongTrail(alt)?'查看全线':'查看短段'} · ${escape(getTrail(alt).short)} ›</button>`;
      action=fromPanel==='preview'?'返回地点':'继续行走';actionCmd=fromPanel==='preview'?'dismiss':'resume-walk';
    }else if(name==='pause'){
      const finished=last?.leg==='done';
      title=finished?'已走完往返':'步行已暂停';
      const location=finished?'已回到'+trail.start:trail.name;
      const leave=finished?'':`<button data-nt="exit-trail">${symbol('return')}${fieldExitLabel}</button>`;
      body=`<div class="nt-trip-progress">${symbol('walk')}<div><strong>${escape(location)}</strong><span>累计步行 ${Math.round(last?.distance||0)} m</span></div></div>`;
      if(last?.playUnavailable)body+='<p>现场互动暂未载入，仍可步行。重新进入会再试，已有手记会保留。</p>';
      if(last?.saveIssue)body+='<p role="status">进度未能写入浏览器。当前步道和照片仍在，返回地点前会再试一次。</p>';
      action=finished?fieldExitLabel:'继续行走';actionCmd=finished?'exit-trail':'resume-walk';
      tools=`<div class="nt-pause-tools">${journalButton(last?.play)}${soundSwitch(audio.on,'data-nt="sound"')}${leave}</div>`;
    }else if(name==='journal'){
      title='本次手记';body=journalMarkup(last?.play);action='返回'+(last?.leg==='done'?'行程':'暂停');
    }else if(name==='photo'){
      title='本次拍摄';body=fullShotMarkup(last?.play?.records||[],shotId);action='返回手记';
    }
    panel.setAttribute('aria-label',title);
    panel.innerHTML=`<div class="nt-sheet"><header><h2>${escape(title)}</h2>${name==='pause'?'':button('dismiss','关闭并返回','close')}</header>${body}${action?`<button class="nt-primary" data-nt="${actionCmd}"><span>${action}</span>${icon('right')}</button>`:''}${tools}</div>`;
    root.append(panel);if(name==='map'&&last)positionPins(last);
    if(name==='info')showCredit(panel);(panel.querySelector('.nt-primary')||panel.querySelector('button'))?.focus({preventScroll:true});
  }
  async function showCredit(panel){try{src??=await data(creditsFile,lifetime.signal);if(dead||!panel.isConnected)return;
    const rec=src[id]||(src.id===id?src:null)||src.places?.[id]||src.covers?.find?.(v=>v.id===id)||src.photos?.find?.(v=>v.id===id)||src.items?.find?.(v=>v.id===id);
    if(rec?.author){const a=panel.querySelector('[data-credit]');a.textContent='摄影 '+rec.author+' · '+rec.license+' ↗';a.href=rec.sourceUrl;const licence=document.createElement('a');licence.href=creditsFile;licence.target='_blank';licence.rel='noopener';licence.textContent='完整影像署名 ↗';a.after(licence);}
  }catch{}}
  function positionPins(s){
    if(!model||!s)return;const [x,z]=model.project(s.position[0],s.position[2]),rot=180-s.yaw*180/Math.PI;
    for(const p of root.querySelectorAll('[data-nt-pin]')){p.removeAttribute('hidden');p.setAttribute('transform',`translate(${x.toFixed(1)} ${z.toFixed(1)}) rotate(${rot.toFixed(1)})`);}
  }
  function syncWalk(s){
    if(!s||mode!=='walking')return;
    const previous=last;last=s;
    if(s.leg==='done'){renderPanel('pause');return;}
    // On an open shore or plaza the nearest station can still be the terminus
    // after the walker has left it sideways. Give the return cue to those feet.
    const end=rows?.at(-1);
    const atVista=s.leg==='back'&&end&&s.offPath<3.5&&Math.hypot(s.position[0]-end[0],s.position[2]-end[2])<10;
    const vista=query('[data-nt=vista]'),looking=Math.abs(Math.atan2(Math.sin((s.vistaBearing??trail.vista.yaw)-s.yaw),Math.cos((s.vistaBearing??trail.vista.yaw)-s.yaw)))<.13&&s.zoom<1.1;
    if(vista)vista.hidden=!discoveryHints||!atVista||s.zoom>40||looking;
    const rejoin=query('.nt-rejoin');
    const needsRejoin=s.offPath>=3.5||s.atOverlookEdge;
    if(s.blocked&&!s.propInWay&&needsRejoin)stoppedAtBoundary=true;
    else if(s.propInWay||!needsRejoin||s.speedMps>.2)stoppedAtBoundary=false;
    if(rejoin){
      rejoin.hidden=id==='highline'||atVista||!needsRejoin||s.zoom>40||(!discoveryHints&&!stoppedAtBoundary&&!seekingTrail);
      if(!rejoin.hidden)rejoin.querySelector('svg').style.transform='rotate('+((s.yaw-s.goalBearing)*180/Math.PI)+'deg)';
    }
    const urgent=s.blocked||s.stamina<28;
    const hasAction=fieldAction?.sync(s,!urgent&&(!rejoin||rejoin.hidden)&&s.zoom<=17);
    if(hasAction&&vista)vista.hidden=true;
    root.dataset.fieldAction=hasAction?'yes':'no';root.dataset.optic=s.optic||'';
    const label=s.leg==='out'?trail.end:s.leg==='back'?trail.start:'已走完往返';
    query('.nt-goal').textContent=atVista?trail.end:s.leg==='done'?label:(s.leg==='back'?'返回 · ':'')+label;
    query('.nt-metres').textContent=atVista?'已抵达 · 可原路返回':s.leg==='done'?Math.round(s.distance)+' m':Math.round(s.goalDistance)+' m';
    positionPins(s);
    const notice=query('.nt-notice');
    if(seekingTrail&&s.offPath<1.25){seekingTrail=false;notice.textContent='已回到步道';notice.dataset.until=String(s.seconds+2.5);}
    if(previous&&previous.leg!==s.leg){notice.textContent=s.leg==='back'?'':'已回到'+trail.start;notice.dataset.until=String(s.seconds+5);}
    if(s.blocked){
      if(id==='anacapa-crossing'&&s.station>s.length-11)notice.textContent='前方是观景区边界';
      else if(id==='highline')notice.textContent='前方是栏杆';
      else notice.textContent=s.offPath>3.5&&!s.propInWay?'前方已到步道边缘':'沿步道绕过前方物体';
      notice.dataset.until=String(s.seconds+1.5);
    }
    if(s.seconds>Number(notice.dataset.until||0))notice.textContent='';
    const guide=query('.nt-hint');
    if(showHint&&s.distance>2){showHint=false;cameraHintAt=s.seconds+.8;}
    if(discoveryHints&&(Math.abs(Math.log(s.targetZoom/4.4))>.24||(cameraHintAt!==null&&s.seconds>cameraHintAt+5)))acknowledgeCamera();
    if(guide){
      const showCamera=!cameraHintSeen&&!showHint&&s.seconds>=cameraHintAt&&!s.blocked&&s.offPath<3.5;
      if(showCamera)guide.textContent=navigator.maxTouchPoints?'双指捏合看远景':'滚轮缩放看远景';
      guide.hidden=!discoveryHints||hasAction||(!showHint&&!showCamera)||s.zoom>18;
    }
    root.dataset.running=s.running?'yes':'no';
    if(s.stamina<28){notice.textContent='体力不足，停步喘口气';notice.dataset.until=String(s.seconds+.4);}
  }
  function errorPage(text){
    if(dead)return;scene?.pause();setMode('error');
    root.innerHTML=`<div class="nt-photo-stage" style="background-image:url('${cover.path}');background-position:${cover.position}">${photo()}</div><div class="nt-intro"><p class="nt-eyebrow">${escape(trail.name)}</p><h2>步道暂未打开</h2><p role="status">${escape(text)}</p><button class="nt-primary" data-nt="start">重新进入 ${icon('right')}</button><button class="nt-faint" data-nt="exit-trail">${fieldExitLabel}</button></div>`;
  }
  async function start(){
    if(mode==='loading')return;
    stopScene();setMode('loading');audio.unlock();const ticket=++attempt,session=new AbortController();sceneAbort=session;
    root.innerHTML=`<div class="nt-viewport"></div><div class="nt-loading">${photo()}<div><p class="nt-eyebrow">${escape(trail.area)}</p><h2>${escape(fieldVisit?.actionLabel||trail.short)}</h2><p role="status">正在进入现场<span></span></p></div>${button('exit-trail',fieldExitLabel,'back')}</div>`;
    try{
      const [mod,full,pack]=await Promise.all([import('./trail-walk.mjs'),rows?null:data(versioned(new URL(base(id)+'route.json',import.meta.url)),session.signal),
        optionalTrailPack(id,session.signal)]);
      if(session.signal.aborted||dead)return;if(!rows){rows=((isNewTrail(id)||isLongTrail(id))?full:lastSection(full,trail.lengthLimitM));model=mapGeometry(rows);}
      const walk=await mod.openTrailWalk(query('.nt-viewport'),{id,route:rows,profile,pack,fieldVisit,signal:session.signal,audio,onUpdate:s=>{if(mode==='walking')syncWalk(s);else last=s;},onError:errorPage});
      if(dead||session.signal.aborted||attempt!==ticket){walk.dispose();return;}
      scene=walk;query('.nt-loading').remove();setMode('walking');showHint=true;stoppedAtBoundary=false;seekingTrail=false;
      root.insertAdjacentHTML('beforeend',`<div class="nt-look" tabindex="0" aria-label="拖动环视，双指缩放"></div><div class="nt-field-hud">
       <div class="nt-heading" ${fieldVisit?'hidden':''}><p class="nt-eyebrow">${escape(trail.walkArea)}</p><span class="nt-goal"></span><small class="nt-metres"></small></div>
       <div class="nt-tools">${button('pause','暂停步行','pause')}<button type="button" data-nt="map" class="nt-mini" aria-label="打开步道地图">${mapFace(model,rows,false)}</button></div>
       <div class="nt-stick-group"><span class="nt-hint" hidden>推摇杆行走</span><div class="nt-stick" role="group" aria-label="移动摇杆，推到外圈奔跑；键盘 WASD 或方向键行走"><span class="nt-stride">${icon('step')}</span><span class="nt-knob"></span></div></div>
       <button hidden type="button" data-nt="rejoin" class="nt-vista nt-rejoin">${icon('aim')}<span>找步道</span></button><button hidden type="button" data-nt="vista" class="nt-vista">${icon('eye')}<span>${escape(trail.vista.label)}</span></button>${trailActionMarkup}<div class="nt-notice" role="status" aria-live="polite"></div></div>`);
      fieldAction=makeTrailAction(root,{activate:id=>scene.actOnSite(id),endListen:id=>scene.endListen(id),signal:session.signal,discoveryHints});
      controls(session.signal);syncWalk(walk.status());if(document.hidden)renderPanel('pause');else walk.resume();
      if(new URLSearchParams(location.search).get('qa')==='1')root.trailRead=()=>({...scene?.status(),sound:audio.decoded,soundMix:audio.levels});
    }catch(e){if(dead||session.signal.aborted||attempt!==ticket)return;console.warn('Trail load',e);errorPage('可重试载入这段步道、人物和现场资料。');}
  }
  function controls(signal){
    const view=query('.nt-look'),stick=query('.nt-stick'),knob=query('.nt-knob');
    const bind=(el,type,f,opts={})=>el.addEventListener(type,f,{...opts,signal});
    const move=()=>{const hx=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),hy=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0),x=vec[0]+hx,y=vec[1]+hy,n=Math.max(1,Math.hypot(x,y));scene?.move(x/n,y/n,wantsRun||keys.has('ShiftLeft')||keys.has('ShiftRight'));};
    function stickAt(e){const r=stick.getBoundingClientRect(),dx=e.clientX-r.x-r.width/2,dy=e.clientY-r.y-r.height/2,n=Math.max(1,Math.hypot(dx,dy)/(r.width*.38));vec=[dx/n/(r.width*.38),-dy/n/(r.width*.38)];wantsRun=Math.hypot(dx,dy)>r.width*.44;knob.style.transform=`translate(${(dx/n*.67).toFixed(1)}px,${(dy/n*.67).toFixed(1)}px)`;move();}
    // A second touch does not synthesize click on mobile browsers. A still
    // thumb may pause while the other is walking; a pinch cancels this tap.
    const pauseButton=query('[data-nt=pause]');let secondPause=null;
    bind(pauseButton,'pointerdown',e=>{
      if(e.pointerType==='touch'&&!e.isPrimary&&stickId!==null&&mode==='walking')secondPause={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp};
    });
    bind(pauseButton,'pointermove',e=>{if(secondPause?.id===e.pointerId&&Math.hypot(e.clientX-secondPause.x,e.clientY-secondPause.y)>8)secondPause=null;});
    bind(pauseButton,'pointercancel',()=>{secondPause=null;});
    bind(pauseButton,'pointerup',e=>{
      const tap=secondPause;secondPause=null;
      if(tap?.id!==e.pointerId||e.timeStamp-tap.t>650||mode!=='walking')return;
      if(document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-nt]')===pauseButton){e.preventDefault();renderPanel('pause');}
    });
    gesture=bindFieldCameraTouch({root,view,stick,listen:bind,enabled:()=>mode==='walking',beginLook(){secondPause=null;},look:(x,y)=>scene.look(x,y),zoom:k=>scene.zoomBy(k),stopStick:()=>stopMove(false)});
    bind(stick,'pointerdown',e=>{if(mode!=='walking'||stickId!==null)return;e.preventDefault();audio.unlock();stickId=e.pointerId;stick.setPointerCapture(e.pointerId);stickAt(e);});
    bind(stick,'pointermove',e=>{if(e.pointerId===stickId)stickAt(e);});
    for(const t of ['pointerup','pointercancel','lostpointercapture'])bind(stick,t,e=>{if(e.pointerId===stickId)stopMove();});
    bind(view,'pointerdown',e=>{if(e.pointerType==='mouse'&&mode==='walking'){drag=[e.clientX,e.clientY];view.setPointerCapture(e.pointerId);}});
    bind(view,'pointermove',e=>{if(e.pointerType==='mouse'&&drag){scene.look(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY];}});
    for(const t of ['pointerup','pointercancel','lostpointercapture'])bind(view,t,e=>{if(e.pointerType==='mouse')drag=null;});
    bind(view,'wheel',e=>{if(mode!=='walking')return;e.preventDefault();scene.zoomBy(Math.exp(Math.max(-450,Math.min(450,e.deltaY))*.0035));},{passive:false});
    bind(window,'keydown',e=>{if(mode!=='walking')return;
      if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code)){e.preventDefault();if(e.repeat&&!keys.has(e.code))return;keys.add(e.code);move();audio.unlock();}
      else if(['Equal','Minus','NumpadAdd','NumpadSubtract'].includes(e.code)){e.preventDefault();scene.zoomBy(['Minus','NumpadSubtract'].includes(e.code)?1.8:1/1.8);}
    });
    bind(window,'keyup',e=>{if(keys.delete(e.code))move();});
  }
  listen(root,'click',e=>{const el=e.target.closest('[data-nt]');if(!el)return;switch(el.dataset.nt){
    case 'alternate':if(mode==='map'&&fromPanel==='preview')onSelectRoute?.(alternateTrail(id));break;case 'world':onExit();break;case 'start':if(mode==='preview' && onStart)onStart(id);else start();break;case 'pause':if(mode==='walking')renderPanel('pause');break;case 'map':case 'info':renderPanel(el.dataset.nt);break;
    case 'vista':scene?.lookAtVista();break;case 'rejoin':seekingTrail=true;scene?.lookAtTrail();break;case 'sound':audio.enable(!audio.on);syncSoundSwitches(root,audio.on);break;case 'dismiss':closePanel();break;
    case 'journal':renderPanel('journal',false);break;
    case 'open-shot':shotId=el.dataset.record;renderPanel('photo',false);break;
    case 'resume-walk':resumeWalk();break;
    case 'exit-trail':if(scene&&!scene.persist()){last=scene.status();renderPanel('pause',false);}else leaveWalk();break;case 'retry-route':fetchPreviewData();renderPanel('map',false);break;
  }});
  listen(window,'keydown',e=>{if(e.code==='Escape'&&!e.repeat){e.preventDefault();if(['info','map','pause','journal','photo'].includes(mode))closePanel();else if(mode==='walking')renderPanel('pause');else if(mode==='loading'||mode==='error')leaveWalk();else onExit();}
    if(e.code==='Tab'&&['info','map','pause','journal','photo'].includes(mode)){const items=[...query('.nt-panel').querySelectorAll('button,a[href]')];const i=items.indexOf(document.activeElement);e.preventDefault();items[(i+(e.shiftKey?-1:1)+items.length)%items.length]?.focus();}});
  function hidden(){if(mode==='walking')renderPanel('pause');scene?.persist();}
  listen(window,'blur',hidden);listen(document,'visibilitychange',()=>{if(document.hidden)hidden();});listen(window,'pagehide',hidden);
  if(startInScene)start();else preview();
  return {destroy(){if(dead)return;dead=true;scene?.persist();lifetime.abort();stopScene();audio.dispose();root.remove();}};
}
