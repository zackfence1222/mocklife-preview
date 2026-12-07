import {activityPreviewFor,activityCameraRequest,previewMediaPath} from './activity-preview-model.mjs?build=khumbu-field-30';
import {mountPanoramaView} from './panorama-view.mjs?build=v21.2-20261105-route-stories';
import {placeReferenceImage} from './atlas-ui.mjs?build=khumbu-field-30';
import {guideTeaser,guideBody,storyMarkup} from './field-guide.mjs?build=khumbu-field-30';
import {activityPresentationProgress} from './activity-preview-progress.mjs?build=khumbu-field-30';
import {photoStartWidth,photoTones} from './photo-art-direction.mjs?build=khumbu-field-30';
import observations from './place-observations.mjs';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const symbols={space:'m12 2 9 5v10l-9 5-9-5V7l9-5Zm-9 5 9 5 9-5m-9 5v10',back:'m15 5-7 7 7 7',close:'m6 6 12 12M6 18 18 6',eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',terrain:'m2 19 7-13 4 6 3-5 6 12H2Z',photo:'M3 4h18v16H3V4Zm0 12 6-6 5 5 3-3 4 4',book:'M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3V4Zm9 2v15',plus:'M12 5v14M5 12h14',minus:'M5 12h14'};
const icon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${`<path d="${symbols[name]}"/>`}</svg>`;
const link=(url,label)=>`<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)}</a>`;
const sourceLabel=url=>{try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '本项目来源记录';}};

function chapterMarkup(chapter){
 return `<section class="ap-reading-section"><h3>${escape(chapter.title)}</h3>${chapter.paragraphs.map(p=>`<p>${escape(p)}</p>`).join('')}${chapter.facts.length?`<dl>${chapter.facts.map(f=>`<div><dt>${escape(f.label)}</dt><dd>${escape(f.value)}${f.unit?' '+escape(f.unit):''}</dd></div>`).join('')}</dl>`:''}${chapter.contour?`<figure><img src="${escape(chapter.contour.imageUrl)}" alt="${escape(chapter.contour.caption)}" loading="lazy"><figcaption>${escape(chapter.contour.caption)} · 等高距 ${chapter.contour.intervalMetres} m · ${escape(chapter.contour.verticalDatum)} ${link(chapter.contour.sourceUrl,'图源')}</figcaption></figure>`:''}${chapter.links.map(item=>link(item.url,item.label)).join('')}${chapter.sourceUrls.map(url=>link(url,`资料来源 · ${sourceLabel(url)}`)).join('')}</section>`;
}

function readingMarkup(preview,guide){
 const focus=preview.focuses[0],media=preview.media;
 const observation=observations[preview.id];
 return `<header class="ap-reading-header"><button type="button" data-preview-action="close-panel" aria-label="返回当前观察镜头">${icon('back')}<span>返回观察</span></button><h2>地点资料</h2></header>
 <div class="ap-reading-body">${guide?storyMarkup(preview,guide)+'<details class="fg-extra"><summary>更多图集与资料来源</summary>':'<h3 class="ap-reading-place">'+escape(preview.name)+'</h3>'}
 ${observation?'<section class="ap-reading-section"><p>'+escape(observation.text)+'</p>'+link(observation.source.url,observation.source.name)+'</section>':''}
 ${preview.chapters.map(chapterMarkup).join('')}
 <section class="ap-reading-section"><h3>本次可观察的范围</h3><p>${escape(preview.boundary)}</p></section>
 <section class="ap-reading-section"><h3>位置与资料边界</h3><dl><div><dt>地理参照</dt><dd>${escape(focus.label)}</dd></div><div><dt>坐标</dt><dd>${focus.lat}°, ${focus.lon}° · WGS84</dd></div></dl><p>坐标保留目录原精度，不代表入口、落脚点或通行范围。未核准的路线、补给和朝向不补画；资料中的活动设想不等于已开放玩法。</p></section>
 ${media?`<section class="ap-reading-section"><h3>${media.origin==='scan-render'?'扫描与作者':'实景影像'}</h3><p>${escape(media.subject)}${media.captureDate?' · '+escape(media.captureDate):' · 拍摄日期未在本项目核准'}。${media.origin==='scan-render'?'此图是作者从实景扫描生成的单帧封面，可以拖动放大查看。':media.kind==='panorama'?'完整360°历史全景，可在一个固定拍摄点转向环视；初始观看方向仅为展示选择，未经地理朝向核准。':'单张历史照片，可拖动裁切与放大查看；'}不提供三维位移，也不代表现在的场地布局或天气。</p><p>${escape(media.author)} · ${link(media.licenseUrl,media.license)}</p>${link(media.sourceUrl,media.origin==='scan-render'?'在 SuperSplat 查看作者的三维实景 ↗':'原始影像与作者')}${link(media.provenanceUrl,'处理与来源记录')}${preview.panoramaStill?link('./assets/activity-preview/panorama-stills/sources.json','固定观察视角的来源与投影'):''}</section>`:''}
 ${preview.imagery?`<section class="ap-reading-section"><h3>局部航空影像</h3><p>靠近时可查看 ${escape(preview.imagery.source)} 的历史航空影像，覆盖边缘与全球底图融合。</p><p>${escape(preview.imagery.license)}</p>${link(preview.imagery.provenanceUrl,'覆盖范围与来源记录')}</section>`:''}
 ${preview.atlas?`<section class="ap-reading-section"><h3>区域卫星图</h3><p>${preview.atlas.source==='nasa2004'?'NASA Blue Marble · 2004年7月区域影像':`EOX · Copernicus Sentinel · ${preview.atlas.source==='eox2024'?'2024':'2016'}年历史影像`}，北向上。地图标记显示目录坐标。</p>${link('./assets/place-atlases/sources.json','区域图范围、影像许可与来源记录')}</section>`:''}
 <section class="ap-reading-section"><h3>拓展阅读与来源</h3>${link('./assets/editorial-covers/sources.html','地点实景 · 摄影署名与许可')}${link('./assets/destination-thumbnails/sources.html','地点参考图 · 摄影与底图来源')}${preview.sourceUrls.length?preview.sourceUrls.map(url=>link(url,sourceLabel(url))).join(''):'<p>这个旧目录点暂未附独立地点资料来源；地理锚点与精度边界仍按目录记录。</p>'}${link('https://cloudless.eox.at/documentation/faq','历史卫星底图 · EOX')}${link('https://github.com/tilezen/joerd/blob/master/docs/attribution.md','地形高程来源 · Mapzen/Terrarium')}</section>${guide?'</details>':''}</div>`;
}

function sceneEntry(preview) {
 if(preview.id==='everest')return '';
 if(preview.media?.origin==='scan-render' && preview.media.sourceUrl)
  return `<a class="ap-entry ap-entry-scan" href="${escape(preview.media.sourceUrl)}" target="_blank" rel="noopener noreferrer" aria-label="打开作者的局部三维实景，新窗口">${icon('space')}<span>看局部实景</span><span aria-hidden="true">↗</span></a>`;
 return `<button type="button" class="ap-entry" disabled aria-label="虚拟场景暂未开放">${icon('space')}<span>虚拟场景 · 暂未开放</span></button>`;
}
function previewMarkup(preview,guide,exitLabel='返回世界'){
 const id=`ap-panel-${preview.id.replace(/[^a-zA-Z0-9_-]/g,'-')}`;
 const observation=observations[preview.id];
 const teaser=guide?guideTeaser(preview,guide,observation?.text):observation?`<button type="button" class="fg-teaser fg-local-note" data-preview-action="reading"><span class="fg-teaser-title"><strong>${escape(observation.text)}</strong><i aria-hidden="true">↗</i></span></button>`:'';
 return `<section class="activity-preview" data-preview-place="${escape(preview.id)}" data-has-guide="${!!guide}" data-activity="${escape(preview.activity)}" data-cover-origin="${escape(preview.media?.origin||'')}" data-mode="scene" data-panel="none" aria-label="${escape(preview.name)}互动观察">
  ${placeReferenceImage(preview)}
  <div class="ap-photo-surface" hidden tabindex="0" aria-label="影像，可拖动及缩放">${preview.atlas?'<span class="ap-map-pin" hidden aria-hidden="true"></span>':''}</div>
  <header class="ap-header"><button type="button" class="ap-back ap-glass" data-preview-action="exit" aria-label="${escape(exitLabel)}">${icon('back')}</button><div class="ap-title"><h1>${escape(preview.name)}</h1><p>${escape(preview.subject)}</p></div></header>
  <p class="ap-photo-identity" hidden>实景影像 · 单张照片</p><p class="ap-scene-hint" hidden>拖动观察 · 双指缩放</p>
  <div class="ap-status ap-glass" role="status" aria-live="polite" hidden><p class="ap-status-copy"></p><button type="button" data-preview-action="retry-geography" hidden>重新走近</button></div>
  <footer class="ap-place-foot">${teaser}${sceneEntry(preview)}</footer>
  <button type="button" class="ap-observe ap-glass" data-preview-action="views" aria-expanded="false" aria-controls="${id}">${icon('eye')}<span>观察</span></button>
  <div class="ap-shield" data-preview-dismiss hidden></div>
  <section class="ap-panel ap-glass" id="${id}" hidden aria-label="观察选项">
   <div class="ap-view-options"><div class="ap-panel-heading"><span>观察这里</span><button type="button" data-preview-action="close-panel" aria-label="收起观察选项">${icon('close')}</button></div>
    <div class="ap-view-choices">${preview.views.map(view=>`<button type="button" data-preview-view="${view.id}" aria-pressed="${view.id==='primary'}">${icon('terrain')}<span>${escape(view.label)}</span></button>`).join('')}${preview.atlas?`<button type="button" data-preview-action="atlas" aria-pressed="false">${icon('terrain')}<span>区域卫星图</span></button>`:''}${preview.media?`<button type="button" data-preview-action="${preview.media.kind==='panorama'?'panorama':'photo'}" aria-pressed="false">${icon('photo')}<span>${escape(preview.media.label)}</span></button>`:''}</div>
    ${preview.focuses.length>1?`<details class="ap-focus-options"><summary>其他观察点</summary>${preview.focuses.map(point=>`<button type="button" data-preview-focus="${escape(point.id)}">${escape(point.label)}</button>`).join('')}</details>`:''}
    <div class="ap-photo-options" hidden><button type="button" data-preview-action="zoom-out" aria-label="缩小图像">${icon('minus')}</button><button type="button" data-preview-action="photo-reset">复位图像</button><button type="button" data-preview-action="zoom-in" aria-label="放大图像">${icon('plus')}</button></div>
    <button type="button" class="ap-return-geography" data-preview-action="geography" hidden>${icon('terrain')}<span>返回当前地理观察</span></button>
    <button type="button" class="ap-reading-trigger" data-preview-action="reading">${icon('book')}<span>地点资料与拓展阅读</span><span aria-hidden="true">›</span></button>
   </div>${guide?'<div class="fg-panel" hidden><header class="ap-reading-header"><button type="button" data-preview-action="close-panel" aria-label="收起图解">'+icon('back')+'返回实景</button></header><div class="fg-scroll">'+guideBody(preview,guide)+'</div></div>':''}<div class="ap-reading" hidden>${readingMarkup(preview,guide)}</div>
  </section></section>`;
}

export function renderActivityPreview(place,options={}){
 return previewMarkup(activityPreviewFor(place,options),options.guide);
}
// The Everest route already owns its scene and modal. Reuse these normalized
// chapters there without mounting a second preview or moving its camera.
export function renderPlaceChapters(place,reading,guide){
 const preview=activityPreviewFor(place,{reading});
 return `<div class="place-reading">${guide?storyMarkup(preview,guide):''}${guide?'<details class="fg-extra"><summary>等高线、线路与原始资料</summary>':''}${preview.chapters.map(chapterMarkup).join('')}${guide?'</details>':''}</div>`;
}

/**
 * Transparent UI above the existing continuous scene. Owns only DOM/listeners,
 * one cancellable camera request, optional Image loading and a ResizeObserver.
 * onCameraRequest(request,{signal}) resolves {accepted,reason?,settled?} or bool;
 * acceptance is not imagery readiness or camera completion. Feed onView.view to
 * setSceneView and optionally provide getSceneView for one-shot resume checks.
 * Pauses/media preserve the intent and signal; a paused-before-acceptance result
 * retries only when geography resumes. Accepted tweens/arrived views never re-fly.
 * No simulation/save/unlock state; no polling or private tile-level readiness.
 */
export function mountActivityPreview(host,{place,onExit,exitLabel='返回世界',onCameraRequest,onSceneVisibilityChange,onState,getSceneView,sceneElement,reading,guide,autoFocus=true,loadStyles=true,preferStill=false,panoramaRenderer=mountPanoramaView}={}){
 if(!host||typeof onExit!=='function'||typeof onCameraRequest!=='function')throw new TypeError('地点预览需要容器、返回和相机请求接口');
 const doc=host.ownerDocument||document,preview=activityPreviewFor(place,{reading});
 if(loadStyles){const href=new URL('./activity-preview.css?build=field-stories-55',import.meta.url).href;if(!doc.querySelector(`link[href="${href}"]`)){const css=doc.createElement('link');css.rel='stylesheet';css.href=href;doc.head.append(css);}}
 host.innerHTML=previewMarkup(preview,guide,exitLabel);
 const root=host.querySelector('.activity-preview'),query=s=>root.querySelector(s),photo=query('.ap-photo-surface'),panel=query('.ap-panel'),shield=query('.ap-shield'),observe=query('.ap-observe'),hint=query('.ap-scene-hint'),status=query('.ap-status'),identity=query('.ap-photo-identity');
 const listeners=[],pointers=new Map(),statusCopy=query('.ap-status-copy')||status,retryButton=query('[data-preview-action="retry-geography"]');
 let destroyed=false,paused=false,panelName='none',mode='scene',viewId='primary',focusId=preview.focuses[0].id,requestSerial=0,cameraAbort=null,imageAbort=null,image=null,panorama=null,returnFocus=null,sceneStatus='idle',hintDismissed=false,scale=1,panX=0,panY=0,pinch=null;
 let readingParent='none';
 let pendingMediaKind=null,interruptedMediaKind=null,failedMedia=null,mediaAttempt=0;
 let photoPlaced=false,geoIntent=null,lastView=null,engineState='idle',mediaLoading=false,lastActive=null,resumeEpoch=0;
 const snapshot=()=>({placeId:preview.id,activity:preview.activity,mode,panel:panelName,viewId,focusId,status:sceneStatus,failedMedia,paused,destroyed,mediaLoading,geographicIntent:geoIntent?{placeId:geoIntent.placeId,viewId:geoIntent.viewId,focusId:geoIntent.focusId,phase:geoIntent.phase,accepted:geoIntent.accepted,arrived:geoIntent.arrived,inFlight:geoIntent.inFlight}:null,mediaId:mode==='atlas'?preview.id:mode!=='scene'?preview.media?.id:null});
 const emit=()=>onState?.(snapshot());
 const listen=(node,type,fn,options)=>{if(!node)return;node.addEventListener(type,fn,options);listeners.push(()=>node.removeEventListener(type,fn,options));};
 const flatImage=()=>mode==='photo'||mode==='atlas';
 const geographyActive=()=>!destroyed&&!paused&&!mediaLoading&&!failedMedia&&mode==='scene'&&panelName!=='reading'&&panelName!=='guide';
 const visibility=reason=>{const active=geographyActive();if(active&&lastActive===false)resumeEpoch++;lastActive=active;onSceneVisibilityChange?.({placeId:preview.id,active,reason});if(active)queueMicrotask(resumeGeographyIntent);};
 function syncPanorama(){if(paused||panelName!=='none')panorama?.pause();else panorama?.resume();}
 function selectedViews(){for(const button of root.querySelectorAll('[data-preview-view]'))button.setAttribute('aria-pressed',String(mode==='scene'&&button.dataset.previewView===viewId));query('[data-preview-action="photo"]')?.setAttribute('aria-pressed',String(mode==='photo'));query('[data-preview-action="panorama"]')?.setAttribute('aria-pressed',String(mode==='panorama'));query('[data-preview-action="atlas"]')?.setAttribute('aria-pressed',String(mode==='atlas'));}
 function message(text='',retry=false){statusCopy.textContent=text;status.hidden=!text;if(retryButton){retryButton.hidden=!retry;retryButton.textContent=failedMedia?'重新载入影像':'重新走近';}}
 function readSceneView(){try{const view=getSceneView?.();if(view)lastView=view;}catch{}return lastView;}
 function updateGeographyProgress(){
  if(destroyed||mediaLoading||failedMedia)return;
  const progress=activityPresentationProgress(lastView,geoIntent,{engineState,baselineFailures:geoIntent?.baselineFailures});
  const reference=query('.ap-reference');
  if(reference){
   if(engineState==='error'||geoIntent?.phase==='failed')reference.hidden=false;
   else if(progress.arrived&&lastView?.presentationProgress?.surfacePresented===true&&lastView.presentationProgress.camera?.posePresented&&lastView.presentationProgress.tilesLoaded&&engineState!=='degraded')reference.hidden=true;
  }
  if(progress.arrived&&geoIntent){geoIntent.arrived=true;geoIntent.phase='arrived';}
  sceneStatus=progress.state;root.dataset.geographicProgress=sceneStatus;
  if(mode==='scene'&&!mediaLoading){message(progress.message,progress.retry);hint.hidden=hintDismissed||sceneStatus!=='settled-geographic-reference';}
 }
 function resumeGeographyIntent(){
  if(!geographyActive()||!geoIntent||geoIntent.inFlight)return;
  readSceneView();
  if(geoIntent.phase==='pending'&&geoIntent.attemptEpoch<resumeEpoch){runCameraIntent(geoIntent);return;}
  updateGeographyProgress();emit();
 }
 function releasePointers(){for(const id of pointers.keys()){try{photo.releasePointerCapture(id);}catch{}}pointers.clear();pinch=null;}
 function closePanel({restoreFocus=true}={}){
  if(destroyed)return;panelName='none';root.dataset.panel='none';panel.hidden=shield.hidden=true;panel.removeAttribute('role');panel.removeAttribute('aria-modal');observe.setAttribute('aria-expanded','false');
  if(restoreFocus){const target=returnFocus?.isConnected!==false&&(!returnFocus?.getClientRects||returnFocus.getClientRects().length)?returnFocus:observe;target?.focus?.({preventScroll:true});}syncPanorama();visibility('close-reading');emit();
 }
 function showPanel(name){
  if(destroyed||paused)return;if(name==='reading')readingParent=panelName;if(panelName==='none')returnFocus=root.contains(doc.activeElement)?doc.activeElement:observe;releasePointers();panelName=name;root.dataset.panel=name;panel.hidden=shield.hidden=false;
  const guidePanel=query('.fg-panel');if(guidePanel)guidePanel.hidden=name!=='guide';
  query('.ap-view-options').hidden=name!=='views';query('.ap-reading').hidden=name!=='reading';query('.ap-photo-options').hidden=!flatImage();
  query('.ap-return-geography').hidden=mode==='scene'||!geoIntent;syncPanorama();
  if(name==='reading'){const body=query('.ap-reading-body');if(body)body.scrollTop=0;const back=query('.ap-reading .ap-reading-header button');if(back){const label=readingParent==='guide'?'返回图解':'返回观察';back.setAttribute('aria-label',label);const span=back.querySelector('span');if(span)span.textContent=label;}}
  observe.setAttribute('aria-expanded','true');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');visibility(name==='reading'?'reading':'observe-options');
  panel.setAttribute('aria-label',name==='reading'?'地点资料与拓展阅读':name==='guide'?'地点图解':'观察选项');
  query(name==='reading'?'.ap-reading button':name==='guide'?'.fg-panel button':'.ap-view-options button')?.focus({preventScroll:true});emit();
 }
 function noteInteraction(){if(destroyed)return;hintDismissed=true;hint.hidden=true;}
 function clearImage(){imageAbort?.abort();imageAbort=null;releasePointers();panorama?.destroy();panorama=null;if(image){image.removeAttribute('src');image.remove();image=null;}photo.hidden=identity.hidden=true;scale=1;panX=panY=0;photoPlaced=false;}
 function showScene(){const ref=query('.ap-reference');if(ref)ref.hidden=false;failedMedia=null;delete root.dataset.mediaStatus;clearImage();mediaLoading=false;mode='scene';root.dataset.mode=mode;query('.ap-back').setAttribute('aria-label',exitLabel);query('.ap-title p').textContent=preview.subject;hint.textContent='拖动观察 · 双指缩放';hint.hidden=true;selectedViews();visibility('geography');readSceneView();updateGeographyProgress();}
 async function focus(nextView=viewId,nextFocus=focusId,{preservePanel=false}={}){
  if(destroyed||paused)return {accepted:false,reason:'inactive'};
  let request;try{request=activityCameraRequest(preview,{viewId:nextView,focusId:nextFocus});}catch(error){message(error.message);return {accepted:false,reason:'invalid-focus'};}
  cameraAbort?.abort();const abort=new AbortController(),serial=++requestSerial;cameraAbort=abort;readSceneView();
  geoIntent={placeId:preview.id,viewId:nextView,focusId:nextFocus,focus:{...request.focus},camera:{...request.camera},request,abort,serial,phase:'requested',accepted:false,arrived:false,inFlight:true,attemptEpoch:resumeEpoch,baselineFailures:{terrain:lastView?.sourceStats?.failed||0,imagery:lastView?.imageryErrors||0}};
  showScene();if(!preservePanel)closePanel({restoreFocus:false});return runCameraIntent(geoIntent);
 }
 async function runCameraIntent(intent){
  const {abort,serial,request}=intent;
  if(destroyed||geoIntent!==intent||abort.signal.aborted)return {accepted:false,reason:'cancelled'};
  intent.inFlight=true;intent.attemptEpoch=resumeEpoch;intent.phase='requested';sceneStatus='moving';if(mode==='scene'&&!mediaLoading)message('正在走近这里…');emit();
  try{
   const result=await onCameraRequest(request,{signal:abort.signal});
   if(destroyed||abort.signal.aborted||serial!==requestSerial||geoIntent!==intent)return {accepted:false,reason:'cancelled'};
   intent.inFlight=false;
   const accepted=result===true||result?.accepted===true;
   if(!accepted){
    if(!geographyActive()||['paused-before-acceptance','inactive'].includes(result?.reason)){intent.phase='pending';intent.pending=true;updateGeographyProgress();emit();if(geographyActive()&&intent.attemptEpoch<resumeEpoch)queueMicrotask(resumeGeographyIntent);return {accepted:false,reason:'suspended',pending:true};}
    intent.phase='failed';updateGeographyProgress();sceneStatus='failure';if(mode==='scene')message(result?.message||'这个视角暂时无法展开，可重试走近。',true);hint.hidden=true;emit();return {accepted:false,reason:result?.reason||'camera-unavailable'};
   }
   viewId=intent.viewId;focusId=intent.focusId;intent.accepted=true;intent.pending=false;intent.phase='accepted';if(Number.isFinite(result?.targetRange))intent.camera.range=result.targetRange;
   readSceneView();updateGeographyProgress();selectedViews();
   emit();return {accepted:true,settled:result?.settled===true};
  }catch(error){if(destroyed||abort.signal.aborted||serial!==requestSerial)return {accepted:false,reason:'cancelled'};intent.inFlight=false;intent.phase='failed';updateGeographyProgress();sceneStatus='failure';if(mode==='scene')message('场景暂未展开，可重试走近。',true);hint.hidden=true;emit();return {accepted:false,reason:'camera-error'};}
  finally{if(cameraAbort===abort&&abort.signal.aborted)cameraAbort=null;}
 }
 function layoutImage(){
  if(!image||!flatImage())return;const box=photo.getBoundingClientRect();if(!box.width||!box.height)return;
  const ratio=(image.naturalWidth||1)/(image.naturalHeight||1);
  const width=mode==='photo'?photoStartWidth(preview.id,preview.activity,ratio,box.width,box.height):Math.max(box.width,box.height*ratio),height=width/ratio;
  const mounted=mode==='photo'&&height*scale<box.height*.93;
  photo.dataset.mounted=mounted?'yes':'no';
  photo.style.backgroundImage=mounted?image._edgeTones||'none':'none';
  const maxX=Math.max(0,(width*scale-box.width)/2),maxY=Math.max(0,(height*scale-box.height)/2);
  if(mode==='photo'&&!photoPlaced){
   const media=preview.media,focus=media?.heroFocus;
   if(focus){
    panX=(.5-focus.x)*width;panY=(.5-focus.y)*height;
   }else if(media?.position){
    const [x,y]=media.position.split(' ').map(parseFloat);
    if(Number.isFinite(x)&&Number.isFinite(y)){panX=(1-2*x/100)*maxX;panY=(1-2*y/100)*maxY;}
   }
   photoPlaced=true;
  }
  panX=clamp(panX,-maxX,maxX);panY=clamp(panY,-maxY,maxY);
  image.style.width=`${width}px`;image.style.height=`${height}px`;image.style.transform=`translate(-50%,-50%) translate(${panX}px,${panY}px) scale(${scale})`;
  if(mode==='atlas'){
   const pin=query('.ap-map-pin'),atlas=preview.atlas;
   if(pin){
    const offsetX=(atlas.anchorX/atlas.width-.5)*width*scale+panX;
    const offsetY=(atlas.anchorY/atlas.height-.5)*height*scale+panY;
    pin.style.transform=`translate(-50%,-50%) translate(${offsetX}px,${offsetY}px)`;
   }
  }
 }
 function maxZoom(){if(mode!=='atlas')return 2.5;
  const {width,height}=photo.getBoundingClientRect(),atlas=preview.atlas;
  return Math.max(1,Math.min(2,atlas.height/(height||1),atlas.width/(width||1)));
 }
 function zoom(value){scale=clamp(value,1,maxZoom());layoutImage();}
 function mediaFailed(kind){
  failedMedia=kind;mediaLoading=false;imageAbort=null;sceneStatus='media-error';root.dataset.mediaStatus='error';hint.hidden=true;
  message(kind==='atlas'?'区域影像暂未载入。':'地点影像暂未载入。',true);visibility('media-failed');emit();
 }
 function retryMedia(){if(!failedMedia||mediaLoading||paused||destroyed)return;mediaAttempt++;openMedia(failedMedia,{dismissMenu:false});}
 listen(doc.defaultView,'online',retryMedia);
 async function openMedia(kind,{dismissMenu=true}={}){
  if(destroyed||paused)return false;
  const atlas=kind==='atlas'?preview.atlas:null;
  const still=kind==='still'?preview.panoramaStill:null;
  const item=atlas||still||preview.media;
  if(!item||(!atlas&&!still&&kind!==item.kind))return false;
  // A deliberate view selection closes its menu immediately. Image completion
  // must preserve any reading or observation panel opened while it was loading.
  if(dismissMenu&&panelName==='views')closePanel({restoreFocus:false});
  imageAbort?.abort();const abort=new AbortController();imageAbort=abort;pendingMediaKind=kind;mediaLoading=true;root.dataset.mediaStatus='loading';visibility('media-loading');const candidate=doc.createElement('img');candidate.alt=atlas?`${preview.name} · 北向上区域卫星图`:item.subject;candidate.draggable=false;candidate.decoding='async';message(atlas?'正在展开区域卫星图…':'正在展开实景影像…');
  const loaded=await new Promise(resolve=>{
   const finish=ok=>{candidate.removeEventListener('load',load);candidate.removeEventListener('error',error);abort.signal.removeEventListener('abort',cancel);resolve(ok);};
   const load=()=>finish(true),error=()=>finish(false),cancel=()=>{candidate.removeAttribute('src');finish(false);};
   candidate.addEventListener('load',load,{once:true});candidate.addEventListener('error',error,{once:true});abort.signal.addEventListener('abort',cancel,{once:true});const url=new URL(previewMediaPath(item),import.meta.url);if(mediaAttempt)url.searchParams.set('reload',String(mediaAttempt));candidate.src=url.href;
  });
  if(loaded&&kind!=='panorama'&&typeof candidate.decode==='function'){
   try{await candidate.decode();}catch{/* Some WebKit decoders can display a loaded image without decode(). */}
  }
  if(destroyed||paused||abort.signal.aborted||imageAbort!==abort){candidate.removeAttribute('src');if(imageAbort===abort){imageAbort=null;mediaLoading=false;visibility('media-cancelled');}return false;}
  if(!loaded){candidate.removeAttribute('src');mediaFailed(kind);return false;}
  let nextPanorama=null;
  if(kind==='panorama'){
   try{nextPanorama=await panoramaRenderer(photo,{image:candidate,signal:abort.signal,onError:message,label:`${preview.media.subject}${preview.media.captureDate?' · '+preview.media.captureDate:''}`} );}
   catch(error){if(imageAbort===abort&&!destroyed&&!paused&&!abort.signal.aborted)mediaFailed(kind);candidate.removeAttribute('src');return false;}
   if(!nextPanorama||destroyed||paused||abort.signal.aborted||imageAbort!==abort){nextPanorama?.destroy();candidate.removeAttribute('src');if(imageAbort===abort){imageAbort=null;mediaLoading=false;visibility('media-cancelled');}return false;}
  }
  imageAbort=null;clearImage();mediaLoading=false;failedMedia=null;root.dataset.mediaStatus='ready';sceneStatus='media-ready';image=candidate;panorama=nextPanorama;if(!panorama)photo.append(image);mode=atlas?'atlas':panorama?'panorama':'photo';root.dataset.mode=mode;photo.hidden=identity.hidden=false;
  image._edgeTones=mode==='photo'?photoTones(image):null;
  const reference=query('.ap-reference');if(reference){reference.hidden=true;const thumb=reference.querySelector('img');if(mode==='photo'&&thumb&&thumb.complete&&!thumb.naturalWidth)thumb.src=candidate.currentSrc||candidate.src;}
  const pin=query('.ap-map-pin');if(pin)pin.hidden=!atlas;
  identity.hidden=!!atlas||preview.media?.origin==='scan-render';
  identity.textContent=atlas?'':`${item.captureDate?item.captureDate.slice(0,4)+' · ':''}${panorama?'360°固定拍摄点':'单张实景影像'}`;
  query('.ap-back').setAttribute('aria-label',geoIntent?'返回当前地理观察':exitLabel);
  const caption=atlas?(atlas.source==='nasa2004'?'区域位置 · NASA 历史影像':'区域卫星图 · 北向上'):still?'历史全景 · 固定视角':item.origin==='editorial'?item.label:item.origin==='scan-render'?'实景扫描封面':panorama?'360环视 · 历史实景':'历史实景';
  query('.ap-title p').textContent=caption;
  photo.setAttribute('aria-label',`${preview.name} · ${caption}，可拖动及缩放`);
  hint.textContent=atlas?'拖动地图 · 双指缩放':panorama?'拖动环视 · 双指缩放':'拖动查看 · 双指放大';hint.hidden=hintDismissed;
  query('.ap-photo-options').hidden=!flatImage();
  query('.ap-return-geography').hidden=!geoIntent;
  message('');layoutImage();panorama?.resize();selectedViews();syncPanorama();visibility(mode);
  if(panelName==='none'){if(panorama)panorama.focus();else photo.focus({preventScroll:true});}
  emit();return true;
 }
 function action(name){
  if(name==='exit'){if(mode!=='scene'&&geoIntent){showScene();closePanel();emit();}else onExit({placeId:preview.id});return;}
  if(name==='close-panel'){if(panelName==='reading'&&readingParent==='guide')showPanel('guide');else closePanel();return;}
  if(name==='guide'&&guide){showPanel('guide');return;}
  if(name==='views'){if(panelName==='views')closePanel();else showPanel('views');return;}
  if(name==='reading'){showPanel('reading');return;}
  if(name==='atlas'){openMedia('atlas');return;}
  if(name==='photo'){openMedia('photograph');return;}
  if(name==='panorama'){openMedia('panorama');return;}
  if(name==='geography'){showScene();closePanel();emit();return;}
  if(name==='retry-geography'){if(failedMedia){retryMedia();return;}focus(geoIntent?.viewId||viewId,geoIntent?.focusId||focusId);return;}
  if(name==='zoom-in')zoom(scale*1.25);
  if(name==='zoom-out')zoom(scale/1.25);
  if(name==='photo-reset'){scale=1;panX=panY=0;layoutImage();}
 }
 listen(root,'click',event=>{
  if(event.target.closest('[data-preview-dismiss]')){closePanel();return;}
  const button=event.target.closest('button');if(!button||!root.contains(button))return;
  if(button.dataset.previewView){focus(button.dataset.previewView,focusId);return;}
  if(button.dataset.previewFocus){focus('primary',button.dataset.previewFocus);return;}
  if(button.dataset.previewAction)action(button.dataset.previewAction);
 });
 listen(root,'keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();if(panelName!=='none')action('close-panel');else if(mode!=='scene'&&geoIntent){showScene();emit();}else onExit({placeId:preview.id});return;}
  if(panelName!=='none'&&event.key==='Tab'){
   const controls=[...panel.querySelectorAll('button,a[href],summary')].filter(node=>!node.disabled&&(!node.getClientRects||node.getClientRects().length));
   if(controls.length){event.preventDefault();const index=controls.indexOf(doc.activeElement),next=(index+(event.shiftKey?-1:1)+controls.length)%controls.length;controls[next].focus();}return;
  }
  if(flatImage()&&panelName==='none'&&event.target===photo){if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(event.key))event.preventDefault();if(event.key==='ArrowLeft')panX+=45;if(event.key==='ArrowRight')panX-=45;if(event.key==='ArrowUp')panY+=45;if(event.key==='ArrowDown')panY-=45;if(event.key==='+')zoom(scale*1.2);if(event.key==='-')zoom(scale/1.2);layoutImage();}
 });
 listen(sceneElement,'pointerdown',noteInteraction,{passive:true});
 listen(photo,'pointerdown',event=>{if(paused||!flatImage()||panelName!=='none')return;pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});photo.setPointerCapture?.(event.pointerId);noteInteraction();if(pointers.size===2){const [a,b]=[...pointers.values()];pinch={distance:Math.hypot(a.x-b.x,a.y-b.y),scale};}});
 listen(photo,'pointermove',event=>{const previous=pointers.get(event.pointerId);if(!previous)return;pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});if(pointers.size===1){panX+=event.clientX-previous.x;panY+=event.clientY-previous.y;}else if(pointers.size===2&&pinch){const [a,b]=[...pointers.values()];scale=clamp(pinch.scale*Math.hypot(a.x-b.x,a.y-b.y)/Math.max(1,pinch.distance),1,maxZoom());}layoutImage();});
 const release=event=>{pointers.delete(event.pointerId);pinch=null;try{photo.releasePointerCapture(event.pointerId);}catch{}};
 listen(photo,'pointerup',release);listen(photo,'pointercancel',release);
 listen(photo,'wheel',event=>{if(!flatImage()||paused)return;event.preventDefault();zoom(scale*Math.exp(-event.deltaY*.001));noteInteraction();},{passive:false});
 const resize=typeof ResizeObserver==='function'?new ResizeObserver(()=>{layoutImage();panorama?.resize();}):null;resize?.observe(root);
 const controller={
  async openInitialView(){
   const kind=preferStill&&preview.panoramaStill?'still':preview.media?.kind||(preview.atlas?'atlas':null);
   if(!kind)return focus();
   let loading=openMedia(kind,{dismissMenu:false}),request=imageAbort,loaded=await loading;
   const needsFallback=()=>!loaded&&request&&!request.signal.aborted&&!destroyed&&!paused&&!geoIntent&&!imageAbort;
   if(kind==='panorama'&&needsFallback()&&preview.panoramaStill){
    loading=openMedia('still',{dismissMenu:false});request=imageAbort;loaded=await loading;
   }
   // Keep recovery bound to the requested view; only explicit terrain input moves the camera.
   return loaded;
  },
  focus,showPhotograph:()=>openMedia('photograph'),showPanorama:()=>openMedia('panorama'),showGeography(){if(destroyed||paused)return false;showScene();closePanel();emit();return true;},openReading:()=>showPanel('reading'),showViews:()=>showPanel('views'),closePanel,noteInteraction,getState:snapshot,
  setSceneState(info={}){if(destroyed)return;if(info.state)engineState=info.state;readSceneView();updateGeographyProgress();emit();},
  setSceneView(info={}){if(destroyed)return;lastView=info.view||info;updateGeographyProgress();emit();},
  pause(){if(destroyed||paused)return;paused=true;if(imageAbort){interruptedMediaKind=pendingMediaKind;imageAbort.abort();imageAbort=null;mediaLoading=false;}releasePointers();panorama?.pause();root.dataset.paused='true';visibility('pause');emit();},
  resume(){
   if(destroyed||!paused)return;paused=false;root.dataset.paused='false';syncPanorama();
   const kind=interruptedMediaKind;interruptedMediaKind=null;
   if(kind)openMedia(kind,{dismissMenu:false});else if(failedMedia&&doc.defaultView?.navigator?.onLine)retryMedia();
   visibility('resume');emit();
  },
  destroy(){if(destroyed)return;destroyed=true;requestSerial++;cameraAbort?.abort();imageAbort?.abort();clearImage();resize?.disconnect();listeners.splice(0).forEach(remove=>remove());root.remove();visibility('destroy');emit();},
 };
 controller.ready=autoFocus?controller.openInitialView():Promise.resolve({accepted:false,reason:'not-requested'});return controller;
}
