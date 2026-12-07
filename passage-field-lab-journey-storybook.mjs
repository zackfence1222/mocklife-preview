import {filmMarkup} from './field-lab-khumbu-film.mjs?build=alpine-field-20261105-r5';
import {journeyRouteAt} from './passage-everest-journey-geometry.mjs?build=everest-required-passages-v1';
import {ROUTE_STORIES,KHUMBU_ROUTE_CHANGE} from './everest-route-stories.mjs?build=v21.2-20261105-route-stories';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const crossings={'route-bridge':'昆布梯桥','route-wall':'洛子壁','route-ridge':'顶峰山脊'};
const clockStamp=t=>typeof t==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(t);
const byId=new Map(ROUTE_STORIES.map(s=>[s.id,s]));
export function createStorybook(saved={}){
 const restore=list=>new Set((Array.isArray(list)?list:[]).filter(id=>byId.has(id)));
 const visited=restore(saved?.visited),read=restore(saved?.read);
 const log=new Map();
 function add(key,time){
  if(typeof key!=='string'||!clockStamp(time))return;
  const [site,way,...rest]=key.split('/');
  if(!rest.length&&Object.hasOwn(crossings,site)&&['outbound','returning'].includes(way)&&!log.has(key))log.set(key,time);
 }
 for(const row of (Array.isArray(saved?.crossings)?saved.crossings:[]).slice(0,6))if(Array.isArray(row))add(row[0],row[1]);
 let offering=null;
 function update(view,sections=[]){
  if(view.phase!=='active'||view.direction!=='outbound'||view.challenge||view.warningKind||view.availableCommands.includes('engage')||view.routeDistanceM>4)return null;
  const section=sections.find(s=>s.id===view.sectionId);
  if(!section)return null;
  const [start,end]=section.gameRangeM;
  const progress=(view.gameStationM-start)/(end-start);
  const story=ROUTE_STORIES.find(s=>s.sectionId===section.id&&progress>=s.zone[0]&&progress<=s.zone[1]);
  if(!story){offering=null;return null;}
  if(read.has(story.id)||visited.has(story.id)&&offering!==story.id)return null;
  visited.add(story.id);offering=story.id;return story;
 }
 return {
  update, snapshot:()=>({visited:[...visited],read:[...read],crossings:[...log]}),
  recordCrossings(view,previous){
   // A legacy save may already contain a passage. Never invent a time for
   // actions that we did not observe in this journey.
   if(!previous||previous.passedChallenges.length===view.passedChallenges.length)return;
   for(const key of view.passedChallenges)if(!previous.passedChallenges.includes(key))add(key,view.clock.time);
  },
  returnMemory(id){const time=log.get(id+'/outbound');return time?'去程 '+time+'，你从这里经过':'';},
  journal(){
   if(!log.size)return '';
   const rows=Object.entries(crossings).filter(([id])=>log.has(id+'/outbound')||log.has(id+'/returning')).map(([id,label])=>`<li><strong>${label}</strong><span>${[log.has(id+'/outbound')?'上行 '+log.get(id+'/outbound'):'',log.has(id+'/returning')?'返程 '+log.get(id+'/returning'):''].filter(Boolean).join('　·　')}</span></li>`).join('');
   return `<details class="ee-journey-journal"><summary>我走过的地方</summary><ul>${rows}</ul></details>`;
  },
  get(id){return visited.has(id)?byId.get(id):null;},
  markRead(id){if(visited.has(id))read.add(id);},
  archive(){
   if(!visited.size)return '';
   const items=ROUTE_STORIES.filter(s=>visited.has(s.id)).map(s=>`<button type="button" data-ee-story="${esc(s.id)}"><small>${esc(s.label)}</small><span>${esc(s.title)} ↗</span></button>`).join('');
   return `<details class="ee-story-archive"><summary>沿途故事 · ${visited.size}</summary>${items}</details>`;
  }
 };
}

