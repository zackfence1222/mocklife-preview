import baseWorks from './interest-works.mjs';
import {JAPAN_WORKS} from './field-atlas/japan-places.mjs';
const works=[...baseWorks,...JAPAN_WORKS];

// Signatures on the new editorial series are demo personas. Photograph credits
// and primary historical sources stay attached to each individual frame.
export const creators = {
  replay: {name:'终场以后', about:'把记得比分的人，带回比赛发生的那座场馆。'},
  seats: {name:'看台最后一排', about:'镜头留给观众、场边和看比赛的人。'},
  finder: {name:'小岚留机位', about:'从银幕走到街角，找一张能自己拍出来的画面。'},
  record: {name:'阿树的 B 面', about:'顺着唱片、歌声和舞台留下的线索找地方。'},
  bench: {name:'木字旁', about:'爱看一双手怎样把材料做成有用的东西。'},
  kitchen: {name:'小碗慢慢吃', about:'从一碗茶、一口小吃开始认识街区。'},
  cabinet: {name:'展柜边上', about:'在展柜边多站一会儿，专挑值得放大的细节。'},
  night: {name:'天黑才带相机', about:'收集临海的露台、亮起来的街道和有意思的视线。'},
  tale: {name:'听故事的小满', about:'把地方传说、舞台角色和讲故事的人放回地图。'},
  island: {name:'阿禾的度假来信', about:'把明信片以外的那一面也留给你看。'},
  desk: {name:'寰行编辑部', about:'从实地影像、场馆档案和公开记录选出的地点作品。'},
};

const aliases = {
  '游戏与玩具':'游戏与电竞', '传统与传说':'民间故事与传统',
  '夜色与街景':'摄影与街景', '摄影与取景':'摄影与街景',
  '特色球场':'赛场与球迷', '旷野生态':'自然观察', '山岳与步道':'山野与攀登',
  '海岛与水下':'海洋与潜水', '度假旅居':'海岛与度假', '城市与建筑':'建筑与城市',
};
export const defaultCreator = {
  '影视与动漫':'finder', '音乐与舞台':'record', '游戏与电竞':'replay', '赛场与球迷':'seats',
  '手艺与设计':'bench', '味道与餐桌':'kitchen', '博物与收藏':'cabinet', '科技与机械':'cabinet',
  '摄影与街景':'night', '书与文字':'tale', '民间故事与传统':'tale', '海岛与度假':'island',
};
const tags = {
  '影视与动漫':'电影 动画 动漫 番剧 巡礼 取景', '音乐与舞台':'歌曲 音乐 黑胶 唱片 乐器 剧院 演出',
  '游戏与电竞':'电子游戏 电竞 游戏 桌游 玩具', '赛场与球迷':'运动 体育 球赛 比赛 看台',
  '味道与餐桌':'美食 餐饮 茶馆 市集 小吃', '手艺与设计':'工艺 手作 设计 印刷 时尚',
  '书与文字':'文学 书 阅读 字体', '摄影与街景':'摄影 机位 城市 夜景 天际线',
  '博物与收藏':'馆藏 博物馆 收藏', '科技与机械':'科技 工业 工程 机械',
  '民间故事与传统':'传说 民俗 民间 文化传统', '建筑与城市':'地标 建筑 城市 古迹',
  '历史与记忆':'历史 事件 遗迹', '海岛与度假':'度假 酒店 选岛 海岛',
  '山野与攀登':'登山 徒步 雪山 路线', '海洋与潜水':'海洋 海岸 潜水',
  '自然观察':'动物 植物 野外 自然',
};
// Classify the subject of an individual work, even where another story at its
// coordinates belongs on a different shelf.
const oldSubjects = {
  '影视与动漫':'paris-inception-bridge',
  '味道与餐桌':'fuji-goraikokan-supply highline-biscuit-freight rusall-rogaro-village b-lofoten-stockfish',
  '手艺与设计':'a-dragon-drain pick-tile-quiz rio-tiles-between-neighbourhoods a-folding-paintings hoian-timber-repair a-late-tapestry a-totem-family',
  '博物与收藏':'a-rope a-lunar-stone a-lighthouse-lens a-correr-wing a-winner-cup',
  '科技与机械':'paris-rouelle-train paris-airport-on-paper a-summer-hours a-signal a-ship-model crissy-returning-tide b-gold-coast-sand-pump b-cozumel-reef-recorder',
  '历史与记忆':'everest-news-runners yongala-safe-number a-bridge-rooster constitution-signers-handwriting b-crissy-inlet b-pacific-rim-lifeline capri-quisisana-clinic',
  '民间故事与传统':'a-thunder-gate thingvellir-spoken-laws beijing-prayer-axis b-huanchaco-reed-boats',
  '摄影与街景':'a-peak-lookout riffelsee-two-mountain-outlines c-still-water c-rock-cloud kyoto-stage-facing anacapa-frenchys-cove c-peak-outline c-spring-moon',
  '赛场与球迷':'c-two-storeys c-drop-in c-mausefalle c-white-ring-pauses',
  '自然观察':'b-anacapa-cliff-nests b-muir-redwood-ring b-tasmania-button-sedge b-praslin-coco-de-mer b-komodo-mound-count galapagos-iguana-salt b-fernandina-cormorant b-palawan-turtle-reserve b-barrier-reef-spawn b-penida-manta-portrait b-palau-moorish-idol b-iguazu-swift-return b-hermosa-turtle-tracks b-lobos-cactus-stems b-taveuni-flower-lake saolourenco-snail-cliffs',
};
const subjectByStory = new Map(Object.entries(oldSubjects).flatMap(([subject, ids]) => ids.split(' ').map(id => [id,subject])));
export function interestFor(id, original) { return subjectByStory.get(id) || aliases[original] || original; }
export function searchWords(story) {
  const locations = [story.coverPlace,...(story.feedFrames || []).map(frame => frame.coverPlace)];
  const names = locations.flatMap(place => place ? [place.name,place.shortName,place.parentCity,place.countryName,place.continentName,place.region,place.id?.replaceAll('-',' ')] : []);
  return [story.title, story.lead, story.communityAuthor?.name, story.placeName, story.place?.city,
    story.place?.country, story.libraryPlace, story.format, story.category, tags[story.category],
    creators[story.creator]?.name, ...names, ...(story.tags || [])].filter(Boolean).join(' ').normalize('NFKC').toLocaleLowerCase();

}

