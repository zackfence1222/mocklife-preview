import {mainTabBar} from './field-atlas/design/global-editorial.mjs';
import {symbol} from './field-symbols.mjs';
import {skillInstruments,bodyInstruments} from './profile-instruments.mjs';
import {getParticipant} from './participant.mjs?build=v21.2-20261105-route-stories';
import {QUALIFICATION_TRACKS} from './world-catalog.mjs?build=khumbu-field-30';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=name=>`<span class="icon" style="--icon:url('./assets/icons/${name}.svg')" aria-hidden="true"></span>`;
export function navigation(active){return mainTabBar(active==='world'?'globe':active);}
export function worldCard(place,saved){
 const hidden=place.visible===false,preview=place.state==='preview'||(!place.playable&&!hidden);
 return `<div class="dock-grip" aria-hidden="true"></div><div class="dock-place"><div class="dock-photo ${hidden?'unseen':''}">${!hidden&&place.photo?`<img src="${escape(place.photo)}" alt="${escape(place.name)}实景" width="80" height="80">`:icon('earth')}</div><div class="dock-copy"><div class="dock-eyebrow">${hidden?'探索边界':escape(place.region)}<span>${hidden?'尚未开启':preview?'地点预览':'可以出发'}</span></div><h2>${hidden?'世界，还在等你发现':escape(place.name)}</h2><p>${hidden?'在「我的」开启探索护照，可查看境外地点。':preview?'实景与地点介绍已开放，挑战路线筹备中。':escape(place.subtitle||'南坡路线 · 3 个必经挑战')}</p></div></div><div class="dock-actions"><button class="primary" data-action="${hidden?'passport':preview?'place-preview':'detail'}" ${preview?`data-place-preview="${escape(place.id)}"`:''}>${hidden?'探索护照设置':preview?'看看这个地方':'查看珠峰路线'} ${icon('arrow-up-right')}</button>${saved&&place.id==='everest'?`<button class="dock-resume" data-action="restore" aria-label="继续珠峰旅程">${icon('play')}</button>`:''}</div>`;
}
export function worldScreen({progress,selectedId,saved}){
 const selected=progress.places.find(p=>p.id===selectedId)||progress.places[0];
 return `<section class="screen world-v5"><div id="world-globe" aria-label="可旋转的地球"><div class="earth-loading"><span></span><p>正在展开你的世界</p></div></div><header class="world-header"><div class="world-brand">${icon('earth')}<strong>寰行</strong><span>MOCKLIFE</span></div><button class="world-collection" data-action="world-list" aria-label="打开地点列表">${icon('sliders-horizontal')}地点</button></header><div class="world-heading"><p>用你的分身，走进真实的世界</p><h1>下一段经历，<br>从这里出发。</h1></div><div class="world-progress"><span class="status-dot"></span>${progress.discoveredCount} / ${progress.total} 地点已发现</div><div class="globe-tools"><button data-globe="reset" aria-label="重置地球视角">${icon('rotate-ccw')}</button><button data-globe="zoomIn" aria-label="放大地球">${icon('zoom-in')}</button><button data-globe="zoomOut" aria-label="缩小地球">${icon('zoom-out')}</button></div><div class="world-globe-note"><span id="globe-state">真实地球影像</span><button data-action="world-source" aria-label="地球来源与探索规则">影像与规则</button></div><section class="world-dock" id="world-dock" aria-label="当前选中地点">${worldCard(selected,saved)}</section>${navigation('world')}</section>`;
}
export function profileScreen({config,history,saved,panel='body',travel,progress,passportListReturn=false,profilePortrait=false}){
 const portraitControl=profilePortrait
  ? '<button hidden type="button" class="avatar-portrait-action" aria-controls="avatar-viewer" aria-expanded="false">看面容</button>'
  : `<button hidden class="avatar-rotate" data-action="avatar-reset" aria-label="重置分身观察角度">${icon('rotate-ccw')}</button>`;
 const still=profilePortrait?'./portrait/expedition-profile.webp?rev=0cc63a369d28':'./assets/participant/climber-profile.webp';
 const person=getParticipant({bodyId:config.body,techniqueId:config.technique}),full=history.filter(h=>!h.practice),completed=full.filter(h=>h.outcome==='complete').length;
 return `<section class="screen scroll profile-v5"><header class="profile-header"><div><span>寰行</span><h1>我的分身</h1></div><button class="iconbtn" data-action="profile-settings" aria-label="切换试玩档案">${icon('sliders-horizontal')}</button></header><div class="avatar-stage"><div id="avatar-viewer" data-profile-view="still" aria-label="珠峰造型分身预览"><img class="profile-avatar-still" src="${still}" width="640" height="512" alt="红色登山服与头盔的珠峰分身"></div><div class="avatar-title"><span class="source-pill">分身预设</span><h2>${escape(person.bodyName)}</h2></div>${portraitControl}<span class="avatar-note">${profilePortrait?'分身静像 · 预设穿戴':'人物参考图 · 未显示当前穿戴'}</span></div><div class="profile-content">${saved?`<button class="resume-card" data-action="restore"><span>${icon('play')}珠峰旅程已暂停 · 继续现场</span>${icon('chevron-right')}</button>`:''}<div class="profile-segments" aria-label="分身数据分类">${[['body','身体'],['skills','技能'],['travel','资历']].map(([id,label])=>`<button data-profile-panel="${id}" class="${panel===id?'active':''}" aria-pressed="${panel===id}">${symbol(id)}<span>${label}</span></button>`).join('')}</div><div id="profile-data">${profileData({person,travel,panel,passportListReturn})}</div><div class="profile-records"><button class="profile-history" data-action="journeys"><span>${symbol('history')}旅程记录</span><strong>${full.length} ›</strong></button><span>${symbol('summit')}登顶返回 ${completed}</span></div></div>${navigation('profile')}</section>`;
}
function qualificationTrack(track,travel){
 const value=travel[track.field],altitude=track.id==='highAltitude';
 const current=altitude
  ?track.levels.findLastIndex(level=>Number.isFinite(value)&&level.id<=value)
  :track.levels.findIndex(level=>level.id===value);
 const recorded=altitude&&Number.isFinite(value)?`${value.toLocaleString('zh-CN')} m`:track.levels[current]?.name;
 const summary=recorded?(altitude?'预设 ':'当前 ')+recorded:'尚无记录';
 const steps=track.levels.map((level,index)=>{
  const state=index===current?'current':index<current?'reached':'pending';
  const status={current:'当前等级',reached:'已达到',pending:'未记录'}[state];
  return `<li data-tier-state="${state}" ${state==='current'?'aria-current="step"':''}><span class="tier-marker" aria-hidden="true">${state==='reached'?icon('check'):''}</span><strong>${escape(level.name)}</strong>${level.detail?`<small>${escape(level.detail)}</small>`:''}<span class="sr-only">${status}</span></li>`;
 }).join('');
 return `<section class="qualification-track" data-track="${escape(track.id)}"><header><h3>${escape(track.name)}</h3><span>${escape(summary)}</span></header><ol aria-label="${escape(track.name)}等级" role="list">${steps}</ol>${altitude?`<button class="subtle-link" data-action="qualification-settings">选择起步经历 ${icon('chevron-right')}</button>`:''}</section>`;
}
export const passportRangeLabel=on=>on?'全球地点可见':'仅显示境内地点';
export function profileData({person,travel,panel,passportListReturn=false}){
 if(panel==='skills')return skillInstruments(person);
 if(panel==='travel')return `<div class="passport-setting">
  <button type="button" class="passport-switch" role="switch" aria-label="探索护照" aria-describedby="passport-visible-range" data-action="toggle-passport" aria-checked="${travel.passport}">
   <span class="passport-name">${icon('earth')}<strong>探索护照</strong></span>
   <span class="game-switch-value" data-passport-value aria-hidden="true">${travel.passport?'开启':'关闭'}</span>
   <span class="game-switch-track" aria-hidden="true"><i></i></span>
  </button><p id="passport-visible-range" aria-live="polite">${passportRangeLabel(travel.passport)}</p>
  ${passportListReturn?`<button class="subtle-link" data-action="return-place-browser">返回地点列表 ${icon('chevron-right')}</button>`:''}
 </div>${QUALIFICATION_TRACKS.map(track=>qualificationTrack(track,travel)).join('')}`;
 return bodyInstruments(person);
}
export function placePreview(place,nav){return `<section class="screen scroll place-preview-v5"><header class="topbar"><button class="iconbtn" data-action="world" aria-label="返回世界">${icon('arrow-left')}</button><strong class="brand">${escape(place.name)}</strong></header><div class="preview-photo"><img src="${escape(place.photo)}" alt="${escape(place.name)}真实照片"><span>已发现 · 地点预览</span><div><p>${escape(place.region)}</p><h1>${escape(place.name)}</h1></div></div><div class="page-content"><p class="preview-description">${escape(place.description)}</p><div class="preview-status"><strong>下一条路线，正在筹备</strong><p>现在可以认识这个地方。可操作的挑战开放后，再带分身来体验。</p></div><h2>这里会用到什么</h2><div class="preview-abilities">${(place.abilities||[]).map(a=>`<span>${escape(a)}</span>`).join('')}${(place.skills||[]).map(a=>`<span>${escape(a)}</span>`).join('')}</div><button class="primary" data-action="world">继续探索地球 ${icon('earth')}</button></div>${nav}</section>`;}
