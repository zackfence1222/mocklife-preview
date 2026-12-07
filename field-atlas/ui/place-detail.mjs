import {arrangeDiptych} from '../design/global-editorial.mjs';
// The detail owns selection, camera and media. The application owns navigation and the expedition.
import {mountPlaceMap} from '../maps/place-map.mjs';
import {mountSceneComparison} from './scene-comparison.mjs';
import {bindPhotoZoom} from './photo-zoom.mjs';
import {filmForPlace, openPlaceFilm} from './place-film.mjs?build=place-media-70';

const styleUrl=document.getElementById('place-detail-style-hint')?.href
  || new URL('./place-detail.css?build=interaction-73',import.meta.url).href;
let styleReady;
let failedStyleLoads=0;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
 back:'M14 5l-7 7 7 7',arrow:'M4 12h15m-7-7 7 7-7 7',up:'M7 17 18 6M8 6h10v10',
 pin:'M19 10c0 5.2-7 11-7 11S5 15.2 5 10a7 7 0 1 1 14 0z M14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
 map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15m6-12v15',
 mountain:'m2 18 7-12 5 8 2-3 6 7zm4-7 3 1 2-2',
 explore:'M3 18V7l9-4 9 4v11l-9 4z M3 7l9 4 9-4m-9 4v11',
 photo:'M3 6h5l1.5-2h5L16 6h5v13H3z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0z',
 close:'m6 6 12 12M18 6 6 18', play:'m8 5 11 7-11 7z',credit:'M5 4h13v16H5z M8 8h7m-7 4h7m-7 4h4',
 plus:'M12 5v14M5 12h14',chevron:'m9 6 6 6-6 6',reload:'M20 7v5h-5m4.6-.6a7.6 7.6 0 1 0-2.3 6.2',waves:'M2 8q3-3 5 0t5 0 5 0 5 0M2 14q3-3 5 0t5 0 5 0 5 0',
 court:'M2 5h20v14H2z M2 8h20M2 16h20M6 8v8m12-8v8m-12-4h12M12 3v18',frame:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 route:'M4 17c4 5 5-8 10-5s8-3 4-5 M6 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',archive:'M3 7h18M5 7v13h14V7M3 4h18v3H3zm6 7h6',
};
export const detailIcon=(key,size=20)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[key]||paths.pin)+'"/></svg>';
function safeUrl(value,base){if(!value)return '';try{const u=new URL(value,base);return ['https:','http:'].includes(u.protocol)||u.protocol==='file:'&&location.protocol==='file:'?u.href:''}catch{return ''}}
function coordinate(lat,lon){
 if(!Number.isFinite(lat)||!Number.isFinite(lon))return '';
 return Math.abs(lat).toFixed(4)+'° '+(lat<0?'S':'N')+' · '+Math.abs(lon).toFixed(4)+'° '+(lon<0?'W':'E');
}
function distance(a,b){
 if(![a.lat,a.lon,b.lat,b.lon].every(Number.isFinite))return '';
 const rad=Math.PI/180, dLat=(a.lat-b.lat)*rad,dLon=(a.lon-b.lon)*rad;
 const h=Math.sin(dLat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLon/2)**2;
 const m=12742000*Math.asin(Math.min(1,Math.sqrt(h)));
 return m<5?'此处':m<1000?Math.round(m/10)*10+' m':(m/1000).toFixed(m<10000?1:0)+' km';
}
const themes={mountain:['山岳路线','山脊与营地','mountain'],hike:['徒步线路','沿途地标','route'],ski:['雪道','坡面与落差','mountain'],dive:['潜水点','礁区观察','waves'],tennis:['网球场','场地与看台','court'],island:['岛屿','海岸观察','waves'],city:['城市漫步','沿街观察','map'],nature:['自然保护地','现场观察','pin'],culture:['文化地标','现场观察','frame']};
function assetImage(src,alt,position,cls,priority=false){
 return src?'<img class="'+cls+'" src="'+esc(src)+'" alt="'+esc(alt)+'" loading="'+(priority?'eager':'lazy')+'" decoding="async" '+(priority?'fetchpriority="high"':'')+' style="object-position:'+esc(/^[-%\d. ]+$/.test(position||'')?position:'50% 50%')+'">':'';
}
function external(href,label){return href?'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' '+detailIcon('up',14)+'</a>':'';}
function sectionTitle(s){return '<h2 class="pa-section-title">'+esc(s)+'</h2>';}
export function preparePlaceDetailStyles(){
 if(styleReady)return styleReady;
 const link=document.createElement('link');
 link.rel='stylesheet';
 const request=new URL(styleUrl);
 // A timed-out preload can still be in flight. A retry must open a fresh connection.
 if(failedStyleLoads)request.searchParams.set('retry',String(failedStyleLoads));
 link.href=request.href;
 styleReady=new Promise((resolve,reject)=>{
   const finish=ok=>{
     clearTimeout(timer);
     link.onload=link.onerror=null;
     if(ok){resolve();return;}
     link.remove();
     reject(new Error('地点样式暂未载入'));
   };
   const timer=setTimeout(()=>finish(false),8000);
   link.onload=()=>finish(true);
   link.onerror=()=>finish(false);
   document.head.append(link);
 }).catch(error=>{failedStyleLoads++;styleReady=null;throw error;});
 return styleReady;
}

export function mountPlaceDetail(host,place,options={}){
 // Production navigation awaits this promise before mounting. Standalone callers
 // can still mount synchronously and share the same stylesheet.
 preparePlaceDetailStyles().catch(error=>console.warn(error));
 const ctl=new AbortController(),base=options.assetBase||document.baseURI,urls=s=>safeUrl(s,base);
 const restore=options.restore?.id===place.id?options.restore:{};
 const special=urls(options.specialMapUrl), hero=place.hero||{},heroUrl=urls(hero.url||hero.thumb);
 const film=filmForPlace(place.id);
 let closeFilm=null;
 const catalog=Array.isArray(options.catalog)?options.catalog:Object.values(options.catalog||{});
 const byId=new Map(catalog.map(p=>[p.id,p]));
 const [defaultTheme,guideLabel,glyph]=themes[place.group]||themes.culture;
 const defaultPoint={id:place.id,name:place.shortName||place.name,lat:place.lat,lon:place.lon};
 const knownAnchors=(place.anchors||[]).map(p=>({...p,source:p.source||p.sourceUrl}));
 const route=place.route;
 const guide=place.guide||{},guideItems=guide.nodes||[],observations=place.observations||[],stories=place.stories||[];
 const related=(place.related||[]).map(r=>({rel:r,site:byId.get(r.id)})).filter(x=>x.site&&x.site.id!==place.id);
 const nearby=(place.nearby||[]).map(r=>({rel:r,site:byId.get(r.id)})).filter(x=>x.site&&x.site.id!==place.id);
 const canEnter=options.canEnter??(place.playable||!!place.sceneUrl);
 let alive=true, map=null, mapPromise=null, mapError=false, pendingFocus=restore.map ? null : place.invitation?.pointId, placePoints=[], selected=restore.selected||defaultPoint;
 let regional=restore.regional??!special, selectedGuide=Number(restore.guideIndex)||0, comparison=null,actionOwner=null, opener=null;
 const root=document.createElement('section');root.className='pa-detail';root.setAttribute('aria-label',place.name+'地点详情');
 root.dataset.placeId=place.id;root.dataset.group=place.group||'culture';root.dataset.special=special?'true':'false';
 host.replaceChildren(root);
 const returnTitle=options.backLabel||(options.returnLabel?'返回'+options.returnLabel:'返回');
 const eyebrow=place.workTitle?['《'+place.workTitle+'》',place.region||place.country]:[place.country,place.region,place.theme||defaultTheme].filter((v,i,a)=>v&&a.indexOf(v)===i&&!(i===0&&place.region?.includes(v)&&place.region!==v));
 const name=place.name||place.shortName;
 const headline=place.invitation?.fromStory ? place.invitation.title :
   place.id==='hida-furukawa-station'?'在现实站台找《你的名字。》里的那列车':name;
 const locator=[name,place.invitation?.photoDate || place.country].filter(Boolean).join(' · ');
 const locationLine=headline===name ? eyebrow.join(' · ') : locator;
 const blurb=place.intro && place.intro!==headline?place.intro:'';
 const specialTitle=special?'<header class="pa-special-head"><small>'+esc(locationLine)+'</small><h1>'+esc(headline)+'</h1></header>':'';
 const liveCamera=film?.kind==='live';
 const filmLabel=liveCamera?'看现场':film?.kind==='timelapse'?'看延时':'看实拍';
 const filmButton=film?'<button type="button" class="pa-film-launch" data-action="film" aria-label="'+(filmLabel+'：')+esc(film.title)+'">'+detailIcon('play',16)+'<span>'+filmLabel+'</span></button>':'';
 const heroMarkup='<figure class="pa-hero'+(!heroUrl?' pa-no-photo':'')+'">'+assetImage(heroUrl,hero.alt||headline,hero.position,'pa-hero-image',true)+'<figcaption><span>'+esc(locationLine)+'</span><h1>'+esc(headline)+'</h1></figcaption>'+filmButton+(heroUrl?'<button class="pa-photo-open" data-action="photo" aria-label="查看'+esc(headline)+'完整影像">'+detailIcon('photo')+'</button>':'')+'</figure>';
 const comparisons=(options.comparisons||place.comparisons||[options.compare||place.compare]).filter(Boolean);
 const only = comparisons.length===1 ? comparisons[0] : null;
 const pairedCover = !special && !canEnter && heroUrl && only?.work?.type==='image' &&
   only.work.src && urls(only.real?.src||only.real?.url)===heroUrl;
 const pairTitle = pairedCover ? '<header class="pa-pair-title"><h1>'+esc(headline)+'</h1><p>'+esc(locationLine)+'</p></header>' : '';
 const mapFirst = !special && !pairedCover && !film && (place.invitation?.fromStory || options.archiveOnly);
 root.dataset.mapFirst=String(!!mapFirst);
 const mapTitle=mapFirst?'<header class="pa-map-head"><div><small>'+esc([place.region||place.country,place.invitation?.photoDate].filter(Boolean).join(' · '))+'</small><h1>'+esc(name)+'</h1></div>'+
  (heroUrl?'<button class="pa-map-photo" data-action="photo" aria-label="查看'+esc(name)+'现场照片">'+assetImage(heroUrl,hero.alt||name,hero.position,'')+detailIcon('photo',16)+'</button>':'')+'</header>':'';

 let comparisonIndex=Math.max(0,comparisons.findIndex(c=>c.anchorId===restore.comparisonAnchor));
 let specialState=restore.special||null,sceneEntry=restore.sceneEntry||null;
 const isSpecialHida=special&&/hida|furukawa/.test(place.id);
 if(isSpecialHida&&comparisons.length)root.dataset.compareMap='true';
 const specialMarkup=special?'<div class="pa-original" data-original><iframe src="'+esc(special)+'" title="'+esc(name)+'原版空间预览" loading="eager"></iframe></div>':'';
 const closedScene='<div class="pa-closed">'+detailIcon('explore')+'<span>3D 场景暂未开放</span></div>';
 const sceneAction=canEnter
   ?'<div class="pa-scene-action"><button type="button" class="pa-enter" data-action="enter">'+detailIcon('explore',24)+'<span>进入 3D 场景</span></button></div>'
   :film?'<div class="pa-scene-action pa-scene-status">'+closedScene+'</div>':'';

 const pointRegion='<section class="pa-points" aria-label="地图点位"><div class="pa-selected" aria-live="polite"></div><div class="pa-places-nearby" hidden><h2>'+(route?'沿途':'附近')+'</h2><div class="pa-points-list" aria-label="推荐点位"></div></div><details class="pa-other-points" hidden><summary>更多点位</summary><div class="pa-points-list" aria-label="更多点位"></div></details></section>';
 root.innerHTML='<div class="pa-page"><div class="pa-back-dock"><button data-action="back" class="pa-back" aria-label="'+esc(returnTitle)+'">'+detailIcon('back',23)+'</button></div>'+
 (pairedCover?pairTitle:specialTitle||mapTitle)+'<div class="pa-surface">'+(special||pairedCover?'':(mapFirst?'':heroMarkup)+sceneAction)+'<div class="pa-geo">'+specialMarkup+'<div class="pa-map" aria-label="地点交互地图" data-map></div>'+(special?sceneAction+'<button class="pa-switch" data-action="switch"></button>':'')+'</div></div><div class="pa-body">'+
 pointRegion+'<section class="pa-compare-slot"'+(!comparisons.length?' hidden':'')+'></section><section class="pa-guide" hidden></section><section class="pa-stories" hidden></section><section class="pa-related" hidden></section>'+(!canEnter&&!film&&!options.archiveOnly?closedScene:'')+'<details class="pa-archive"><summary>'+detailIcon('archive')+'<span>地点档案与来源</span>'+detailIcon('chevron')+'</summary><div class="pa-archive-content"></div></details></div></div>';
 const q=s=>root.querySelector(s),container=q('.pa-page'),mapHost=q('[data-map]');
 const sceneDock=q('.pa-scene-action'),sceneLabel=sceneDock?.querySelector('button span');
 const rails=[q('.pa-places-nearby .pa-points-list'),q('.pa-other-points .pa-points-list')];
 const morePoints=q('.pa-other-points');
 morePoints.open=!!restore.morePoints;
 function updateSceneAction(isHome) {
   if(!sceneLabel || special)return;
   const visit=options.fieldEntry?.(selected.id);
   const label=visit?.actionLabel || (options.hasTrailSave ? '继续上次步行' :
     options.trailStart ? (isHome?'进入步道':'从'+options.trailStart+'进入') : '进入 3D 场景');
   if(sceneLabel.textContent!==label)sceneLabel.textContent=label;
   if(mapFirst || !isHome) {
     if(sceneDock.parentElement!==q('.pa-points'))q('.pa-places-nearby').before(sceneDock);
   } else if(sceneDock.parentElement!==q('.pa-surface'))q('.pa-hero').after(sceneDock);
 }
 if (!special && !canEnter && comparisons.length && heroUrl) {
   root.dataset.featureCompare = 'true';
   if (pairedCover) {
     root.dataset.diptych='true';
     q('.pa-geo').before(q('.pa-compare-slot'));
   } else (q('.pa-hero')||q('.pa-geo')).after(q('.pa-compare-slot'));
 }
 function snapshot(){return {id:place.id,scroll:root.scrollTop,selected,regional,guideIndex:selectedGuide,comparisonAnchor:comparisons[comparisonIndex]?.anchorId||null,special:specialState,sceneEntry,map:map?.snapshot?.()||restore.map||null,archive:!!q('.pa-archive')?.open,morePoints:morePoints.open,railOffsets:rails.map(list=>list.scrollLeft)};}
 function nav(kind,id){
   const fn={back:options.onBack,enter:options.onEnter,story:options.onStory,place:options.onPlace}[kind];
   if(fn){fn(id,snapshot());return;}
   if(options.onNavigate){options.onNavigate(kind,{id,state:snapshot()});return;}
   if(kind==='back'){history.back();return;}
   const target=kind==='enter'?urls(place.sceneUrl):kind==='story'?urls('?story='+encodeURIComponent(id)):'';
   if(target)location.assign(target);
 }
 function showSelected(p){
   if(!p)return; p={...p,...knownAnchors.find(a=>a.id===p.id)};selected=p;
   const match=comparisons.findIndex(c=>c.anchorId===p.id);if(match>=0&&match!==comparisonIndex)showComparison(match);
   const isHome=p.id===place.id||p.id==='home'||p.id==='center'||p.id==='place';
   const range=isHome?'':distance(place,p);
   const section=q('.pa-selected');
   const source=urls(p.source||p.sourceUrl);
   const thumb=urls(typeof p.photo==='string'?p.photo:p.photo?.url);
   const note=p.description||p.hint||'';
   section.hidden=special&&!regional;
   section.classList.toggle('pa-home-coordinate',isHome);
   section.innerHTML=isHome?'<div class="pa-point-head">'+detailIcon('pin',16)+'<small>'+esc(coordinate(place.lat,place.lon))+'</small></div>':'<div class="pa-point-head">'+detailIcon(isHome?glyph:'pin',22)+'<strong>'+esc(isHome?defaultPoint.name:p.name)+'</strong><small>'+esc(range?(range==='此处'?range:'距主地点 '+range):coordinate(place.lat,place.lon))+'</small></div>'+
     (!isHome?'<div class="pa-point-info">'+(thumb?'<button class="pa-anchor-photo" data-action="point-photo" aria-label="放大'+esc(p.name)+'现场影像">'+assetImage(thumb,p.photo?.alt||p.name,'','pa-point-image')+'</button>':'')+'<div>'+(note?'<p>'+esc(note)+'</p>':'')+'<small>'+esc(coordinate(p.lat,p.lon))+'</small> '+(p.destinationId&&byId.has(p.destinationId)?'<button class="pa-visit-marker" data-related="'+esc(p.destinationId)+'">查看'+esc(byId.get(p.destinationId).shortName||byId.get(p.destinationId).name)+' '+detailIcon('arrow',16)+'</button>':source?external(source,'点位资料'):'')+'</div></div>':'');
   updateSceneAction(isHome);
   rails.forEach(list=>list.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.point===p.id))));
 }
 function updatePoints(points){
   if(!alive)return;
   const merged=new Map();
   for(const p of [...knownAnchors,...(points||[])]){
     if(!p?.id||!p?.name||!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||p.id===place.id||p.id==='place'||p.id==='home'||p.id==='center'||p.name===defaultPoint.name)continue;
     merged.set(p.id,{...p,...merged.get(p.id)});
   }
   placePoints=[...merged.values()];
   const main=placePoints.filter(p=>options.fieldEntry?.(p.id)||p.id===place.invitation?.pointId);
   const priority=[...main,...placePoints.filter(p=>!main.includes(p))];
   const offsets=rails.some(list=>list.childElementCount) ? rails.map(list=>list.scrollLeft) : restore.railOffsets;
   q('.pa-places-nearby').hidden=!priority.length||!regional;
   morePoints.hidden=priority.length<=4||!regional;
   [priority.slice(0,4),priority.slice(4)].forEach((items,index)=>{
     const list=rails[index],focused=list.contains(document.activeElement)?document.activeElement.dataset.point:null;
     list.innerHTML=items.map(p=>'<button data-point="'+esc(p.id)+'" aria-pressed="'+(p.id===selected?.id)+'">'+(options.fieldEntry?.(p.id)?detailIcon('explore',15):'')+esc(p.name)+'</button>').join('');
     if(offsets)list.scrollLeft=offsets[index];
     if(focused)Array.from(list.children).find(b=>b.dataset.point===focused)?.focus({preventScroll:true});
   });
 }
 function focusPoint(id){
   if(map){map.focus(id);return;}
   pendingFocus=id;startMap();
 }
 function specialMessage(type,payload){
   if(!special)return;
   const target=q('[data-original] iframe')?.contentWindow;
   if(target)target.postMessage({type,...payload},new URL(special).origin);
 }
 function showComparison(index,changeCamera=false){
   const entry=comparisons[index],slot=q('.pa-compare-slot');if(!entry)return;
   comparisonIndex=index;comparison?.destroy();slot.hidden=false;slot.replaceChildren();
   if(comparisons.length>1){
     const nav=document.createElement('div');nav.className='pa-compare-points';nav.setAttribute('aria-label','作品对照机位');
     comparisons.forEach((c,i)=>{
       const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed',String(i===index));
       b.innerHTML=detailIcon('pin',16)+'<span>'+esc(c.anchorName||c.title)+'</span>';
       b.onclick=()=>{if(i!==comparisonIndex){showComparison(i,true);q('.pa-compare-points button[aria-pressed="true"]')?.focus({preventScroll:true});}};nav.append(b);
     });slot.append(nav);
   }else if(entry.anchorId&&entry.anchorName&&(special||knownAnchors.some(p=>p.id===entry.anchorId))){
     const position=document.createElement('button');position.className='pa-compare-location';position.type='button';
     position.innerHTML=detailIcon('pin',16)+'<span>'+esc(entry.anchorName)+'</span><small>地图定位</small>';
     position.onclick=()=>{
       if(special&&!regional){specialMessage('atlas-focus',{id:entry.anchorId});q('[data-original]').scrollIntoView({block:'start'});}
       else {focusPoint(entry.anchorId);mapHost.scrollIntoView({block:'center'});}
     };
     slot.append(position);
   }
   const content=document.createElement('div');slot.append(content);
   comparison=mountSceneComparison(content,entry,{url:urls,photo:expandPhoto,icon:detailIcon});
   if(pairedCover) arrangeDiptych(slot,{anchorName:entry.anchorName||headline,workTitle:place.workTitle,caption:entry.caption},detailIcon);
   if(changeCamera&&entry.anchorId){
     const point=knownAnchors.find(a=>a.id===entry.anchorId);
     if(point)showSelected(point);
     specialMessage('atlas-focus',{id:entry.anchorId});
     if(regional)focusPoint(entry.anchorId);
   }
 }
 if(special){
   const frame=q('[data-original] iframe'),origin=new URL(special).origin;
   window.addEventListener('message',ev=>{
     if(!alive||ev.source!==frame.contentWindow||ev.origin!==origin||!ev.data)return;
     if(ev.data.type==='atlas-focus'&&!regional){
       const point=knownAnchors.find(a=>a.id===ev.data.id);
       if(point)showSelected(point);
     }
     if(ev.data.type==='atlas-state')specialState=ev.data.state;
     if(ev.data.type==='atlas-entry')sceneEntry=ev.data.entry;
   },{signal:ctl.signal});
   frame.addEventListener('load',()=>{
     if(specialState)specialMessage('atlas-restore',{state:specialState});
     else if(restore.comparisonAnchor)specialMessage('atlas-focus',{id:restore.comparisonAnchor});
   },{signal:ctl.signal});
 }
 function startMap(){
   if(map||mapPromise&&!mapError)return;
   mapError=false;
   mapPromise=Promise.resolve().then(()=>mountPlaceMap(mapHost,{place,anchors:knownAnchors,route,restore:restore.map,onSelect:p=>{if(alive) showSelected(p);},onPoints:updatePoints})).then(next=>{
      if(!alive){next?.destroy?.();return}map=next;if(next?.getPoints)updatePoints(next.getPoints());if(pendingFocus){const id=pendingFocus;pendingFocus=null;map.focus(id);} 
   }).catch(e=>{if(!alive)return;mapError=true; console.warn('地理底图加载失败',e);mapHost.innerHTML='<div class="pa-map-error">'+detailIcon('map',32)+'<span>地图暂未载入</span><button data-action="retry">重新加载</button></div>';});
 }
 function syncMap(){
   mapHost.hidden=!regional;
   if(special){q('[data-original]').hidden=regional;q('.pa-switch').innerHTML=detailIcon(regional?'back':'map',17)+'<span>'+esc(regional?(isSpecialHida?'回到站场':'回到群山'):'看周边打卡点')+'</span>';}
   if(regional)startMap();
   showSelected(selected);
   updatePoints(placePoints);
 }
 function expandPhoto(photo){
   if(!photo?.url)return;
   const dialog=document.createElement('dialog');dialog.className='pa-lightbox';
   const caption=photo.caption||photo.alt||place.name,src=urls(photo.url);
   dialog.innerHTML='<button data-photo-close aria-label="关闭影像">'+detailIcon('close',22)+'</button><figure><div class="pa-photo-canvas">'+assetImage(src,photo.alt||caption,photo.position,'',true)+'</div><figcaption>'+esc(caption)+' '+(photo.credit?'<small>'+esc(photo.credit)+'</small>':'')+(photo.sourceUrl?external(urls(photo.sourceUrl),'图片出处'):'')+'</figcaption></figure>';
   const gesture=new AbortController();
   bindPhotoZoom(dialog.querySelector('.pa-photo-canvas'),dialog.querySelector('img'),gesture.signal);
   opener=document.activeElement;root.append(dialog);actionOwner=dialog;dialog.showModal();
   const close=()=>{gesture.abort();dialog.close();dialog.remove();actionOwner=null;opener?.focus?.({preventScroll:true});};
   dialog.querySelector('button').onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close();},{once:true});
   dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
 }
 function guideSection(){
   const holder=q('.pa-guide');
   let nodes=guideItems;
   if(nodes.length===0&&Array.isArray(place.facts))nodes=place.facts.filter(x=>x.label&&x.value&&!/经度|纬度|坐标|国家|国家或地区|可用状态|经纬|3D/.test(x.label)).slice(0,6).map(x=>({...x,label:x.label,value:x.value}));
   if(!nodes.length&&!blurb)return;
   holder.hidden=false;
   const heading=guide.title||((place.group==='culture'||place.group==='city')?'在现场看什么':guideLabel);
   holder.innerHTML=sectionTitle(heading)+(guide.caption||blurb?'<p class="pa-guide-lead">'+esc(guide.caption||blurb)+'</p>':'');
   if(!nodes.length){
     const source=stories[0],candidate=source?.frames?.find(f=>f.url&&f.url!==hero.url&&!/\/map-|terrain|locator/i.test(f.url));
     if(candidate&&!comparisons.length){
       const figure=document.createElement('figure');figure.className='pa-observation-image';
       const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','查看现场影像');
       b.innerHTML=assetImage(urls(candidate.url),candidate.alt||source.title,candidate.position,'')+detailIcon('frame',18);
       b.onclick=()=>expandPhoto(candidate);figure.append(b);
       if(candidate.caption){const cap=document.createElement('figcaption');cap.textContent=candidate.caption;figure.append(cap);}
       holder.append(figure);
     }return;
   }
   const ribbon=document.createElement('div');ribbon.className='pa-guide-strip';ribbon.setAttribute('aria-label',guideLabel);holder.append(ribbon);
   const panel=document.createElement('div');panel.className='pa-guide-panel';panel.setAttribute('aria-live','polite');holder.append(panel);
   const measured=nodes.flatMap((n,i)=>Number.isFinite(n.elevation)?[{i,e:n.elevation}]:[]);
   let profile=null;
   if(measured.length>=2&&(place.group||'').match(/^(mountain|hike|ski)$/)){
      const lo=Math.min(...measured.map(v=>v.e)),hi=Math.max(...measured.map(v=>v.e));
      const coords=measured.map(({i,e})=>({x:8+284*i/Math.max(1,nodes.length-1),y:56-46*(e-lo)/Math.max(1,hi-lo),i}));
      const poly=coords.map(v=>v.x.toFixed(2)+','+v.y.toFixed(2)).join(' ');
      profile=document.createElement('figure');profile.className='pa-elevation';
      profile.innerHTML='<svg preserveAspectRatio="none" viewBox="0 0 300 64" role="img" aria-label="沿路线顺序的已知海拔"><polyline points="'+poly+'" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke"/>'+coords.map(v=>'<circle data-node="'+v.i+'" cx="'+v.x+'" cy="'+v.y+'" r="2.8"/>').join('')+'</svg><figcaption>路标海拔 · '+lo.toLocaleString('en-US')+'–'+hi.toLocaleString('en-US')+' m</figcaption>';
      holder.insertBefore(profile,ribbon);
   }
   function select(index){
      selectedGuide=index;const node=nodes[index]; if(!node)return;
      ribbon.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
      const value=[Number.isFinite(node.elevation)?node.elevation.toLocaleString('en-US')+' m':'',node.value||node.description].filter(Boolean).join(' · ');
      panel.textContent=value||'';panel.hidden=!value;
      profile?.querySelectorAll('circle').forEach(dot=>dot.classList.toggle('pa-active',Number(dot.dataset.node)===index));
   }
   for(let i=0;i<nodes.length;i++){
      const n=nodes[i];const button=document.createElement('button');button.type='button';
      button.innerHTML='<span class="pa-guide-icon">'+detailIcon(place.route?'route':glyph,24)+'</span><span>'+esc(n.label)+'</span>';
      button.onclick=()=>{select(i);const a=knownAnchors.find(p=>p.name===n.label);if(a&&regional)focusPoint(a.id);};
      ribbon.append(button);
   }
   select(Math.min(nodes.length-1,Math.max(0,selectedGuide)));
   // Real natural-history marks from the existing 57c guide. No glyph infers a sighting.
   if(nodes.some(n=>n.icon)){
     import(new URL('field-illustrations.mjs',base).href).then(({specimen})=>{
       if(!alive)return;[...ribbon.children].forEach((b,i)=>{if(nodes[i].icon)b.querySelector('.pa-guide-icon').innerHTML=specimen(nodes[i].icon,'landmark');});
     }).catch(()=>{});
   }
 }
 function renderStories(){
   const h=q('.pa-stories');
   if(!stories.length)return;
   h.hidden=false;h.innerHTML=sectionTitle('发生在这里')+'<div class="pa-story-list">'+stories.map(st=>{
     const frame=st.frames?.find(f=>f.url&&f.kind==='photograph')||st.frames?.find(f=>f.url)||hero;
     return '<button class="pa-story" data-story="'+esc(st.id)+'">'+assetImage(urls(frame.thumb||frame.url),frame.alt||'',frame.position,'')+'<span><small>'+esc([st.interest,st.creator].filter(Boolean).join(' · '))+'</small><strong>'+esc(st.title)+'</strong></span>'+detailIcon('chevron',18)+'</button>';
   }).join('')+'</div>';
 }
 function renderRelated(){
   const h=q('.pa-related');if(!related.length&&!nearby.length)return;
   const cityIds=new Set(nearby.map(n=>n.site.id));
   const groups=[['沿途与附近',nearby],['同好还会去',related.filter(n=>!cityIds.has(n.site.id))]];
   h.hidden=false;h.innerHTML=groups.filter(([,items])=>items.length).map(([label,items])=>sectionTitle(label)+'<div class="pa-related-list">'+items.slice(0,8).map(({site,rel})=>{
     const image=site.hero||{},context=label==='沿途与附近'&&Number.isFinite(rel.distanceKm)?(rel.distanceKm<1?Math.round(rel.distanceKm*1000)+' m':rel.distanceKm.toLocaleString('zh-CN',{maximumFractionDigits:1})+' km'):site.workTitle?'《'+site.workTitle+'》':rel.reason||site.theme||site.activity;
     return '<button data-related="'+esc(site.id)+'" class="pa-related-place">'+assetImage(urls(image.thumb||image.url),image.alt||site.name,image.position,'')+'<span><strong>'+esc(site.shortName||site.name)+'</strong><small>'+esc([site.country||site.region,context].filter(Boolean).join(' · '))+'</small></span></button>';
   }).join('')+'</div>').join('');
 }
 function renderArchive(){
   const box=q('.pa-archive-content'),sections=[];
   if(film){
     const links=film.links.map(([label,href])=>external(href,label)).join('');
     sections.push('<section><h3>'+(liveCamera?'现场机位':film.kind==='timelapse'?'延时短片':'实拍短片')+' · '+esc(film.title)+'</h3><p>'+esc(film.credit)+'</p><div class="pa-sources">'+links+'</div></section>');
   }
   for(const entry of observations){if(entry.text)sections.push('<section><h3>'+esc(entry.title||'地点观察')+'</h3><p>'+esc(entry.text)+'</p></section>');}
   for(const fact of (place.facts||[])){if(fact.label&&fact.value)sections.push('<div class="pa-record"><small>'+esc(fact.label)+'</small><span>'+esc(fact.value)+'</span></div>');}
   const refs=new Map();
   function add(src,label){const u=urls(src);if(u&&!refs.has(u))refs.set(u,label||'资料原页');}
   for(const s of place.sources||[])add(s.url,s.label);
   add(hero.sourceUrl,hero.credit?hero.credit+' · 照片原页':'实拍原页');add(hero.licenseUrl,'照片许可');
   for(const o of observations)add(o.sourceUrl,o.title);
   for(const c of comparisons){add(c.source,'作品机位依据');add(c.real?.source,'对照实拍出处');add(c.work?.source||c.work?.url,'作品原页');}
   for(const chapter of place.reading||[]){
     const body=(chapter.paragraphs||[]).map(t=>'<p>'+esc(t)+'</p>').join('');
     const picture=chapter.map?.imageUrl?'<figure class="pa-archive-map">'+assetImage(urls(chapter.map.imageUrl),chapter.map.caption||chapter.title,'','')+'<figcaption>'+esc(chapter.map.caption||'')+'</figcaption></figure>':'';
     const links=(chapter.links||[]).filter(l=>l.url).map(l=>external(urls(l.url),l.label||'参考材料')).join('');
     if(body||picture||links)sections.push('<section><h3>'+esc(chapter.title)+'</h3>'+picture+body+(links?'<div class="pa-sources">'+links+'</div>':'')+'</section>');
     for(const src of chapter.sources||[])if(typeof src==='string')add(src,chapter.title);else if(src?.url)add(src.url,src.label);
   }
   box.innerHTML=sections.join('')+(refs.size?'<div class="pa-sources">'+[...refs].map(([url,name])=>external(url,name)).join('')+'</div>':'');
   q('.pa-archive').open=!!restore.archive;
 }
 root.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b||!root.contains(b))return;
   if(b.dataset.point){const p=placePoints.find(p=>p.id===b.dataset.point);if(!p)return;focusPoint(p.id);showSelected(p);return;}
   if(b.dataset.related){nav('place',b.dataset.related);return}
   if(b.dataset.story){nav('story',b.dataset.story);return}
   switch(b.dataset.action){
    case 'back':nav('back',place.id);break;
    case 'enter':if(canEnter)nav('enter',place.id);break;
    case 'photo':expandPhoto(hero);break;
    case 'film':
      if(filmForPlace(place.id)){closeFilm?.(false);closeFilm=openPlaceFilm(q('.pa-hero'),film,{url:urls,icon:detailIcon,trigger:b});}
      else b.hidden=true;
      break;
    case 'point-photo':if(selected?.photo)expandPhoto(typeof selected.photo==='string'?{url:selected.photo,alt:selected.name}:selected.photo);break;
    case 'retry':mapPromise=null;startMap();break;
    case 'switch':{
      const pointId=selected?.id;regional=!regional;syncMap();
      if(isSpecialHida&&knownAnchors.some(a=>a.id===pointId)&&pointId!=='place'){
        if(regional)focusPoint(pointId);
        else specialMessage('atlas-focus',{id:pointId});
      }break;
    }
   }
 },{signal:ctl.signal});
 guideSection();renderStories();renderRelated();renderArchive();syncMap();
 if(comparisons.length)showComparison(comparisonIndex);
 if(restore.scroll)requestAnimationFrame(()=>{if(alive)root.scrollTop=restore.scroll;});
 if(restore.returnFocus==='enter' && canEnter)q('[data-action="enter"]')?.focus({preventScroll:true});
 return {snapshot,destroy(){alive=false;ctl.abort();closeFilm?.(false);comparison?.destroy();map?.destroy?.();if(actionOwner?.open)actionOwner.close();root.remove();}};
}
