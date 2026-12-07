import {getDiscoveryCover} from './destination-discovery.mjs?build=khumbu-field-30';
import {PLACE_ATLASES} from './assets/place-atlases/catalog.mjs?build=v21.2-20261105-route-stories';
import {destinationViewFor} from './destination-view.mjs?build=v21.2-20261105-route-stories';
import {previewImageryFor} from './preview-imagery.mjs?build=khumbu-field-30';
import {COAST_PREVIEW_MEDIA} from './coast-preview-media.mjs?build=v21.2-20261105-route-stories';
import {MOUNTAIN_PREVIEW_MEDIA} from './mountain-preview-media.mjs?build=v21.2-20261105-route-stories';

// Authored observation frames, not surveyed venue bearings or playable routes.
import {SCANNED_MEDIA} from './scanned-destinations.mjs?build=v21.2-20261105-route-stories';
const activities=Object.freeze({
 mountaineering:{label:'山地观察',subject:'山势与峰线',primary:[18000,-34,54],context:[32000,-78,58],views:['山势','俯瞰地形'],boundary:'观察真实高程与历史影像。未标出的攀登线路、补给点与通行条件尚未核准。'},
 hiking:{label:'徒步地形',subject:'地形与步道周边',primary:[11000,-42,56],context:[26000,-78,58],views:['沿途地势','周边地形'],boundary:'观察已记录的起点或地理参照。没有路线几何时，不绘制推测的步道走向。'},
 diving:{label:'水域观察',subject:'潜点与周边水域',primary:[18000,-72,58],context:[36000,-84,60],views:['潜点周边','周边地形'],boundary:'当前可观察水面、岸线与历史影像；水下实景需从具名影像入口查看。可交互下潜暂未开放，不推断当前水深、能见度或潜水路线。'},
 tennis:{label:'场地观察',subject:'场地与周边',primary:[1800,-68,46],context:[6500,-76,54],views:['场地周边','周边地势'],boundary:'地理影像不等于球场三维模型。场地布局、白线和入口未核准时不补画；已取得的历史实景图可单独全幅观察。'},
 skiing:{label:'雪场地形',subject:'山势与雪场周边',primary:[13000,-42,54],context:[28000,-78,58],views:['山势','俯瞰雪场区域'],boundary:'观察雪场所在山势；历史影像不代表当季积雪。没有核准线路时不绘制雪道、缆车或赛事布局。'},
 citywalk:{label:'地标观察',subject:'地标与街区',primary:[4200,-58,52],context:[10000,-76,58],views:['地标周边','街区关系'],boundary:'观察地标位置与周边地理关系。地表影像不代表建筑精模、室内或一条已开放的步行路线。'},
 surfing:{label:'海岸观察',subject:'海湾与岸线',primary:[10000,-58,58],context:[26000,-78,60],views:['海湾','沿岸地形'],boundary:'观察具名海岸与历史影像；不推断当前浪况、浪峰位置或现实起乘点。'},
});
const rows=value=>Array.isArray(value)?value:[];