function crossingSketch(flat=false){
 const d=KHUMBU_ROUTE_CHANGE;
 return `<${flat?'section':'details'} class="ee-route-sketch">${flat?'':'<summary>'+esc(d.title)+'</summary>'}<figure><svg viewBox="0 0 330 108" role="img" aria-label="区域风险示意，左侧路径靠冰肩，右侧路径绕过冰塔和裂隙，不是实测轨迹"><defs><linearGradient id="ee-sketch-ice" x2=".8" y2="1"><stop stop-color="#afc0c5"/><stop offset="1" stop-color="#52686f"/></linearGradient></defs><rect width="330" height="108" fill="#1a3039"/><path d="M0 83 20 70 42 37 57 17 71 12 88 33 105 38 125 68 142 82V108H0Z" fill="url(#ee-sketch-ice)"/><path d="m36 65 19-27 10-13 10 6 7 10m-10-4 12 17 18 14m-44-15-6 14" fill="none" stroke="#d6e0dd" opacity=".6"/><g fill="#748e99"><path d="m207 75 10-21 9 4 2 20zm16-8 7-26 10 3 6 26zm34 19 6-18 10 4 4 16z"/></g><path d="m165 102-8-15 4-3-7-10m84 21 8-5 3 4 12-7" stroke="#aabfc3" fill="none"/><path d="M142 98Q122 83 109 60T102 30" fill="none" stroke="#dfc3a2" stroke-width="2.5" stroke-dasharray="5 3"/><path d="M149 99C170 91 165 77 183 68S213 67 205 55 188 43 210 31" fill="none" stroke="#ccdecf" stroke-width="2.5"/><g fill="#f1eee0" font-size="11"><text x="10" y="20">西肩</text><text x="94" y="18">北缘</text><text x="195" y="18">冰瀑中央</text></g></svg><figcaption>区域关系示意 · 不是可导航轨迹</figcaption></figure><dl>${[d.rim,d.central].map(row=>`<div><dt>${esc(row.name)}</dt><dd>${esc(row.gain)}；${esc(row.cost)}。</dd></div>`).join('')}</dl><p>${esc(d.event)}</p><p>${esc(d.change)}</p><a href="${esc(d.source.url)}" target="_blank" rel="noopener noreferrer">${esc(d.source.label)} ↗</a></${flat?'section':'details'}>`;
}
export function storyMarkup(story,lookButton=''){
 if (story.id === 'khumbu-icefall-doctors') {
   return `<div class="ee-story-page"><h2>冰瀑里的两条路</h2>
     ${filmMarkup()}<details class="ee-film-notes"><summary>图解与史料</summary>
     ${crossingSketch(true)}<p>${esc(story.body)}</p><a href="${esc(story.source.url)}" target="_blank" rel="noopener noreferrer">${esc(story.source.label)} ↗</a><p class="ee-film-credit">影像：Copernicus Sentinel 2024；地图：© OpenStreetMap 贡献者。地面照片：AngeliSherpa，CC BY-SA 4.0。金线为归档地图线，2014 旧线与 2015 拟议线仅说明区域走向。</p><a href="./media/icefall/credits.html" target="_blank" rel="noopener">影像与路线出处 ↗</a>${lookButton}</details></div>`;
 }

 return `<div class="ee-story-page"><p class="ee-story-byline">${esc(story.year)}　·　${esc(story.label)}一带</p><h2>${esc(story.title)}</h2><p>${esc(story.body)}</p><blockquote>${esc(story.look)}</blockquote><a href="${esc(story.source.url)}" rel="noopener noreferrer" target="_blank">${esc(story.source.label)} ↗</a>${story.id==='khumbu-icefall-doctors'?crossingSketch():''}</div>`;
}

const sights={
 'khumbu-icefall-doctors':['望向前路',1], 'western-cwm-rope-bridge':['回望谷口',-1],
 'lhotse-ang-nyima':['望向上坡',1], 'south-col-two-silhouettes':['望向山脊',1], 'summit-ridge-oxygen-tube':['回望来路',-1]
};
// Only look towards the route in this edition, not a claimed historic GPS point.
export function storySightline(id,route,station,position){
 const s=sights[id];if(!s||!route?.points?.length)return null;
 const p=journeyRouteAt(route,Math.max(0,Math.min(route.lengthM,station+s[1]*10))).position;
 const dx=p[0]-position[0],dz=p[2]-position[2];if(Math.hypot(dx,dz)<.25)return null;
 return {label:s[0],heading:Math.atan2(dx,dz)};
}
