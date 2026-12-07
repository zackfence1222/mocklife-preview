import {symbol} from './field-symbols.mjs';
import {summitSurfaceProfile} from './summit-registration-data.mjs';
import {invitation} from './world-place-invitation.mjs?build=khumbu-field-30';
import {MASSIF_OPENING_PREVIEW} from './massif-opening-preview.mjs?build=massif-observation-3';
import {openingSummitMarkup} from './massif-observer.mjs?build=massif-observation-2';
import {PLACE_ATLASES} from './assets/place-atlases/catalog.mjs?build=v21.2-20261105-route-stories';
import {WORLD_PLACES,WORLD_REGIONS,WORLD_KINDS,filterWorldPlaces} from './world-catalog.mjs?build=field-trails-34';
import {DISCOVERY_ACTIVITIES,getDiscoveryActivity,getDestinationThumbnail,destinationLocationLabel,getDiscoveryCover,getDiscoveryThemeCover} from './destination-discovery.mjs?build=field-trails-34';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=name=>`<span class="icon" style="--icon:url('./assets/icons/${name}.svg')" aria-hidden="true"></span>`;
const kindName=kind=>WORLD_KINDS.find(k=>k.id===kind)?.label||'探索';
const collections=Object.freeze({
 tennis:{
  title:'世界最美网球场',globalLabel:'查看全球网球场',
  lead:['positano-il-san-pietro-court','monte-carlo-country-club','gstaad-open-centre-court','wimbledon-centre-court']
 },
 diving:{
  title:'世界经典潜水点',globalLabel:'查看全球潜水点',
  lead:['belize-great-blue-hole','silfra','richelieu-rock','maldives','palau-blue-corner','nusa-penida-manta-point'],
  documentary:['shark-yolanda-reef']
 }
});
function coverContext(cover,activity){
 if(cover?.scope!=='surroundings')return '';
 return activity?.id==='diving'?'海岸实景':activity?.id==='tennis'?'场馆周边':'地点周边';
}
function coverImage(cover,{eager=false}={}){
 const position=/^(?:\d+(?:\.\d+)?%|center|left|right)(?: (?:\d+(?:\.\d+)?%|center|top|bottom))?$/.test(cover.position||'')?cover.position:null;
 return `<img src="${esc(cover.path)}" alt="${esc(cover.subject)}" width="${esc(cover.width)}" height="${esc(cover.height)}" loading="${eager?'eager':'lazy'}" decoding="async"${position?` style="object-position:${esc(position)}"`:''}>`;
}
export function worldCard(place,saved){
 const locked=!place||place.visible===false||place.state==='locked';
 if(locked)return `<div class="world-selected-place world-selected-locked">
  <div><h2>未展开的世界</h2><p>开启探索护照，可查看境外地点</p></div>
  <button class="world-selected-enter" data-action="passport">探索护照 ${icon('arrow-up-right')}</button>
 </div>`;
 const cover=getDiscoveryCover(place),activity=getDiscoveryActivity(place);
 const name=place.shortName||place.name,location=destinationLocationLabel(place);
 return invitation({id:place.id,name,location,category:place.interestLabel||coverContext(cover,activity)||activity?.label||'探索',picture:cover?coverImage(cover,{eager:true}):'',playable:place.playable,walkGlyph:icon('footprints'),action:place.nextAction==='detail'?'detail':'place-preview',arrow:icon('arrow-up-right'),escape:esc});
}
export function worldDock(place,saved,browsingRegion=null){
 const region=browsingRegion?`
  <div class="world-discovery-region"><h2>${esc(browsingRegion.name)}</h2>
   <button class="world-selected-enter" data-action="region-list">浏览这一带 ${icon('arrow-up-right')}</button>
  </div>`:'';
 return `${worldCard(place,saved)}
  <div class="world-discovery-intro"><h2>下一程，去哪里</h2></div>${region}`;
}
export function placeReferenceImage(place){
 const cover=getDiscoveryCover(place);
 const reference=cover||getDestinationThumbnail(place);
 if(!reference)return '';
 const atlas=cover?null:PLACE_ATLASES[place.id],image=atlas||reference;
 return `<figure class="ap-reference" data-kind="${esc(atlas?'atlas':reference.kind)}"><img src="${esc(image.path)}" width="${image.width}" height="${image.height}" alt="${esc(reference.subject)}" fetchpriority="high"><figcaption>${atlas?'区域卫星图':(reference.label||'地点实景')} · ${esc(reference.subject)}</figcaption></figure>`;
}
export function worldReferenceMarker(place){
 if(!place||place.visible===false||place.state==='locked'||!Number.isFinite(place.lon)||!Number.isFinite(place.lat))return '';
 const left=(place.lon+180)/360*100,top=(90-place.lat)/180*100;
 return `<button class="world-reference-marker" style="left:${left}%;top:${top}%" data-action="${place.nextAction==='detail'?'detail':'place-preview'}" aria-label="走近${esc(place.shortName||place.name)}"></button>`;
}
function worldReferenceMap(place){
 return `<div class="world-reference-map"><img src="./assets/world/earth-blue-marble-2048.webp" width="2048" height="1024" alt="世界陆地与海洋的平面卫星图"><div class="world-reference-selection">${worldReferenceMarker(place)}</div></div><figcaption>世界参考图 · NASA Blue Marble</figcaption>`;
}
export function worldScreen({progress,selectedId,saved,navigation='',mode='orbit',browsingRegion=null,openingGlobe=false,trailArrival=false,surfaceReady=false}){
 const place=progress.places.find(point=>point.id===selectedId)||progress.places[0];
 const hasPassport=progress.discoveredCount>=progress.total;
 const tools=`<details class="world-discovery-tools">
  <summary aria-label="地球工具${saved?'，有可继续的珠峰旅程':''}">
   ${icon('sliders-horizontal')}
  </summary>
  <div class="world-discovery-toolbox">
   <span class="world-discovery-tool-label">视角</span>
   <div class="atlas-view-tools" aria-label="地球观察">
    <button data-world-mode="overview" id="world-mode-button" aria-label="切换全球总览">${icon('earth')}<span>全球</span></button>
    <button id="world-retry" data-action="retry-world" hidden>重试地球</button>
   </div>
   <div class="world-discovery-secondary-tools">
    ${saved?`<button class="world-discovery-resume" data-action="restore">继续珠峰旅程 ${icon('arrow-up-right')}</button>`:''}
    <button data-action="passport">探索护照<small>${hasPassport?'已开启':'已关闭'}</small></button>
    <button data-action="world-source">影像与地形来源 ${icon('chevron-right')}</button>
    <a href="./assets/editorial-covers/sources.html" target="_blank" rel="noopener">地点图片来源 ${icon('arrow-up-right')}</a>
   </div>
  </div>
 </details>`;
 return `<section class="screen world-v6 world-v7 world-discovery"
  data-mode="${mode==='overview'?'overview':'orbit'}" data-selection="onscreen"
  data-browse="${browsingRegion?'region':'destination'}">
  ${trailArrival?`<figure class="world-reference world-trail-arrival" data-place="${esc(place.id)}" aria-label="地球正在载入" ${surfaceReady?'hidden':''}></figure>`:openingGlobe?`<figure class="world-reference world-arrival" aria-label="地球正在载入"><picture><source media="(orientation:portrait)" srcset="./assets/world/arrival/portrait.webp"><img src="./assets/world/arrival/landscape.webp" fetchpriority="high" alt=""></picture></figure>`:`<figure class="world-reference" ${surfaceReady?'hidden':''}>${worldReferenceMap(place)}</figure>`}
  <div id="world-globe" aria-label="可旋转的地球">
   <div class="earth-loading"><span></span><p>正在抵达地球上空</p></div>
  </div>
  <header class="atlas-world-header world-discovery-header">
   <h1 class="ge-world-title">世界</h1>
   <div class="world-header-actions"><button class="world-discovery-browse" data-action="world-list" aria-label="打开地点列表">
    ${symbol('atlas')}<span>地点</span>
   </button>${tools}</div>
  </header>
  <div class="atlas-orbit-label world-discovery-note"><span data-world-prompt>正在展开地球</span></div>
  <div id="globe-state" class="sr-only" aria-live="polite">正在抵达地球上空</div>
  <section class="world-dock" id="world-dock" aria-label="当前选中地点">${worldDock(place,saved,browsingRegion)}</section>
  ${navigation}
 </section>`;
}
function destinationBrowserCard({place,cover},index,filters){
 const activity=getDiscoveryActivity(place),name=place.shortName||place.name,location=destinationLocationLabel(place);
 const selected=place.id===filters.selectedId;
 const state=place.playable?'可试玩':selected?'已选':'';
 const context=place.interestLabel||coverContext(cover,activity);
 const subtitle=[context||(!filters.activity||filters.activity==='all'?activity?.label:''),location].filter(Boolean).join(' · ');
 return `<button class="destination-card${cover?'':' destination-record'}" data-world-select="${esc(place.id)}"${selected?' aria-current="true"':''}
  aria-label="${esc([name,place.interestLabel||activity?.label,location,state].filter(Boolean).join(' · '))}">
  ${cover?`<span class="destination-card-image">${coverImage(cover,{eager:index<4})}</span>`:''}
  <span class="destination-card-caption"><strong>${esc(name)}</strong><span>${esc(subtitle)}</span></span>
  ${state?`<small class="destination-card-state">${esc(state)}</small>`:''}
 </button>`;
}
function collectionInvitation(activity,action,inline=false){
 const global=action==='collection-world',theme=getDiscoveryThemeCover(activity);
 const label=global?collections[activity].globalLabel:'在我的开启';
 const total=WORLD_PLACES.filter(place=>place.previewProfile?.activity===activity).length;
 if(inline&&theme)return `<button class="destination-card destination-theme-card" data-atlas-action="passport" aria-label="在我的开启探索护照">
  <span class="destination-card-image">${coverImage(theme,{eager:true})}</span>
  <span class="destination-card-caption"><strong>${activity==='tennis'?`看全球${total}座球场`:`看全球${total}处潜水点`}</strong><span>在我的开启 ${icon('arrow-up-right')}</span></span>
 </button>`;
 return `<div class="destination-collection-invite">
  ${theme?`<figure>${coverImage(theme,{eager:true})}</figure>`:''}
  <div><p>${global?'当前筛选中没有这个主题的地点。':'探索护照已关闭，开启后可查看境外地点。'}</p>
  <button data-atlas-action="${action}">${label} ${icon('arrow-up-right')}</button></div>
 </div>`;
}
export function browserResults(places,filters={}){
 const filtered=filterWorldPlaces(places,filters);
 const known=filtered.filter(place=>place.visible!==false&&place.state!=='locked');
 const locked=filtered.filter(place=>place.visible===false||place.state==='locked');
 const hasLockedPlaces=places.some(place=>place.visible===false);
 const limitedSearch=!known.length&&!!filters.query?.trim()&&hasLockedPlaces;
 if(limitedSearch)return `
  <div class="destination-browser-empty"><h3>已展开的地点中没有找到</h3>
   <p>在「我的」开启探索护照，可搜索境外地点。</p>
   <button data-atlas-action="passport">在我的开启</button>
  </div>`;
 const theme=Object.hasOwn(collections,filters.activity);
 const restricted=!!filters.ids||!!filters.onlyPlayable||(filters.region&&filters.region!=='all')||(filters.kind&&filters.kind!=='all');
 if(!known.length&&theme&&!filters.query?.trim()){
  if(restricted)return collectionInvitation(filters.activity,'collection-world');
  if(hasLockedPlaces)return collectionInvitation(filters.activity,'passport');
 }
 if(!known.length&&!locked.length)return `
  <div class="destination-browser-empty"><h3>暂时没有找到</h3>
   <p>试试地点、国家名称，或换一种体验。</p>
   <button data-atlas-action="reset-filters">清除筛选</button>
  </div>`;
 const entries=known.map(place=>({place,cover:getDiscoveryCover(place)}));
 const withPhotos=entries.filter(item=>item.cover),documents=entries.filter(item=>!item.cover);
 // Editorial order only affects a browsed collection. Search and filters
 // keep their existing membership; a captioned venue-surroundings shot trails direct views.
 const collection=!filters.query?.trim()&&theme?collections[filters.activity]:null;
 const lead=collection?.lead||[];
 const order=item=>{
  if(item.cover.scope==='surroundings')return lead.length+2;
  if(collection?.documentary?.includes(item.place.id))return lead.length+1;
  const index=lead.indexOf(item.place.id);
  return index<0?lead.length:index;
 };
 withPhotos.sort((a,b)=>order(a)-order(b));
 const cards=withPhotos.map((item,i)=>destinationBrowserCard(item,i,filters)).join('');
 const records=documents.length?`<h3 class="destination-records-title">地点资料</h3>`+
  documents.map((item,i)=>destinationBrowserCard(item,i,filters)).join(''):'';
 const passport=locked.length?`
  <button class="destination-browser-passport" data-atlas-action="passport">
   ${icon('earth')}<span><strong>展开境外世界</strong>
   <small>在我的开启探索护照</small></span>${icon('arrow-up-right')}
  </button>`:'';
 const invitation=theme&&hasLockedPlaces&&!filters.query?.trim()&&!restricted?collectionInvitation(filters.activity,'passport',!!withPhotos.length):'';
 return cards+invitation+records+passport;
}
export function worldFilterLabel(filters){
 const region=filters.region&&filters.region!=='all'?WORLD_REGIONS.find(row=>row.id===filters.region)?.label:'';
 return [region,filters.onlyPlayable?'可试玩':''].filter(Boolean).join(' · ');
}
export function worldBrowser(progress,filters={}){
 const filtered=filterWorldPlaces(progress.places,filters);
 const count=filtered.filter(place=>place.visible!==false&&place.state!=='locked').length;
 const activity=filters.activity||'all';
 const activities=DISCOVERY_ACTIVITIES.map(row=>`
  <button data-world-activity="${esc(row.id)}" aria-pressed="${activity===row.id}">${esc(row.id==='all'?'全部':row.label)}</button>
 `).join('');
 const regions=WORLD_REGIONS.map(row=>`
  <option value="${esc(row.id)}" ${row.id===(filters.region||'all')?'selected':''}>${esc(row.label)}</option>
 `).join('');
 return `<section class="destination-browser" aria-label="地点目录">
  <div class="atlas-sheet-handle" data-sheet-handle aria-hidden="true"><span></span></div>
  <header class="destination-browser-header">
   <h2><span class="browser-title-default">${filters.ids?'这一带的地点':'地点目录'}</span><span class="browser-title-tennis">${collections.tennis.title}</span><span class="browser-title-diving">${collections.diving.title}</span></h2>
   <button class="destination-browser-close" data-modal="0" aria-label="关闭地点浏览">${icon('x')}</button>
  </header>
  <div class="destination-browser-controls">
   <label class="destination-browser-search">${icon('earth')}
    <input id="world-query" type="search" placeholder="搜索地点或国家"
     value="${esc(filters.query||'')}" autocomplete="off" aria-label="搜索地点">
    <button data-atlas-action="clear-query" aria-label="清空搜索">${icon('x')}</button>
   </label>
   <div class="destination-browser-activities" role="group" aria-label="按活动筛选">${activities}</div>
   <div class="destination-browser-toolbar">
    <span id="world-result-count" aria-live="polite">${count} 处</span>
    <details class="destination-browser-filter">
     <summary>筛选<span class="destination-browser-filter-state">${esc(worldFilterLabel(filters))}</span>${icon('chevron-down')}</summary>
     <div>
      <label><span>地区</span><select id="world-region" aria-label="按地区筛选">${regions}</select></label>
      <button data-atlas-action="playable-filter" aria-pressed="${!!filters.onlyPlayable}">只看可试玩</button>
      <button data-atlas-action="reset-filters">清除筛选</button>
     </div>
    </details>
    <details class="destination-browser-tools">
     <summary aria-label="浏览工具">更多${icon('chevron-down')}</summary>
     <div>
      <button data-atlas-action="passport">探索护照</button>
      <button data-atlas-action="reset-view">回到初始视角</button>
      <button data-atlas-action="source">地球影像与规则</button>
      <a href="./assets/editorial-covers/sources.html" target="_blank" rel="noopener">图片来源与许可</a>
     </div>
    </details>
   </div>
   ${filters.ids?'<button class="destination-browser-all" data-atlas-action="all-places">浏览全部地点 →</button>':''}
  </div>
  <div id="world-browser-results" class="destination-browser-results">${browserResults(progress.places,filters)}</div>
 </section>`;
}
export function conceptContent(place){return `<div class="atlas-sheet-handle" data-sheet-handle aria-hidden="true"><span></span></div><header class="atlas-sheet-header"><div><span>${esc((place.visible!==false&&place.parentCity?place.parentCity+' · ':'')+(place.countryName||place.region))} · ${kindName(place.kind)}</span><h2>${esc(place.shortName||place.name)}</h2></div><button class="atlas-close" data-modal="0" aria-label="关闭地点介绍">${icon('x')}</button></header><div class="atlas-place-content">${place.photo?`<figure><img src="${esc(place.photo)}" alt="${esc(place.parentCity||place.name)}参考照片"><figcaption>${place.parentCity?'所在城市参考影像 · ':''}${esc(place.photoCredit||'实景照片')}</figcaption></figure>`:''}<span class="atlas-content-status">${place.contentStatus==='concept'?'虚拟路线构想':'地点实景预览'} · 内容筹备中</span><h3>${esc(place.challengeTitle||place.subtitle)}</h3><p>${esc(place.description)}</p><div class="atlas-place-abilities">${(place.abilities||[]).map(a=>`<span>${esc(a)}</span>`).join('')}${(place.skills||[]).map(a=>`<span>${esc(a)}</span>`).join('')}</div><div class="atlas-in-progress"><strong>先认识这个地方。</strong><p>这里还没有可操作的挑战。开放后，将按身体、专项技能和环境条件进入路线。</p></div><button class="atlas-primary" data-atlas-action="close">继续看世界 ${icon('earth')}</button></div>`;}
export function everestScreen({variant,plan,access,altitude,backTarget='世界',saved=false}){
 const winter=variant==='winter',missing=access.requirements.find(r=>!r.met),hint=access.allowed?'身体与技能已就绪':missing?.id==='altitude'?`当前${Number.isFinite(altitude)?altitude.toLocaleString():'未配置'}米级 · 需要7,000米级`:access.reason;
 const routeIcon='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19 10 11l4 3 5-9M4 19h2M18 5h2"/><circle cx="10" cy="11" r="1.4"/><circle cx="14" cy="14" r="1.4"/></svg>';
 const moreIcon='<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>';
 return `<section class="screen detail-v6 detail-v8 detail-map-page ${winter?'is-winter':''}" data-reference="local"><div class="terrain-wrap"><div id="terrain-preview" style="container-type:size;background:center/cover no-repeat url('${MASSIF_OPENING_PREVIEW}')" aria-label="珠穆朗玛峰三维地形预览"><img class="massif-opening" src="./assets/massif-preview/opening.webp" fetchpriority="high" alt="从昆布冰川西侧观察珠峰、洛子峰与努子峰西棱的地形" style="position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover;object-position:center;color:transparent">${openingSummitMarkup()}<small class="massif-load-note" role="status" style="position:absolute;left:18px;top:76px;color:#f0f4f5;font:11px/1.2 system-ui;text-shadow:0 1px 4px #132334;pointer-events:none">正在展开珠峰地形…</small></div></div>
 <header class="summit-header destination-header"><button class="destination-back" data-action="world" aria-label="返回${esc(backTarget)}">${icon('arrow-left')}<span>${esc(backTarget)}</span></button><button class="destination-window" data-action="departure-sheet" aria-label="调整季节、游戏天气与出发时间"><span class="destination-window-copy"><span class="destination-window-heading"><span id="detail-environment-season">${winter?'冬季':'夏季'}</span><strong id="detail-window-time">${esc(plan.departure?.time||plan.time||'05:00')} · ${esc(plan.preview.departureLight)}</strong></span><small id="detail-window-weather">${esc(plan.preview.temperatureRange)} · 游戏天气</small></span>${icon('chevron-down')}</button><button class="destination-more" data-action="more-destination" aria-label="更多地点工具，含练习、视角、路线说明与数据来源">${moreIcon}</button></header>
 <div class="destination-map-tools"><button class="destination-route-view" data-action="destination-route" aria-label="查看珠峰南坡路线说明">${routeIcon}<span>南坡路线图</span></button></div>
 <div id="route-focus-note" class="summit-focus-note hidden" aria-live="polite"></div>
 <section class="summit-dock destination-dock" aria-label="所选路线与出发"><div class="destination-route-title"><h1>珠峰南坡</h1><span class="destination-summit-height">8,848.86 m</span></div><p class="destination-caption">越过昆布冰瀑，沿洛子壁走向峰顶。</p><p class="destination-access-reason" id="detail-access-reason" ${access.allowed||saved?'hidden':''}>${esc(hint)}</p><button class="primary destination-depart" data-action="start-journey" id="detail-primary">${saved?'继续这趟旅程':access.allowed?'进入大本营':winter?'查看冬季条件':'查看出发条件'}</button></section>
 <div class="destination-legacy" hidden inert aria-hidden="true"><span id="detail-season-state">${winter?'冬季进阶':'夏季体验'}</span><span id="detail-access-hint">${esc(hint)}</span><span id="model-state" aria-live="polite">正在走进山脉</span><span id="terrain-retry"></span></div></section>`;
}
export function departureContent({config,forecast}){
 return `<div class="atlas-sheet-handle" data-sheet-handle aria-hidden="true"><span></span></div><header class="atlas-sheet-header"><div><span>这一程，从何时开始</span><h2>选择出发窗口</h2></div><button class="atlas-close" data-modal="0" aria-label="关闭天气与出发时间">${icon('x')}</button></header><div class="summit-sheet-body summit-departure-body"><div class="departure-season-switch game-segment" role="group" aria-label="选择路线季节"><button data-departure-variant="summer" aria-pressed="${config.variant!=='winter'}">夏季</button><button data-departure-variant="winter" aria-pressed="${config.variant==='winter'}">冬季</button></div><p class="summit-sheet-lead">途中天气随山中时间变化。确认后应用这次选择。</p><div class="two-col date-row"><label>游戏日期<input id="departure-date" type="date" value="${config.date}" min="${config.variant==='winter'?'2026-12-01':'2026-06-01'}" max="${config.variant==='winter'?'2027-02-28':'2026-08-31'}"></label><label>出发时段<select id="departure-hour">${['01:00','05:00','09:00','13:00','17:00','21:00'].map(h=>`<option ${h===config.hour?'selected':''}>${h}</option>`).join('')}</select></label></div><div id="forecast-card">${forecast}</div></div><footer class="summit-departure-actions"><button class="primary summit-sheet-confirm" data-action="apply-departure">应用出发条件 ${icon('check')}</button></footer>`;
}
export function routeContent({locate=true}={}){
 return `<div class="atlas-sheet-handle" data-sheet-handle aria-hidden="true"><span></span></div><header class="atlas-sheet-header"><div><span>珠峰南坡 · 这一程的难关</span><h2>沿山脉，走向峰顶</h2></div><button class="atlas-close" data-modal="0" aria-label="关闭路线介绍">${icon('x')}</button></header><div class="summit-sheet-body"><figure class="fg-everest-map"><a href="./assets/destination-guides/everest-contours.png" target="_blank" rel="noopener"><img src="./assets/destination-guides/everest-contours.webp" alt="珠峰等高线、南坡历史登山线路与营地"></a><figcaption>南坡历史路线 · 等高距 100 m</figcaption></figure><p class="summit-sheet-lead">大本营 → 西冰斗 → 洛子壁 → 南坳 → 峰顶。沿山路单程约 ${(summitSurfaceProfile.at(-1)[1]/1000).toFixed(1)} 公里。可以沿途存档，分次登顶，再沿原路回营。</p><div class="summit-route-list">${[['01','route-bridge','昆布冰瀑','扣上保护绳，侧移保持平衡，迈到冰隙对岸'],['02','route-wall','洛子冰壁','在壁脚扣上升降器，顺绳攀升，松杆歇臂'],['03','route-ridge','顶峰山脊','过风口时压低重心，为回程留下氧气']].map(([n,id,name,desc])=>`<button ${locate?`data-route-stop="${id}"`:'disabled aria-describedby="massif-route-note"'}><span>${n}</span><div><strong>${name}</strong><small>${desc}</small></div>${locate?icon('arrow-up-right'):''}</button>`).join('')}</div><p class="atlas-sheet-footnote" id="massif-route-note">${locate?'轻触路段，在山体上查看位置。':'当前为定点环视，可在等高线图中查看线路。'}挑战点为路线区段示意。</p><button class="atlas-text-button" data-action="everest-stories">地点资料与拓展阅读 ↗</button><button class="atlas-text-button" data-action="route-access">查看身体、技能与经历条件 ${icon('chevron-right')}</button></div>`;
}