export const ACTIVITY_PREVIEW_MEDIA=Object.freeze({
 ...SCANNED_MEDIA,
 ...COAST_PREVIEW_MEDIA,
 ...MOUNTAIN_PREVIEW_MEDIA,
 paris:Object.freeze({id:'bir-hakeim-panorama-2006',path:'./assets/activity-preview/bir-hakeim-360.jpg',lowResolutionPath:'./assets/activity-preview/bir-hakeim-360-2048.jpg',label:'360环视',subject:'比尔哈凯姆桥下 · 巴黎',captureDate:'2006-12-05',kind:'panorama',projection:'equirectangular',author:'Alexandre Duret-Lutz',license:'CC BY-SA 2.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/2.0/',sourceUrl:'https://commons.wikimedia.org/wiki/File:Pont_de_Bir-Hakeim_December_2006.jpg',provenanceUrl:'./assets/activity-preview/sources.json'}),
 silfra:Object.freeze({id:'silfra-underwater-2012',path:'./assets/activity-preview/silfra-underwater.jpg',label:'水下实景',subject:'Silfra裂缝中的潜水者',captureDate:'2012-08-26',kind:'photograph',author:'Thomei08',license:'Public domain',licenseUrl:'https://commons.wikimedia.org/wiki/Commons:Public_domain',sourceUrl:'https://commons.wikimedia.org/wiki/File:SCUBA_Silfra.jpg',provenanceUrl:'./assets/activity-preview/sources.json'}),
 'surf-ericeira':Object.freeze({id:'ribeira-dilhas-2019',path:'./assets/activity-preview/ribeira-dilhas.jpg',label:'海岸实景',subject:'Ribeira d’Ilhas海岸 · 埃里塞拉',captureDate:'2019-05-11',kind:'photograph',author:'Henriquehsantos',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',sourceUrl:'https://commons.wikimedia.org/wiki/File:Ribeira_d%27Ilhas.jpg',provenanceUrl:'./assets/activity-preview/sources.json'}),
 'monte-carlo-country-club':Object.freeze({id:'monte-carlo-court-2008',path:'./assets/activity-preview/monte-carlo-court.jpg',label:'球场与海面',subject:'蒙特卡洛乡村俱乐部 · Rainier III球场',captureDate:'2008-04-21',kind:'photograph',author:'Nicolas Richoffer (Nikeush)',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',sourceUrl:'https://commons.wikimedia.org/w/index.php?title=File:Monte-Carlo_Masters.jpg&oldid=1098762236',provenanceUrl:'./assets/activity-preview/sources.json'}),
 praslin:Object.freeze({id:'anse-lazio-photograph',path:'./assets/destinations/praslin.webp',label:'海滩实景',subject:'安塞拉齐奥海滩',captureDate:null,kind:'photograph',author:'Radosław Botev / Fundacja Nomos',license:'CC BY 3.0 PL',licenseUrl:'https://creativecommons.org/licenses/by/3.0/pl/deed.en',sourceUrl:'https://commons.wikimedia.org/wiki/File:Anse_Lazio_Praslin_2.jpg',provenanceUrl:'./assets/destinations/sources.json'}),
});

// Prefetch and presentation must ask for the identical URL. The compact
// panorama remains a complete 2:1 sphere, including on high-DPR phones.
export function previewMediaPath(item,{width=globalThis.innerWidth,device=globalThis.navigator}={}){
 if(!item)return null;
 if(item.origin==='editorial'&&device?.connection?.saveData)return item.cardPath||item.path;
 const compact=Number.isFinite(width)&&width<=720;
 const modest=(device?.deviceMemory>0&&device.deviceMemory<=4)||(device?.hardwareConcurrency>0&&device.hardwareConcurrency<=4);
 return item.lowResolutionPath&&(compact||modest||device?.connection?.saveData)?item.lowResolutionPath:item.path;
}

export function previewSourceURL(value,{local=false}={}){
 if(typeof value!=='string')return null;
 if(local&&/^\.\/assets\/[a-zA-Z0-9_./%-]+$/.test(value)&&!value.includes('..'))return value;
 try{const url=new URL(value);return url.protocol==='https:'?url.href:null;}catch{return null;}
}

function focusPoint(value,id){
 if(!value||!Number.isFinite(value.lat)||!Number.isFinite(value.lon)||Math.abs(value.lat)>90||Math.abs(value.lon)>180)return null;
 return {id:String(value.id||id),label:String(value.label||'观察点'),lat:value.lat,lon:value.lon,scope:String(value.scope||'geographic-reference'),sourceUrl:previewSourceURL(value.sourceUrl)};
}

// Optional long-reading schema: chapters contain text/facts/links, each with
// sourceUrls. A contour image additionally needs an explicit source, interval
// and vertical datum. This module never invents contours or supply/route data.
function readingChapters(value){
 if(!Array.isArray(value?.chapters))return [];
 return value.chapters.flatMap((chapter,index)=>{
  if(!chapter||typeof chapter!=='object')return [];
  const sourceUrls=rows(chapter.sourceUrls).map(v=>previewSourceURL(v,{local:true})).filter(Boolean);
  if(!chapter.title||!sourceUrls.length)return [];
  const paragraphs=rows(chapter.paragraphs).filter(v=>typeof v==='string'&&v.trim());
  const facts=rows(chapter.facts).filter(v=>v&&typeof v.label==='string'&&(typeof v.value==='string'||Number.isFinite(v.value))).map(v=>({label:v.label,value:String(v.value),unit:typeof v.unit==='string'?v.unit:''}));
  const links=rows(chapter.links).flatMap(link=>{if(!link)return [];const url=previewSourceURL(link.url,{local:true});return url&&link.label?[{url,label:String(link.label)}]:[];});
  const map=chapter.map,imageUrl=previewSourceURL(map?.imageUrl,{local:true}),sourceUrl=previewSourceURL(map?.sourceUrl,{local:true});
  const contour=map?.kind==='contours'&&imageUrl&&sourceUrl&&Number.isFinite(map.intervalMetres)&&map.intervalMetres>0&&typeof map.verticalDatum==='string'&&map.verticalDatum.trim()?{imageUrl,sourceUrl,intervalMetres:map.intervalMetres,verticalDatum:map.verticalDatum,caption:String(map.caption||'等高线资料图')}:null;
  return [{id:String(chapter.id||`reading-${index}`),title:String(chapter.title),paragraphs,facts,links,sourceUrls,contour}];
 });
}

export function activityPreviewFor(place,{reading=place?.previewProfile?.reading}={}){
 if(!place||typeof place.id!=='string'||!place.id||place.visible===false)throw new TypeError('地点尚未展开，不能进入预览');
 const profile=place.previewProfile||{},fallback=place.kind==='city'?'citywalk':place.kind==='diving'?'diving':['mountain','polar'].includes(place.kind)?'mountaineering':'hiking';
 const activity=activities[profile.activity]?profile.activity:fallback,definition=activities[activity];
 const main=focusPoint(profile.focus,'primary')||focusPoint({...place,label:place.shortName||place.name},'primary');
 if(!main)throw new TypeError('地点缺少有效的地理观察点');
 const focuses=[main];
 for(const entry of rows(profile.keyPoints)){const point=focusPoint(entry,`focus-${focuses.length}`);if(point&&!focuses.some(p=>Math.abs(p.lat-point.lat)<1e-8&&Math.abs(p.lon-point.lon)<1e-8))focuses.push(point);}
 const cover=getDiscoveryCover(place);
 const photo=ACTIVITY_PREVIEW_MEDIA[place.id]||(cover?.path?{
  ...cover,id:place.id+'-photograph',kind:'photograph',origin:cover.kind==='scan-render'?'scan-render':'editorial',
  path:cover.largePath||cover.path,cardPath:cover.path,provenanceUrl:'./assets/editorial-covers/sources.html',
  label:cover.scope==='surroundings'?'周边实景':'地点实景',
 }:null),existing=destinationViewFor(place),imagery=previewImageryFor(place.id,main);
 const camera=(frame,index)=>({range:frame[0],pitch:frame[1],fov:frame[2],minimumClearance:700,surfaceFocus:['diving','surfing'].includes(activity)||['island','diving'].includes(place.kind)?'sea-or-land':'terrain',...(Number.isFinite(profile.heading)?{heading:profile.heading}:{}),...(imagery?.primary&&index===0?{...imagery.primary,minimumClearance:imagery.minimumClearance}:{}),...(place.id==='everest'&&index===0?existing:{})});
 const sourceUrls=[...new Set([main.sourceUrl,...rows(profile.sourceUrls).map(v=>previewSourceURL(v))].filter(Boolean))];
 return {id:place.id,name:String(place.shortName||place.name||main.label),activity,activityLabel:definition.label,subject:profile.subject||definition.subject,focuses,
  views:[{id:'primary',label:definition.views[0],camera:camera(definition.primary,0)},{id:'context',label:definition.views[1],camera:camera(definition.context,1)}],
  media:photo,atlas:PLACE_ATLASES[place.id]||null,panoramaStill:photo?.kind==='panorama'?{path:`./assets/activity-preview/panorama-stills/${place.id}.webp`,subject:photo.subject,captureDate:photo.captureDate}:null,coverage:String(profile.coverage||'geographic-reference'),limitation:typeof profile.limitations==='string'?profile.limitations:'地理参考锚点，非现实路线或入口。',boundary:profile.boundary||definition.boundary,
  sourceUrls,chapters:readingChapters(reading),imagery:imagery?{source:imagery.source.label,license:imagery.source.license,provenanceUrl:imagery.source.provenance}:null,hasRoute:profile.route!==null&&profile.route!==undefined};
}

export function activityCameraRequest(preview,{viewId='primary',focusId=preview.focuses[0].id}={}){
 const view=preview.views.find(p=>p.id===viewId),focus=preview.focuses.find(p=>p.id===focusId);
 if(!view||!focus)throw new RangeError('观察视角或焦点不存在');
 return {kind:'focus',placeId:preview.id,activity:preview.activity,focus:{...focus},camera:{...view.camera},reason:viewId==='context'?'surroundings':'activity-focus'};
}