export const worksByPlace = new Map();
for (const work of works) {
  const id = work.place.id;
  if (!worksByPlace.has(id)) worksByPlace.set(id, []);
  worksByPlace.get(id).push(work);
}
function photoPath(file) { return file.startsWith('./assets/') ? file : './assets/interest-issue/'+file; }
function shot(frame) {
  return {image:photoPath(frame.image), imageAlt:frame.alt, caption:frame.caption, imageCredit:frame.credit,
    imageSource:{name:'照片原作',url:frame.source}, imageLicense:{name:frame.license,url:frame.licenseUrl},
    position:frame.position || '50% 50%'};
}
export function coverForInterest(id) {
  const work = worksByPlace.get(id)?.[0];
  if (!work) return null;
  const f = work.frames[0];
  return {path:work.thumb || photoPath(f.image),largePath:photoPath(f.image),width:368,height:252,subject:f.alt,author:f.credit,license:f.license,
    sourceUrl:f.source,licenseUrl:f.licenseUrl,position:f.position || '50% 50%',kind:'photograph'};
}
export function makeInterestPlaces() {
  return [...worksByPlace.values()].map(rows => {
    const {place, source, lead} = rows[0];
    const focus = {label:place.name,lat:place.lat,lon:place.lon,scope:'landmark',sourceUrl:source.url};
    return {id:place.id,name:place.name,shortName:place.name,challengeTitle:place.name,
      parentCity:place.city,lat:place.lat,lon:place.lon,country:place.code,countryName:place.country,kind:place.kind || 'city',
      region:place.country,regionCode:place.region,continent:place.region,continentName:place.continent,
      visible:true,playable:false,contentStatus:'preview',interestLabel:rows[0].interest,experienceType:interestFor('',rows[0].interest),description:lead,teaser:lead,subtitle:lead,
      abilities:[],skills:[],duration:'',sourceUrl:source.url,geoSourceUrl:source.url,coordinateType:'地点参考位置',
      locationScope:'landmark',searchAliases:[...new Set(rows.flatMap(w=>[w.title,...w.tags]))],
      previewProfile:{activity:'venue',focus,keyPoints:[focus],sourceUrls:[source.url],coverage:'geographic-reference'}};
  });
}
export function interestStories() {
  return works.map(work=>{
    const frames=work.frames.map(shot),category=interestFor(work.id,work.interest);
    const lead = frames[0];
    return {...work,id:work.id,placeId:work.place.id,placeName:work.place.name,category,creator:work.creator || defaultCreator[category] || 'desk',
      editionKind:'interest',singlePhoto:frames.length===1,format:work.format || category,dek:work.lead,photoLead:lead,thumbnail:work.thumb || lead.image,
      articleCaptions:frames.map((f,i)=>i===0?work.title:f.caption),
      beats:work.detail.map((d,i)=>({...d,...(frames[i] || {}),frameLabel:work.place.name})),
      pictureFrames:frames, fieldVisit:null, feedFilm:false};
  });
}

export function editSequence(stories, openingIds=[]) {
  const byId=new Map(stories.map(s=>[s.id,s]));
  const first=openingIds.map(id=>byId.get(id)).filter(Boolean);
  const chosen=new Set(first.map(s=>s.id));
  const groups=new Map();
  for(const s of stories) {
    if(chosen.has(s.id))continue;
    if(!groups.has(s.category))groups.set(s.category,{items:[],next:0});
    groups.get(s.category).items.push(s);
  }
  const result=first.slice();
  while(result.length<stories.length){
    const rest=[...groups.values()].filter(g=>g.next<g.items.length);
    const last=result.at(-1);
    const alternatives=rest.filter(g=>g.items[g.next].category!==last?.category && g.items[g.next].placeId!==last?.placeId);
    const pool=alternatives.length?alternatives:rest;
    pool.sort((a,b)=>(a.next+.5)/a.items.length-(b.next+.5)/b.items.length);
    result.push(pool[0].items[pool[0].next++]);
  }
  return result;
}
