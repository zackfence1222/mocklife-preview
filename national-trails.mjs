import {CYGNES_TRAIL} from './cygnes-route.mjs';
import {ANACAPA_CROSSING_TRAIL} from './anacapa-crossing-route.mjs';
const fullRoutes={cygnes:CYGNES_TRAIL,'anacapa-crossing':ANACAPA_CROSSING_TRAIL};
const longAtPin={paris:'cygnes',anacapa:'anacapa-crossing'};
const alternatives={cygnes:'birhakeim',birhakeim:'cygnes','anacapa-crossing':'anacapa',anacapa:'anacapa-crossing'};
export const preferredTrail=id=>longAtPin[id]||fieldId(id);
export const alternateTrail=id=>alternatives[id];
export function routeAtPin(pin, requested) {
  const primary=preferredTrail(pin);
  return requested && requested===alternateTrail(primary) ? requested : primary;
}
export const isLongTrail=id=>Object.hasOwn(fullRoutes,id);
import {PARK_TRAILS,PARK_NOTES} from './park-catalog.generated.mjs';
export {PARK_NOTES};
import {TEN_TRAILS} from './ten-trail-catalog.mjs';
// The world, the photo preview and the walking scene use these same place identities.
const asset = id => './assets/national-trails/covers/' + id;
const regions = {
  ...TEN_TRAILS, ...PARK_TRAILS, ...fullRoutes,
  rainier: {
    focus: '40% 50%', thumbHeight: 348,
    name: '弗里蒙特山瞭望塔', area: '雷尼尔山国家公园', short: '弗里蒙特山脊', walkArea:'弗里蒙特山脊', vista:{label:'看雷尼尔雪峰',yaw:-.62,pitch:.07}, english: 'Mount Fremont Lookout',
    start: '北山脊', end: '瞭望塔', activity: 'hiking', region: '华盛顿州',
    subject: '碎岩山脊尽头的防火瞭望塔', invitation: '沿碎岩山脊走向木塔，再转身寻找雷尼尔雪峰。',
    about: '从冰封湖岔路通往瞭望塔的步道绕过弗里蒙特山。本段取临近木塔的一截。旧瞭望塔用于观察山火，在山脊上比周围的碎石先露出屋顶。',
    source: 'https://www.nps.gov/mora/planyourvisit/mount-fremont-lookout.htm',
    lat: 46.9339815, lon: -121.6756252, lengthLimitM: 210, aliases: ['Rainier','Fremont','雷尼尔','弗里蒙特','雷尼尔山','瞭望塔'],
    surface: 'scree', wind: 4.5, tint: '#e3ca94',
  },
  anacapa: {
    focus: '47% 44%', thumbHeight: 348,
    name: '阿纳卡帕岛灵感角', area: '海峡群岛国家公园', short: '灵感角', walkArea:'东阿纳卡帕岛', vista:{label:'看海上岛链',yaw:-1.25,pitch:-.055}, english: 'Inspiration Point',
    start: '海崖草甸', end: '灵感角', activity: 'hiking', region: '加利福尼亚州',
    subject: '从东阿纳卡帕岛西望海崖与岛链', invitation: '穿过海崖上的草甸，看岛链在眼前一层层展开。',
    about: '灵感角位于东阿纳卡帕岛西端。站在高地向西看，海水将眼前连续的轮廓分成一座座岛。这一段只走岛上通往岬角的支线。',
    source: 'https://www.nps.gov/chis/planyourvisit/hiking-anacapa-island.htm',
    lat: 34.0129422, lon: -119.3742023, lengthLimitM: 160, aliases: ['Anacapa','Inspiration Point','Channel Islands','海岛','灵感角','阿纳卡帕'],
    surface: 'soil', wind: 3.6, tint: '#b4d6c7',
  },
  highline: {
    focus: '32% 64%', thumbHeight: 298,
    name: '纽约高线公园', area: '曼哈顿 · 切尔西', short: '第十大道观景台', walkArea:'纽约高线', vista:{label:'看第十大道',yaw:2.64,pitch:-.11}, english: 'Tenth Avenue Square',
    start: '高架花园', end: '第十大道观景台', activity: 'citywalk', region: '纽约',
    subject: '旧铁路高架上的第十大道观景台', invitation: '沿旧高架走到观景窗，看第十大道从脚下穿过。',
    about: '高线沿曼哈顿西侧的旧货运铁路修建。临近西十七街，木质看台往下收拢，钢梁间的窗把街道变成舞台。这里开放高架上的一小段，可停下观看下方的车流。',
    source: 'https://files.thehighline.org/pdf/high-line-map.pdf',
    lat: 40.74400705, lon: -74.00682491, lengthLimitM: 140, aliases: ['High Line','Highline','New York','Tenth Avenue','纽约','高线','城市'],
    surface: 'paving', wind: 1.8, tint: '#edb998',
  },
};
export const NATIONAL_TRAILS = Object.freeze(regions);
const runtimeTrails = new Map();
// Preserve world URLs that were already shared when these places were photo previews.
const existingPins=Object.freeze({birhakeim:'paris',lowerfalls:'yosemite',milford:'milford-sound'});
const walksAtPin=new Map(Object.entries(existingPins).map(([walk,pin])=>[pin,walk]));
export function fieldId(id){return walksAtPin.get(id)||id;}
export function worldId(id){return id==='cygnes'?'paris':id==='anacapa-crossing'?'anacapa':existingPins[id]||id;}
export function registerRuntimeTrail(id, meta) {
  if (!id || !meta) return null;
  const key = fieldId(id);
  const record = Object.freeze({ ...meta });
  runtimeTrails.set(key, record);
  return record;
}
export function getTrail(id){
  const key=fieldId(id);return Object.hasOwn(regions,key)?regions[key]:(runtimeTrails.get(key)||null);
}
export function hasTenWorldContext(id){return Object.hasOwn(TEN_TRAILS,fieldId(id));}
export function isNewTrail(id){return Object.hasOwn(TEN_TRAILS,fieldId(id))||Object.hasOwn(PARK_TRAILS,fieldId(id))||runtimeTrails.has(fieldId(id));}
export function getTrailCover(id) {
  id=fieldId(id);const trail=getTrail(id);
  if(!trail) return null;
  if(trail.cover)return {kind:'photograph',...trail.cover};
  return {kind:'photograph',path:asset(id)+'-thumb.webp',largePath:asset(id)+'.webp',width:464,height:trail.thumbHeight,
    position:trail.focus||'50% 50%',subject:trail.subject,sourceUrl:trail.source};
}
export const TRAIL_PLACES = Object.entries(regions).filter(([id])=>!['birhakeim','anacapa'].includes(id)).map(([id,t])=>{
  const label=t.activity==='citywalk'?'城市漫步':'徒步';
  return {id:worldId(id), name:t.name,shortName:t.name,lat:t.lat,lon:t.lon,kind:t.activity==='citywalk'?'city':'hiking',
    country:t.country||'US',countryName:t.countryName||'美国',parentCity:t.area,region:(t.continentName||'北美洲')+' · '+(t.countryName||'美国'),continent:t.continent||'north-america',continentName:t.continentName||'北美洲',regionCode:t.continent||'north-america',
    locationScope:'viewpoint',coordinateStatus:'source-reference',sourceUrl:t.source,geoSourceUrl:t.source,
    activityType:t.activity,experienceType:t.activity,experienceLabel:label,description:t.about,subtitle:t.subject,teaser:t.invitation,
    contentStatus:'playable',playable:true,previewOnly:false,capability:'field-walk',challengeTitle:t.end,duration:isLongTrail(id)?'全程步行':'短程步行',abilities:[],skills:[],searchAliases:t.aliases,
    previewProfile:{activity:t.activity,focus:{label:t.end,lat:t.lat,lon:t.lon,scope:'viewpoint',sourceUrl:t.source},keyPoints:[],sourceUrls:[...new Set([t.source,...(t.factSources||[])])],subject:t.subject}};
});
