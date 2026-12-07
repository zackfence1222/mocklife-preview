import {refineCollectionPlace} from './curated-place-presentation.mjs?build=khumbu-field-30';
import {TRAIL_PLACES} from './national-trails.mjs';
import {makeInterestPlaces} from './interest-edition.mjs';
import {FEATURED_SPORT_PLACES} from './featured-sport-places.mjs?build=v21.2-20261105-route-stories';
// The passport and qualifications below are game progression, not identity
// documents, medical conclusions or real-world activity certifications.
// Content readiness, geographic discovery and route qualification are separate.
import {SCANNED_PLACES} from './scanned-destinations.mjs?build=v21.2-20261105-route-stories';
import {expandDestinationCatalog} from './destination-candidates.mjs?build=v21.2-20261105-route-stories';
import {hasOpenEverestQualification} from './everest-achievement.mjs?build=v21.2-20261105-route-stories';
import {visitWorldPlaces} from './scene-visits.mjs';
export {visitDirectoryPlaces} from './scene-visits.mjs';
const deepFreeze=value=>{if(value&&typeof value==='object'){for(const child of Object.values(value))deepFreeze(child);Object.freeze(value);}return value;};
const freezeRows=rows=>deepFreeze(rows);
const copy=value=>structuredClone(value);

// The catalog anchors fictional experience proposals to approximate real-world
// geography. Only the original three entries have authored scene photographs.
// A concept entry is not a playable route, trailhead or navigation reference.
export const WORLD_REGIONS=freezeRows([
 {
  "id": "all",
  "label": "全球"
 },
 {
  "id": "asia",
  "label": "亚洲"
 },
 {
  "id": "europe",
  "label": "欧洲"
 },
 {
  "id": "africa",
  "label": "非洲"
 },
 {
  "id": "north-america",
  "label": "北美洲"
 },
 {
  "id": "south-america",
  "label": "南美洲"
 },
 {
  "id": "oceania",
  "label": "大洋洲"
 },
 {
  "id": "polar",
  "label": "极地"
 }
]);
export const WORLD_KINDS=freezeRows([
 {
  "id": "all",
  "label": "全部体验"
 },
 {
  "id": "mountain",
  "label": "山地"
 },
 {
  "id": "city",
  "label": "城市"
 },
 {
  "id": "island",
  "label": "海岛"
 },
 {
  "id": "wilderness",
  "label": "旷野"
 },
 {
  "id": "polar",
  "label": "冰雪"
 },
 {
  "id": "diving",
  "label": "水下"
 }
]);
const BASE_WORLD_PLACES=[
 {
  "id": "everest",
  "name": "珠穆朗玛峰",
  "lat": 27.9881,
  "lon": 86.925,
  "kind": "mountain",
  "country": "CN",
  "playable": true,
  "contentStatus": "playable",
  "photo": "./assets/photography/everest-card.webp",
  "region": "喜马拉雅山脉 · 中国 / 尼泊尔边境",
  "subtitle": "从冰瀑，走向世界之巅",
  "duration": "5–10分钟",
  "description": "从昆布冰瀑出发，穿过洛子冰壁，沿顶峰山脊完成挑战。选择出发窗口，带着当前身体与技术档案上路。",
  "abilities": [
   "耐力",
   "力量",
   "平衡"
  ],
  "skills": [
   "iceTool",
   "fixedRope"
  ],
  "photoCredit": "Uwe Gille · CC BY-SA 3.0",
  "sourceUrl": "./assets/photography/sources.html",
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "中国 / 尼泊尔边境",
  "shortName": "珠峰",
  "challengeTitle": "珠峰南坡远征",
  "teaser": "越过冰瀑与冰壁，走向顶峰",
  "experienceType": "山地探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "paris",
  "name": "比尔哈凯姆桥 · 巴黎",
  "lat": 48.8559180656337,
  "lon": 2.28736537172507,
  "kind": "city",
  "country": "FR",
  "playable": false,
  "contentStatus": "preview",
  "photo": "./assets/destinations/paris.webp",
  "region": "欧洲 · 法国",
  "subtitle": "沿塞纳河上的桥廊散步，寻找铁塔与河面的取景角度",
  "duration": "路线筹备中",
  "description": "沿塞纳河上的桥廊散步，寻找铁塔与河面的取景角度。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": "Eric T Gunther · CC BY-SA 3.0",
  "sourceUrl": "./assets/destinations/sources.html",
  "continent": "europe",
  "continentName": "欧洲",
  "regionCode": "europe",
  "countryName": "法国",
  "shortName": "比尔哈凯姆桥",
  "challengeTitle": "比尔哈凯姆桥漫步",
  "teaser": "沿塞纳河上的桥廊散步，寻找铁塔与河面的取景角度",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "巴黎",
  "geoSourceUrl": "https://pop.culture.gouv.fr/notice/merimee/PA00086658",
  "locationScope": "landmark"
 },
 {
  "id": "praslin",
  "name": "普拉兰 · 安塞拉齐奥",
  "lat": -4.294931,
  "lon": 55.700775,
  "kind": "island",
  "country": "SC",
  "playable": false,
  "contentStatus": "preview",
  "photo": "./assets/destinations/praslin.webp",
  "region": "印度洋 · 塞舌尔",
  "subtitle": "从海岸，走向另一种蓝",
  "duration": "路线筹备中",
  "description": "花岗岩海岸与热带海湾。未来水域路线将根据游泳、潜水专项资格、身体状态与海况开放；本版开放地点预览。",
  "abilities": [
   "耐力",
   "耐热"
  ],
  "skills": [
   "swimming",
   "openWater",
   "snorkel"
  ],
  "photoCredit": "Radosław Botev / Fundacja Nomos · CC BY 3.0 PL",
  "sourceUrl": "./assets/destinations/sources.html",
  "continent": "africa",
  "continentName": "非洲",
  "regionCode": "africa",
  "countryName": "塞舌尔",
  "shortName": "普拉兰",
  "challengeTitle": "花岗岩海岸寻踪",
  "teaser": "沿海湾慢行，观察热带海岸",
  "experienceType": "海岛探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "beijing",
  "name": "天坛 · 北京",
  "lat": 39.88222,
  "lon": 116.40639,
  "kind": "city",
  "country": "CN",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 中国",
  "subtitle": "从园中步道走近祈年殿，观察建筑与林荫光影",
  "duration": "路线筹备中",
  "description": "从园中步道走近祈年殿，观察建筑与林荫光影。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "中国",
  "shortName": "天坛",
  "challengeTitle": "天坛漫步",
  "teaser": "从园中步道走近祈年殿，观察建筑与林荫光影",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "北京",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Temple_of_Heaven",
  "locationScope": "landmark"
 },
 {
  "id": "shanghai",
  "name": "外滩 · 上海",
  "lat": 31.23803,
  "lon": 121.48614,
  "kind": "city",
  "country": "CN",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 中国",
  "subtitle": "沿黄浦江边漫步，观察两岸建筑与水面",
  "duration": "路线筹备中",
  "description": "沿黄浦江边漫步，观察两岸建筑与水面。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "中国",
  "shortName": "外滩",
  "challengeTitle": "外滩漫步",
  "teaser": "沿黄浦江边漫步，观察两岸建筑与水面",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "上海",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/The_Bund",
  "locationScope": "landmark"
 },
 {
  "id": "chengdu",
  "name": "鹤鸣茶社 · 成都",
  "lat": 30.65919,
  "lon": 104.05614,
  "kind": "city",
  "country": "CN",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 中国",
  "subtitle": "穿过人民公园，坐进树荫下的茶社",
  "duration": "路线筹备中",
  "description": "穿过人民公园，坐进树荫下的茶社。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "中国",
  "shortName": "鹤鸣茶社",
  "challengeTitle": "鹤鸣茶社漫步",
  "teaser": "穿过人民公园，坐进树荫下的茶社",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "成都",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/People%27s_Park_(Chengdu)",
  "locationScope": "landmark"
 },
 {
  "id": "hong-kong",
  "name": "太平山狮子亭 · 香港",
  "lat": 22.27081,
  "lon": 114.15095,
  "kind": "city",
  "country": "CN",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 中国",
  "subtitle": "从山顶观景点望向维多利亚港",
  "duration": "路线筹备中",
  "description": "从山顶观景点望向维多利亚港。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "中国",
  "shortName": "太平山狮子亭",
  "challengeTitle": "太平山狮子亭漫步",
  "teaser": "从山顶观景点望向维多利亚港",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "香港",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Victoria_Peak",
  "locationScope": "landmark"
 },
 {
  "id": "guilin",
  "name": "象鼻山 · 桂林",
  "lat": 25.27,
  "lon": 110.291,
  "kind": "wilderness",
  "country": "CN",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 中国",
  "subtitle": "沿漓江岸边观察象鼻山与水面倒影",
  "duration": "路线筹备中",
  "description": "沿漓江岸边观察象鼻山与水面倒影。本版可查看地表位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准",
   "平衡"
  ],
  "skills": [
   "navigation",
   "terrainReading",
   "campSetup"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "中国",
  "shortName": "象鼻山",
  "challengeTitle": "象鼻山探索",
  "teaser": "沿漓江岸边观察象鼻山与水面倒影",
  "experienceType": "旷野探索",
  "coordinateType": "WGS84 地标附近参考锚点，非入口",
  "parentCity": "桂林",
  "locationScope": "landmark",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Elephant_Trunk_Hill"
 },
 {
  "id": "huangshan",
  "name": "黄山 · 云海石阶",
  "lat": 30.134,
  "lon": 118.169,
  "kind": "mountain",
  "country": "CN",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 中国",
  "subtitle": "在陡阶与观景平台之间分配体力",
  "duration": "路线筹备中",
  "description": "在陡阶与观景平台之间分配体力。这是山地探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "力量",
   "平衡"
  ],
  "skills": [
   "rockMovement",
   "navigation"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "中国",
  "shortName": "黄山",
  "challengeTitle": "云上石阶",
  "teaser": "在陡阶与观景平台之间分配体力",
  "experienceType": "山地探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "siguniang",
  "name": "四姑娘山 · 高山谷地",
  "lat": 31.103,
  "lon": 102.901,
  "kind": "mountain",
  "country": "CN",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 中国",
  "subtitle": "辨识山谷路标，体验高海拔行进",
  "duration": "路线筹备中",
  "description": "辨识山谷路标，体验高海拔行进。这是山地探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "力量",
   "平衡"
  ],
  "skills": [
   "rockMovement",
   "navigation"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "中国",
  "shortName": "四姑娘山",
  "challengeTitle": "雪线前的谷地",
  "teaser": "辨识山谷路标，体验高海拔行进",
  "experienceType": "山地探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "haba",
  "name": "哈巴雪山 · 雪坡",
  "lat": 27.337,
  "lon": 100.071,
  "kind": "mountain",
  "country": "CN",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 中国",
  "subtitle": "在冰雪坡面学习稳定的行进节奏",
  "duration": "路线筹备中",
  "description": "在冰雪坡面学习稳定的行进节奏。这是山地探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "力量",
   "平衡"
  ],
  "skills": [
   "rockMovement",
   "navigation"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "中国",
  "shortName": "哈巴雪山",
  "challengeTitle": "雪坡进阶",
  "teaser": "在冰雪坡面学习稳定的行进节奏",
  "experienceType": "山地探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "xiamen",
  "name": "日光岩 · 厦门",
  "lat": 24.445,
  "lon": 118.063,
  "kind": "island",
  "country": "CN",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 中国",
  "subtitle": "沿鼓浪屿石阶走近日光岩，观察海岛与屋顶",
  "duration": "路线筹备中",
  "description": "沿鼓浪屿石阶走近日光岩，观察海岛与屋顶。本版可查看地表位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "耐热"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "中国",
  "shortName": "日光岩",
  "challengeTitle": "日光岩探索",
  "teaser": "沿鼓浪屿石阶走近日光岩，观察海岛与屋顶",
  "experienceType": "海岛探索",
  "coordinateType": "WGS84 地标附近参考锚点，非入口",
  "parentCity": "厦门",
  "locationScope": "landmark",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Gulangyu"
 },
 {
  "id": "sanya",
  "name": "亚龙湾沙滩 · 三亚",
  "lat": 18.229,
  "lon": 109.642,
  "kind": "island",
  "country": "CN",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 中国",
  "subtitle": "沿亚龙湾沙滩漫步，观察海浪与海湾",
  "duration": "路线筹备中",
  "description": "沿亚龙湾沙滩漫步，观察海浪与海湾。本版可查看地表位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "中国",
  "shortName": "亚龙湾沙滩",
  "challengeTitle": "亚龙湾沙滩探索",
  "teaser": "沿亚龙湾沙滩漫步，观察海浪与海湾",
  "experienceType": "海岸漫步",
  "coordinateType": "WGS84 地标附近参考锚点，非入口",
  "parentCity": "三亚",
  "locationScope": "landmark",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Yalong_Bay"
 },
 {
  "id": "qinghai-lake",
  "name": "青海湖 · 湖岸旷野",
  "lat": 36.886,
  "lon": 100.132,
  "kind": "wilderness",
  "country": "CN",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 中国",
  "subtitle": "在开阔湖岸判断风与行进负荷",
  "duration": "路线筹备中",
  "description": "在开阔湖岸判断风与行进负荷。这是旷野探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "负重基准",
   "平衡"
  ],
  "skills": [
   "navigation",
   "terrainReading",
   "campSetup"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "中国",
  "shortName": "青海湖",
  "challengeTitle": "湖岸长风",
  "teaser": "在开阔湖岸判断风与行进负荷",
  "experienceType": "旷野探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "dunhuang",
  "name": "鸣沙山月牙泉 · 敦煌",
  "lat": 40.089,
  "lon": 94.67,
  "kind": "wilderness",
  "country": "CN",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 中国",
  "subtitle": "沿沙丘步道走近月牙泉，观察沙脊与湖面",
  "duration": "路线筹备中",
  "description": "沿沙丘步道走近月牙泉，观察沙脊与湖面。本版可查看地表位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准",
   "平衡"
  ],
  "skills": [
   "navigation",
   "terrainReading",
   "campSetup"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "中国",
  "shortName": "鸣沙山月牙泉",
  "challengeTitle": "鸣沙山月牙泉探索",
  "teaser": "沿沙丘步道走近月牙泉，观察沙脊与湖面",
  "experienceType": "旷野探索",
  "coordinateType": "WGS84 地标附近参考锚点，非入口",
  "parentCity": "敦煌",
  "locationScope": "landmark",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Crescent_Lake"
 },
 {
  "id": "changbai",
  "name": "长白山 · 冰雪林线",
  "lat": 42.007,
  "lon": 128.057,
  "kind": "polar",
  "country": "CN",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 中国",
  "subtitle": "在雪林与暴露地带体验受冷变化",
  "duration": "路线筹备中",
  "description": "在雪林与暴露地带体验受冷变化。这是冰雪探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "平衡",
   "耐寒"
  ],
  "skills": [
   "navigation",
   "cramponTravel"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "中国",
  "shortName": "长白山",
  "challengeTitle": "雪林边界",
  "teaser": "在雪林与暴露地带体验受冷变化",
  "experienceType": "冰雪探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "tokyo",
  "name": "浅草寺 · 东京",
  "lat": 35.71472,
  "lon": 139.79675,
  "kind": "city",
  "country": "JP",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 日本",
  "subtitle": "从仲见世通走近寺院，观察门廊与街道细节",
  "duration": "路线筹备中",
  "description": "从仲见世通走近寺院，观察门廊与街道细节。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "日本",
  "shortName": "浅草寺",
  "challengeTitle": "浅草寺漫步",
  "teaser": "从仲见世通走近寺院，观察门廊与街道细节",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "东京",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Sens%C5%8D-ji",
  "locationScope": "landmark"
 },
 {
  "id": "kyoto",
  "name": "清水寺 · 京都",
  "lat": 34.995,
  "lon": 135.785,
  "kind": "city",
  "country": "JP",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 日本",
  "subtitle": "沿东山坡路走近寺院，观察山林与城市远景",
  "duration": "路线筹备中",
  "description": "沿东山坡路走近寺院，观察山林与城市远景。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "日本",
  "shortName": "清水寺",
  "challengeTitle": "清水寺漫步",
  "teaser": "沿东山坡路走近寺院，观察山林与城市远景",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "京都",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Kiyomizu-dera",
  "locationScope": "landmark"
 },
 {
  "id": "seoul",
  "name": "兴仁之门 · 首尔",
  "lat": 37.57115,
  "lon": 127.00964,
  "kind": "city",
  "country": "KR",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 韩国",
  "subtitle": "从城门出发，观察城墙与坡地街区",
  "duration": "路线筹备中",
  "description": "从城门出发，观察城墙与坡地街区。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "韩国",
  "shortName": "兴仁之门",
  "challengeTitle": "兴仁之门漫步",
  "teaser": "从城门出发，观察城墙与坡地街区",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "首尔",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Heunginjimun",
  "locationScope": "landmark"
 },
 {
  "id": "chiang-mai",
  "name": "契迪龙寺 · 清迈",
  "lat": 18.78694,
  "lon": 98.98639,
  "kind": "city",
  "country": "TH",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 泰国",
  "subtitle": "在古塔与院落之间放慢脚步",
  "duration": "路线筹备中",
  "description": "在古塔与院落之间放慢脚步。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "泰国",
  "shortName": "契迪龙寺",
  "challengeTitle": "契迪龙寺漫步",
  "teaser": "在古塔与院落之间放慢脚步",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "清迈",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Wat_Chedi_Luang",
  "locationScope": "landmark"
 },
 {
  "id": "ha-long",
  "name": "下龙湾 · 石灰岩海湾",
  "lat": 20.91,
  "lon": 107.18,
  "kind": "island",
  "country": "VN",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 越南",
  "subtitle": "在海湾与小岛之间学习观察方向",
  "duration": "路线筹备中",
  "description": "在海湾与小岛之间学习观察方向。这是海岛探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "耐热"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "越南",
  "shortName": "下龙湾",
  "challengeTitle": "海湾辨向",
  "teaser": "在海湾与小岛之间学习观察方向",
  "experienceType": "海岛探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "komodo",
  "name": "科莫多 · 海岸旷野",
  "lat": -8.585,
  "lon": 119.441,
  "kind": "wilderness",
  "country": "ID",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 印度尼西亚",
  "subtitle": "在草地与海岸路径间管理暴晒负担",
  "duration": "路线筹备中",
  "description": "在草地与海岸路径间管理暴晒负担。这是旷野探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "负重基准",
   "平衡"
  ],
  "skills": [
   "navigation",
   "terrainReading",
   "campSetup"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "印度尼西亚",
  "shortName": "科莫多",
  "challengeTitle": "干热海岸",
  "teaser": "在草地与海岸路径间管理暴晒负担",
  "experienceType": "旷野探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "fuji",
  "name": "日本富士山",
  "lat": 35.3606,
  "lon": 138.7274,
  "kind": "mountain",
  "country": "JP",
  "playable": true,
  "contentStatus": "live",
  "photo": "./assets/editorial-covers/global/fuji-1120.webp",
  "region": "亚洲 · 日本",
  "subtitle": "吉田五合目至剑峰 3,776m · 攀登、御来光与双速降",
  "duration": "5 幕实景攀登 + 滑雪/翼伞",
  "description": "从 2,295 米五合目冷杉林与朱漆鸟居出发，穿行七合目岩阶、御来光馆赤富士与星夜头灯龙，在 3,776 米剑峰迎御来光并滑雪或翼伞飞降五湖。",
  "abilities": [
   "耐力",
   "力量",
   "平衡"
  ],
  "skills": [
   "rockMovement",
   "navigation"
  ],
  "photoCredit": "GSI 10m DEM & Esri World Imagery",
  "sourceUrl": "./assets/activity-preview/fuji-imagery-source.json",
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "日本",
  "shortName": "富士山",
  "challengeTitle": "吉田全线 · 剑峰 3,776m",
  "teaser": "穿过五合目冷杉林与朱漆鸟居，登御来光馆、闯星夜火龙，剑峰 3,776m 迎日出并滑雪/翼伞速降",
  "experienceType": "高山远征",
  "coordinateType": "1:1 实测地理路线（GSI 10m DEM）"
 },
 {
  "id": "annapurna",
  "name": "安纳普尔纳 · 山谷",
  "lat": 28.5961,
  "lon": 83.8203,
  "kind": "mountain",
  "country": "NP",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 尼泊尔",
  "subtitle": "在长距离山谷路线中安排节奏",
  "duration": "路线筹备中",
  "description": "在长距离山谷路线中安排节奏。这是山地探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "力量",
   "平衡"
  ],
  "skills": [
   "rockMovement",
   "navigation"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "尼泊尔",
  "shortName": "安纳普尔纳",
  "challengeTitle": "山谷向上",
  "teaser": "在长距离山谷路线中安排节奏",
  "experienceType": "山地探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "baikal",
  "name": "贝加尔湖 · 冰面边缘",
  "lat": 53.55,
  "lon": 108.16,
  "kind": "polar",
  "country": "RU",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 俄罗斯",
  "subtitle": "在寒冷湖岸体验低温与方向线索",
  "duration": "路线筹备中",
  "description": "在寒冷湖岸体验低温与方向线索。这是冰雪探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "平衡",
   "耐寒"
  ],
  "skills": [
   "navigation",
   "cramponTravel"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "俄罗斯",
  "shortName": "贝加尔湖",
  "challengeTitle": "冰上微光",
  "teaser": "在寒冷湖岸体验低温与方向线索",
  "experienceType": "冰雪探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "palawan",
  "name": "巴拉望 · 岛屿海岸",
  "lat": 11.195,
  "lon": 119.407,
  "kind": "island",
  "country": "PH",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 菲律宾",
  "subtitle": "在岛屿海岸观察潮水和停留点",
  "duration": "路线筹备中",
  "description": "在岛屿海岸观察潮水和停留点。这是海岛探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "耐热"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "菲律宾",
  "shortName": "巴拉望",
  "challengeTitle": "海岸小径",
  "teaser": "在岛屿海岸观察潮水和停留点",
  "experienceType": "海岛探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "raja-ampat",
  "name": "四王群岛 · 珊瑚水域",
  "lat": -0.233,
  "lon": 130.517,
  "kind": "diving",
  "country": "ID",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 印度尼西亚",
  "subtitle": "按水域资格选择未来的水下探索",
  "duration": "路线筹备中",
  "description": "按水域资格选择未来的水下探索。这是水下探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "耐寒"
  ],
  "skills": [
   "swimming",
   "openWater",
   "scuba"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "印度尼西亚",
  "shortName": "四王群岛",
  "challengeTitle": "珊瑚水域观察",
  "teaser": "按水域资格选择未来的水下探索",
  "experienceType": "水下探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "maldives",
  "name": "马尔代夫 · 环礁水域",
  "lat": 4.1755,
  "lon": 73.5093,
  "kind": "diving",
  "country": "MV",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "亚洲 · 马尔代夫",
  "subtitle": "结合能见度和装备规划水域体验",
  "duration": "路线筹备中",
  "description": "结合能见度和装备规划水域体验。这是水下探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "耐寒"
  ],
  "skills": [
   "swimming",
   "openWater",
   "scuba"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "asia",
  "continentName": "亚洲",
  "regionCode": "asia",
  "countryName": "马尔代夫",
  "shortName": "马尔代夫",
  "challengeTitle": "环礁入水",
  "teaser": "结合能见度和装备规划水域体验",
  "experienceType": "水下探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "chamonix",
  "name": "霞慕尼 · 阿尔卑斯谷地",
  "lat": 45.9237,
  "lon": 6.8694,
  "kind": "mountain",
  "country": "FR",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "欧洲 · 法国",
  "subtitle": "沿山谷认识冰川地形与装备负荷",
  "duration": "路线筹备中",
  "description": "沿山谷认识冰川地形与装备负荷。这是山地探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "力量",
   "平衡"
  ],
  "skills": [
   "rockMovement",
   "navigation"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "europe",
  "continentName": "欧洲",
  "regionCode": "europe",
  "countryName": "法国",
  "shortName": "霞慕尼",
  "challengeTitle": "谷地与冰川",
  "teaser": "沿山谷认识冰川地形与装备负荷",
  "experienceType": "山地探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "zermatt",
  "name": "采尔马特 · 山地步道",
  "lat": 46.0207,
  "lon": 7.7491,
  "kind": "mountain",
  "country": "CH",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "欧洲 · 瑞士",
  "subtitle": "在坡度变化中选择行进策略",
  "duration": "路线筹备中",
  "description": "在坡度变化中选择行进策略。这是山地探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "力量",
   "平衡"
  ],
  "skills": [
   "rockMovement",
   "navigation"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "europe",
  "continentName": "欧洲",
  "regionCode": "europe",
  "countryName": "瑞士",
  "shortName": "采尔马特",
  "challengeTitle": "山麓到雪线",
  "teaser": "在坡度变化中选择行进策略",
  "experienceType": "山地探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "dolomites",
  "name": "多洛米蒂 · 岩壁山径",
  "lat": 46.4983,
  "lon": 11.3548,
  "kind": "mountain",
  "country": "IT",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "欧洲 · 意大利",
  "subtitle": "在山径和岩壁节点间辨识落脚点",
  "duration": "路线筹备中",
  "description": "在山径和岩壁节点间辨识落脚点。这是山地探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "力量",
   "平衡"
  ],
  "skills": [
   "rockMovement",
   "navigation"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "europe",
  "continentName": "欧洲",
  "regionCode": "europe",
  "countryName": "意大利",
  "shortName": "多洛米蒂",
  "challengeTitle": "岩壁回廊",
  "teaser": "在山径和岩壁节点间辨识落脚点",
  "experienceType": "山地探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "lofoten",
  "name": "罗弗敦 · 峡湾海岸",
  "lat": 68.1,
  "lon": 13.6,
  "kind": "island",
  "country": "NO",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "欧洲 · 挪威",
  "subtitle": "在海岸山径上应对风与湿冷",
  "duration": "路线筹备中",
  "description": "在海岸山径上应对风与湿冷。这是海岛探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "耐热"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "europe",
  "continentName": "欧洲",
  "regionCode": "europe",
  "countryName": "挪威",
  "shortName": "罗弗敦",
  "challengeTitle": "峡湾海风",
  "teaser": "在海岸山径上应对风与湿冷",
  "experienceType": "海岛探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "reykjavik",
  "name": "太阳航海者 · 雷克雅未克",
  "lat": 64.14761,
  "lon": -21.922,
  "kind": "city",
  "country": "IS",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "欧洲 · 冰岛",
  "subtitle": "从海边雕塑观察海湾、远山与天光",
  "duration": "路线筹备中",
  "description": "从海边雕塑观察海湾、远山与天光。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "europe",
  "continentName": "欧洲",
  "regionCode": "europe",
  "countryName": "冰岛",
  "shortName": "太阳航海者",
  "challengeTitle": "太阳航海者漫步",
  "teaser": "从海边雕塑观察海湾、远山与天光",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "雷克雅未克",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Sun_Voyager",
  "locationScope": "landmark"
 },
 {
  "id": "venice",
  "name": "里亚托桥 · 威尼斯",
  "lat": 45.438,
  "lon": 12.336,
  "kind": "city",
  "country": "IT",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "欧洲 · 意大利",
  "subtitle": "走上石桥，观察大运河的水面和往来船只",
  "duration": "路线筹备中",
  "description": "走上石桥，观察大运河的水面和往来船只。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "europe",
  "continentName": "欧洲",
  "regionCode": "europe",
  "countryName": "意大利",
  "shortName": "里亚托桥",
  "challengeTitle": "里亚托桥漫步",
  "teaser": "走上石桥，观察大运河的水面和往来船只",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "威尼斯",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Rialto_Bridge",
  "locationScope": "landmark"
 },
 {
  "id": "barcelona",
  "name": "古埃尔公园 · 巴塞罗那",
  "lat": 41.41361,
  "lon": 2.15278,
  "kind": "city",
  "country": "ES",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "欧洲 · 西班牙",
  "subtitle": "沿公园坡路观景，寻找城市与马赛克的构图",
  "duration": "路线筹备中",
  "description": "沿公园坡路观景，寻找城市与马赛克的构图。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "europe",
  "continentName": "欧洲",
  "regionCode": "europe",
  "countryName": "西班牙",
  "shortName": "古埃尔公园",
  "challengeTitle": "古埃尔公园漫步",
  "teaser": "沿公园坡路观景，寻找城市与马赛克的构图",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "巴塞罗那",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Park_G%C3%BCell",
  "locationScope": "landmark"
 },
 {
  "id": "santorini",
  "name": "圣托里尼 · 火山海岛",
  "lat": 36.3932,
  "lon": 25.4615,
  "kind": "island",
  "country": "GR",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "欧洲 · 希腊",
  "subtitle": "沿坡道和海湾管理体力与热负荷",
  "duration": "路线筹备中",
  "description": "沿坡道和海湾管理体力与热负荷。这是海岛探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "耐热"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "europe",
  "continentName": "欧洲",
  "regionCode": "europe",
  "countryName": "希腊",
  "shortName": "圣托里尼",
  "challengeTitle": "火山岛阶梯",
  "teaser": "沿坡道和海湾管理体力与热负荷",
  "experienceType": "海岛探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "kilimanjaro",
  "name": "乞力马扎罗 · 高山林线",
  "lat": -3.0674,
  "lon": 37.3556,
  "kind": "mountain",
  "country": "TZ",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "非洲 · 坦桑尼亚",
  "subtitle": "从林地向高海拔地带认识环境变化",
  "duration": "路线筹备中",
  "description": "从林地向高海拔地带认识环境变化。这是山地探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "力量",
   "平衡"
  ],
  "skills": [
   "rockMovement",
   "navigation"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "africa",
  "continentName": "非洲",
  "regionCode": "africa",
  "countryName": "坦桑尼亚",
  "shortName": "乞力马扎罗",
  "challengeTitle": "穿越林线",
  "teaser": "从林地向高海拔地带认识环境变化",
  "experienceType": "山地探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "serengeti",
  "name": "塞伦盖蒂 · 草原边界",
  "lat": -2.3333,
  "lon": 34.8333,
  "kind": "wilderness",
  "country": "TZ",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "非洲 · 坦桑尼亚",
  "subtitle": "在开阔环境中判断路标与补给",
  "duration": "路线筹备中",
  "description": "在开阔环境中判断路标与补给。这是旷野探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "负重基准",
   "平衡"
  ],
  "skills": [
   "navigation",
   "terrainReading",
   "campSetup"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "africa",
  "continentName": "非洲",
  "regionCode": "africa",
  "countryName": "坦桑尼亚",
  "shortName": "塞伦盖蒂",
  "challengeTitle": "草原长影",
  "teaser": "在开阔环境中判断路标与补给",
  "experienceType": "旷野探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "namib",
  "name": "纳米布 · 沙丘旷野",
  "lat": -24.7275,
  "lon": 15.3424,
  "kind": "wilderness",
  "country": "NA",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "非洲 · 纳米比亚",
  "subtitle": "在沙地坡度与暴晒之间分配行程",
  "duration": "路线筹备中",
  "description": "在沙地坡度与暴晒之间分配行程。这是旷野探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "负重基准",
   "平衡"
  ],
  "skills": [
   "navigation",
   "terrainReading",
   "campSetup"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "africa",
  "continentName": "非洲",
  "regionCode": "africa",
  "countryName": "纳米比亚",
  "shortName": "纳米布",
  "challengeTitle": "沙海晨线",
  "teaser": "在沙地坡度与暴晒之间分配行程",
  "experienceType": "旷野探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "cape-town",
  "name": "维多利亚码头 · 开普敦",
  "lat": -33.904,
  "lon": 18.42,
  "kind": "city",
  "country": "ZA",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "非洲 · 南非",
  "subtitle": "沿码头观察港湾与桌山轮廓",
  "duration": "路线筹备中",
  "description": "沿码头观察港湾与桌山轮廓。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "africa",
  "continentName": "非洲",
  "regionCode": "africa",
  "countryName": "南非",
  "shortName": "维多利亚码头",
  "challengeTitle": "维多利亚码头漫步",
  "teaser": "沿码头观察港湾与桌山轮廓",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "开普敦",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Victoria_%26_Alfred_Waterfront",
  "locationScope": "landmark"
 },
 {
  "id": "dahab",
  "name": "达哈布 · 红海水域",
  "lat": 28.4966,
  "lon": 34.5132,
  "kind": "diving",
  "country": "EG",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "非洲 · 埃及",
  "subtitle": "以专项资格和海况选择未来水域路线",
  "duration": "路线筹备中",
  "description": "以专项资格和海况选择未来水域路线。这是水下探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "耐寒"
  ],
  "skills": [
   "swimming",
   "openWater",
   "scuba"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "africa",
  "continentName": "非洲",
  "regionCode": "africa",
  "countryName": "埃及",
  "shortName": "达哈布",
  "challengeTitle": "红海水下课",
  "teaser": "以专项资格和海况选择未来水域路线",
  "experienceType": "水下探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "new-york",
  "name": "布鲁克林大桥 · 纽约",
  "lat": 40.7061,
  "lon": -73.9969,
  "kind": "city",
  "country": "US",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "北美洲 · 美国",
  "subtitle": "沿桥上步道前进，观察钢索和曼哈顿天际线",
  "duration": "路线筹备中",
  "description": "沿桥上步道前进，观察钢索和曼哈顿天际线。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "north-america",
  "continentName": "北美洲",
  "regionCode": "north-america",
  "countryName": "美国",
  "shortName": "布鲁克林大桥",
  "challengeTitle": "布鲁克林大桥漫步",
  "teaser": "沿桥上步道前进，观察钢索和曼哈顿天际线",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "纽约",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Brooklyn_Bridge",
  "locationScope": "landmark"
 },
 {
  "id": "bay-bridge-east",
  "name": "旧金山—奥克兰海湾大桥 · 东跨",
  "lat": 37.81526,
  "lon": -122.35855,
  "kind": "city",
  "country": "US",
  "playable": false,
  "contentStatus": "preview",
  "photo": "./assets/editorial-covers/global/bay-bridge-east-1120.webp",
  "region": "北美洲 · 美国",
  "subtitle": "观察自锚式悬索桥的白色独塔和桥面车流",
  "duration": "",
  "description": "先看白色独塔如何撑起两幅并排的桥面，再到塔东侧的公路机位看看此刻的车流。",
  "abilities": [],
  "skills": [],
  "photoCredit": "9yz · 2025年5月27日 · 缩放、WebP 转码",
  "sourceUrl": "https://commons.wikimedia.org/wiki/File:SF_Bay_Bridge_East_Span_-_May_2025_01.jpg",
  "continent": "north-america",
  "continentName": "北美洲",
  "regionCode": "north-america",
  "countryName": "美国",
  "shortName": "海湾大桥东跨",
  "challengeTitle": "海湾大桥东跨",
  "teaser": "先看白色独塔如何撑起两幅并排的桥面，再到塔东侧的公路机位看看此刻的车流。",
  "experienceType": "城市探索",
  "coordinateType": "Caltrans 第四区 TVD32 机位坐标（WGS84）",
  "parentCity": "旧金山湾区",
  "geoSourceUrl": "https://cwwp2.dot.ca.gov/data/d4/cctv/cctvStatusD04.json",
  "locationScope": "landmark",
  "searchAliases": [
   "Bay Bridge",
   "San Francisco–Oakland Bay Bridge",
   "旧金山湾大桥",
   "奥克兰海湾大桥",
   "TVD32",
   "东跨"
  ]
 },
 {
  "id": "san-francisco",
  "name": "九曲花街 · 旧金山",
  "lat": 37.8021,
  "lon": -122.4187,
  "kind": "city",
  "country": "US",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "北美洲 · 美国",
  "subtitle": "在陡坡与弯道之间步行，体验坡度带来的负荷",
  "duration": "路线筹备中",
  "description": "在陡坡与弯道之间步行，体验坡度带来的负荷。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "north-america",
  "continentName": "北美洲",
  "regionCode": "north-america",
  "countryName": "美国",
  "shortName": "九曲花街",
  "challengeTitle": "九曲花街漫步",
  "teaser": "在陡坡与弯道之间步行，体验坡度带来的负荷",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "旧金山",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Lombard_Street_(San_Francisco)",
  "locationScope": "landmark"
 },
 {
  "id": "grand-canyon",
  "name": "大峡谷 · 岩层步道",
  "lat": 36.1069,
  "lon": -112.1129,
  "kind": "wilderness",
  "country": "US",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "北美洲 · 美国",
  "subtitle": "在峡谷坡路与补给点间管理负荷",
  "duration": "路线筹备中",
  "description": "在峡谷坡路与补给点间管理负荷。这是旷野探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "负重基准",
   "平衡"
  ],
  "skills": [
   "navigation",
   "terrainReading",
   "campSetup"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "north-america",
  "continentName": "北美洲",
  "regionCode": "north-america",
  "countryName": "美国",
  "shortName": "大峡谷",
  "challengeTitle": "岩层之间",
  "teaser": "在峡谷坡路与补给点间管理负荷",
  "experienceType": "旷野探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "yosemite",
  "name": "优胜美地 · 山谷林径",
  "lat": 37.7456,
  "lon": -119.5936,
  "kind": "wilderness",
  "country": "US",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "北美洲 · 美国",
  "subtitle": "在林径与岩壁景观间寻找路径",
  "duration": "路线筹备中",
  "description": "在林径与岩壁景观间寻找路径。这是旷野探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "负重基准",
   "平衡"
  ],
  "skills": [
   "navigation",
   "terrainReading",
   "campSetup"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "north-america",
  "continentName": "北美洲",
  "regionCode": "north-america",
  "countryName": "美国",
  "shortName": "优胜美地",
  "challengeTitle": "山谷回声",
  "teaser": "在林径与岩壁景观间寻找路径",
  "experienceType": "旷野探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "banff",
  "name": "班夫 · 落基山谷",
  "lat": 51.1784,
  "lon": -115.5708,
  "kind": "mountain",
  "country": "CA",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "北美洲 · 加拿大",
  "subtitle": "沿山谷和湖岸体验坡度变化",
  "duration": "路线筹备中",
  "description": "沿山谷和湖岸体验坡度变化。这是山地探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "力量",
   "平衡"
  ],
  "skills": [
   "rockMovement",
   "navigation"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "north-america",
  "continentName": "北美洲",
  "regionCode": "north-america",
  "countryName": "加拿大",
  "shortName": "班夫",
  "challengeTitle": "湖谷山径",
  "teaser": "沿山谷和湖岸体验坡度变化",
  "experienceType": "山地探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "yellowstone",
  "name": "黄石 · 高原旷野",
  "lat": 44.428,
  "lon": -110.5885,
  "kind": "wilderness",
  "country": "US",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "北美洲 · 美国",
  "subtitle": "沿标定步道观察地形与气候线索",
  "duration": "路线筹备中",
  "description": "沿标定步道观察地形与气候线索。这是旷野探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "负重基准",
   "平衡"
  ],
  "skills": [
   "navigation",
   "terrainReading",
   "campSetup"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "north-america",
  "continentName": "北美洲",
  "regionCode": "north-america",
  "countryName": "美国",
  "shortName": "黄石",
  "challengeTitle": "高原观察路",
  "teaser": "沿标定步道观察地形与气候线索",
  "experienceType": "旷野探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "hawaii",
  "name": "夏威夷 · 火山海岸",
  "lat": 19.4194,
  "lon": -155.2881,
  "kind": "wilderness",
  "country": "US",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "北美洲 · 美国",
  "subtitle": "在火山地形和海岸热环境中探索",
  "duration": "路线筹备中",
  "description": "在火山地形和海岸热环境中探索。这是旷野探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "负重基准",
   "平衡"
  ],
  "skills": [
   "navigation",
   "terrainReading",
   "campSetup"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "north-america",
  "continentName": "北美洲",
  "regionCode": "north-america",
  "countryName": "美国",
  "shortName": "夏威夷",
  "challengeTitle": "熔岩与海风",
  "teaser": "在火山地形和海岸热环境中探索",
  "experienceType": "旷野探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "cozumel",
  "name": "科苏梅尔 · 礁区水域",
  "lat": 20.4229,
  "lon": -86.9223,
  "kind": "diving",
  "country": "MX",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "北美洲 · 墨西哥",
  "subtitle": "结合水流和专项技能规划水下活动",
  "duration": "路线筹备中",
  "description": "结合水流和专项技能规划水下活动。这是水下探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "耐寒"
  ],
  "skills": [
   "swimming",
   "openWater",
   "scuba"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "north-america",
  "continentName": "北美洲",
  "regionCode": "north-america",
  "countryName": "墨西哥",
  "shortName": "科苏梅尔",
  "challengeTitle": "礁区方向感",
  "teaser": "结合水流和专项技能规划水下活动",
  "experienceType": "水下探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "vancouver",
  "name": "布罗克顿角 · 温哥华",
  "lat": 49.3,
  "lon": -123.117,
  "kind": "city",
  "country": "CA",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "北美洲 · 加拿大",
  "subtitle": "沿斯坦利公园海堤观察灯塔与海湾",
  "duration": "路线筹备中",
  "description": "沿斯坦利公园海堤观察灯塔与海湾。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "north-america",
  "continentName": "北美洲",
  "regionCode": "north-america",
  "countryName": "加拿大",
  "shortName": "布罗克顿角",
  "challengeTitle": "布罗克顿角漫步",
  "teaser": "沿斯坦利公园海堤观察灯塔与海湾",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "温哥华",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Brockton_Point",
  "locationScope": "landmark"
 },
 {
  "id": "patagonia",
  "name": "巴塔哥尼亚 · 山地湖谷",
  "lat": -50.337,
  "lon": -72.885,
  "kind": "mountain",
  "country": "AR",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "南美洲 · 阿根廷",
  "subtitle": "在强风山径上调整姿态与节奏",
  "duration": "路线筹备中",
  "description": "在强风山径上调整姿态与节奏。这是山地探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "力量",
   "平衡"
  ],
  "skills": [
   "rockMovement",
   "navigation"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "south-america",
  "continentName": "南美洲",
  "regionCode": "south-america",
  "countryName": "阿根廷",
  "shortName": "巴塔哥尼亚",
  "challengeTitle": "风中的山谷",
  "teaser": "在强风山径上调整姿态与节奏",
  "experienceType": "山地探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "machu-picchu",
  "name": "马丘比丘 · 山谷石径",
  "lat": -13.1631,
  "lon": -72.545,
  "kind": "mountain",
  "country": "PE",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "南美洲 · 秘鲁",
  "subtitle": "在高山石阶和观景停点间行进",
  "duration": "路线筹备中",
  "description": "在高山石阶和观景停点间行进。这是山地探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "力量",
   "平衡"
  ],
  "skills": [
   "rockMovement",
   "navigation"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "south-america",
  "continentName": "南美洲",
  "regionCode": "south-america",
  "countryName": "秘鲁",
  "shortName": "马丘比丘",
  "challengeTitle": "石径向上",
  "teaser": "在高山石阶和观景停点间行进",
  "experienceType": "山地探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "uyuni",
  "name": "乌尤尼 · 盐原边缘",
  "lat": -20.1338,
  "lon": -67.4891,
  "kind": "wilderness",
  "country": "BO",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "南美洲 · 玻利维亚",
  "subtitle": "在开阔盐原上寻找方向与补给线索",
  "duration": "路线筹备中",
  "description": "在开阔盐原上寻找方向与补给线索。这是旷野探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "负重基准",
   "平衡"
  ],
  "skills": [
   "navigation",
   "terrainReading",
   "campSetup"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "south-america",
  "continentName": "南美洲",
  "regionCode": "south-america",
  "countryName": "玻利维亚",
  "shortName": "乌尤尼",
  "challengeTitle": "盐原辨向",
  "teaser": "在开阔盐原上寻找方向与补给线索",
  "experienceType": "旷野探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "rio",
  "name": "塞拉隆阶梯 · 里约热内卢",
  "lat": -22.9153,
  "lon": -43.1791,
  "kind": "city",
  "country": "BR",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "南美洲 · 巴西",
  "subtitle": "沿彩色阶梯拾级而上，寻找瓷砖图案",
  "duration": "路线筹备中",
  "description": "沿彩色阶梯拾级而上，寻找瓷砖图案。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "south-america",
  "continentName": "南美洲",
  "regionCode": "south-america",
  "countryName": "巴西",
  "shortName": "塞拉隆阶梯",
  "challengeTitle": "塞拉隆阶梯漫步",
  "teaser": "沿彩色阶梯拾级而上，寻找瓷砖图案",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "里约热内卢",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Escadaria_Selar%C3%B3n",
  "locationScope": "landmark"
 },
 {
  "id": "iguazu",
  "name": "伊瓜苏 · 雨林步道",
  "lat": -25.6953,
  "lon": -54.4367,
  "kind": "wilderness",
  "country": "AR",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "南美洲 · 阿根廷 / 巴西边境",
  "subtitle": "在潮湿林径与观察平台间选择路线",
  "duration": "路线筹备中",
  "description": "在潮湿林径与观察平台间选择路线。这是旷野探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "负重基准",
   "平衡"
  ],
  "skills": [
   "navigation",
   "terrainReading",
   "campSetup"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "south-america",
  "continentName": "南美洲",
  "regionCode": "south-america",
  "countryName": "阿根廷 / 巴西边境",
  "shortName": "伊瓜苏",
  "challengeTitle": "雨林水声",
  "teaser": "在潮湿林径与观察平台间选择路线",
  "experienceType": "旷野探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "galapagos",
  "name": "加拉帕戈斯 · 岛屿水域",
  "lat": -0.9538,
  "lon": -90.9656,
  "kind": "diving",
  "country": "EC",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "南美洲 · 厄瓜多尔",
  "subtitle": "以水域技能和海况选择观察方式",
  "duration": "路线筹备中",
  "description": "以水域技能和海况选择观察方式。这是水下探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "耐寒"
  ],
  "skills": [
   "swimming",
   "openWater",
   "scuba"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "south-america",
  "continentName": "南美洲",
  "regionCode": "south-america",
  "countryName": "厄瓜多尔",
  "shortName": "加拉帕戈斯",
  "challengeTitle": "海流与岛屿",
  "teaser": "以水域技能和海况选择观察方式",
  "experienceType": "水下探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "sydney",
  "name": "悉尼歌剧院 · 悉尼",
  "lat": -33.8568,
  "lon": 151.2153,
  "kind": "city",
  "country": "AU",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "大洋洲 · 澳大利亚",
  "subtitle": "沿歌剧院海滨步道观景，观察帆形屋顶与海港",
  "duration": "路线筹备中",
  "description": "沿歌剧院海滨步道观景，观察帆形屋顶与海港。本版可查看所在位置，互动路线筹备中。",
  "abilities": [
   "耐力",
   "负重基准"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "oceania",
  "continentName": "大洋洲",
  "regionCode": "oceania",
  "countryName": "澳大利亚",
  "shortName": "悉尼歌剧院",
  "challengeTitle": "悉尼歌剧院漫步",
  "teaser": "沿歌剧院海滨步道观景，观察帆形屋顶与海港",
  "experienceType": "城市探索",
  "coordinateType": "WGS84 地标参考锚点，非入口或路线起点",
  "parentCity": "悉尼",
  "geoSourceUrl": "https://en.wikipedia.org/wiki/Sydney_Opera_House",
  "locationScope": "landmark"
 },
 {
  "id": "great-barrier-reef",
  "name": "大堡礁 · 珊瑚水域",
  "lat": -16.5,
  "lon": 145.9,
  "kind": "diving",
  "country": "AU",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "大洋洲 · 澳大利亚",
  "subtitle": "结合专项资格与能见度观察礁区",
  "duration": "路线筹备中",
  "description": "结合专项资格与能见度观察礁区。这是水下探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "耐寒"
  ],
  "skills": [
   "swimming",
   "openWater",
   "scuba"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "oceania",
  "continentName": "大洋洲",
  "regionCode": "oceania",
  "countryName": "澳大利亚",
  "shortName": "大堡礁",
  "challengeTitle": "珊瑚观察课",
  "teaser": "结合专项资格与能见度观察礁区",
  "experienceType": "水下探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "milford-sound",
  "name": "米尔福德 · 峡湾林径",
  "lat": -44.6718,
  "lon": 167.925,
  "kind": "wilderness",
  "country": "NZ",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "大洋洲 · 新西兰",
  "subtitle": "在峡湾边的湿滑路径上保持稳定",
  "duration": "路线筹备中",
  "description": "在峡湾边的湿滑路径上保持稳定。这是旷野探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "负重基准",
   "平衡"
  ],
  "skills": [
   "navigation",
   "terrainReading",
   "campSetup"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "oceania",
  "continentName": "大洋洲",
  "regionCode": "oceania",
  "countryName": "新西兰",
  "shortName": "米尔福德",
  "challengeTitle": "峡湾与湿林",
  "teaser": "在峡湾边的湿滑路径上保持稳定",
  "experienceType": "旷野探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "uluru",
  "name": "乌鲁鲁 · 红土旷野",
  "lat": -25.3444,
  "lon": 131.0369,
  "kind": "wilderness",
  "country": "AU",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "大洋洲 · 澳大利亚",
  "subtitle": "在地面标定路线中安排遮阳与补水",
  "duration": "路线筹备中",
  "description": "在地面标定路线中安排遮阳与补水。这是旷野探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "负重基准",
   "平衡"
  ],
  "skills": [
   "navigation",
   "terrainReading",
   "campSetup"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "oceania",
  "continentName": "大洋洲",
  "regionCode": "oceania",
  "countryName": "澳大利亚",
  "shortName": "乌鲁鲁",
  "challengeTitle": "红土环线",
  "teaser": "在地面标定路线中安排遮阳与补水",
  "experienceType": "旷野探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "taveuni",
  "name": "塔韦乌尼 · 太平洋海岛",
  "lat": -16.841,
  "lon": -179.98,
  "kind": "island",
  "country": "FJ",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "大洋洲 · 斐济",
  "subtitle": "沿热带海岸观察天气与海湾",
  "duration": "路线筹备中",
  "description": "沿热带海岸观察天气与海湾。这是海岛探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "耐热"
  ],
  "skills": [
   "navigation",
   "photography"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "oceania",
  "continentName": "大洋洲",
  "regionCode": "oceania",
  "countryName": "斐济",
  "shortName": "塔韦乌尼",
  "challengeTitle": "日界线旁的岛",
  "teaser": "沿热带海岸观察天气与海湾",
  "experienceType": "海岛探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "tongariro",
  "name": "汤加里罗 · 火山高地",
  "lat": -39.1569,
  "lon": 175.6324,
  "kind": "mountain",
  "country": "NZ",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "大洋洲 · 新西兰",
  "subtitle": "在高地山径上应对风与坡度",
  "duration": "路线筹备中",
  "description": "在高地山径上应对风与坡度。这是山地探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "力量",
   "平衡"
  ],
  "skills": [
   "rockMovement",
   "navigation"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "oceania",
  "continentName": "大洋洲",
  "regionCode": "oceania",
  "countryName": "新西兰",
  "shortName": "汤加里罗",
  "challengeTitle": "火山高地",
  "teaser": "在高地山径上应对风与坡度",
  "experienceType": "山地探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "antarctic-peninsula",
  "name": "南极半岛 · 冰雪海岸",
  "lat": -64.75,
  "lon": -64.07,
  "kind": "polar",
  "country": "AQ",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "极地 · 南极地区",
  "subtitle": "在冰雪地带体验受冷与方向判断",
  "duration": "路线筹备中",
  "description": "在冰雪地带体验受冷与方向判断。这是冰雪探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "平衡",
   "耐寒"
  ],
  "skills": [
   "navigation",
   "cramponTravel"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "polar",
  "continentName": "极地",
  "regionCode": "polar",
  "countryName": "南极地区",
  "shortName": "南极半岛",
  "challengeTitle": "冰岸观察",
  "teaser": "在冰雪地带体验受冷与方向判断",
  "experienceType": "冰雪探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 },
 {
  "id": "svalbard",
  "name": "斯瓦尔巴 · 极地谷地",
  "lat": 78.2232,
  "lon": 15.6469,
  "kind": "polar",
  "country": "NO",
  "playable": false,
  "contentStatus": "concept",
  "photo": null,
  "region": "极地 · 挪威",
  "subtitle": "沿指定谷地路线观察冰雪环境",
  "duration": "路线筹备中",
  "description": "沿指定谷地路线观察冰雪环境。这是冰雪探索的虚拟路线构想，用于体验全球地点分布；具体场景与可操作挑战仍在筹备。",
  "abilities": [
   "耐力",
   "平衡",
   "耐寒"
  ],
  "skills": [
   "navigation",
   "cramponTravel"
  ],
  "photoCredit": null,
  "sourceUrl": null,
  "continent": "polar",
  "continentName": "极地",
  "regionCode": "polar",
  "countryName": "挪威",
  "shortName": "斯瓦尔巴",
  "challengeTitle": "极地长光",
  "teaser": "沿指定谷地路线观察冰雪环境",
  "experienceType": "冰雪探索",
  "coordinateType": "近似地理锚点，不是现实路线"
 }
];
const trailByPlace=new Map(TRAIL_PLACES.map(t=>[t.id,t]));
const catalogue=[...expandDestinationCatalog(BASE_WORLD_PLACES),...SCANNED_PLACES,...FEATURED_SPORT_PLACES].map(refineCollectionPlace);
const visitsById=new Map(visitWorldPlaces.map(place=>[place.id,place]));
const originalPlaces=[...catalogue.filter(p=>!trailByPlace.has(p.id)&&!visitsById.has(p.id)),...TRAIL_PLACES,...visitWorldPlaces];
const originalIds=new Set(originalPlaces.map(p=>p.id));
export const WORLD_PLACES=freezeRows([...originalPlaces,...makeInterestPlaces().filter(p=>!originalIds.has(p.id))]);

// Search the display projection returned by getExplorationProgress, not hidden
// canonical names. Locked locations never match by region, type or secret title.
export function filterWorldPlaces(places=[],{query='',kind='all',activity='all',region='all',onlyPlayable=false,ids=null}={}){
 const wanted=ids==null?null:new Set(Array.isArray(ids)||ids instanceof Set?ids:[]);
 const terms=String(query??'').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 const score=place=>place.visible===false||place.state==='locked'?3:place.playable===true?0:place.contentStatus==='preview'?1:2;
 return (Array.isArray(places)?places:[]).map((place,index)=>({place,index})).filter(({place})=>{
  if(!place||typeof place.id!=='string'||(wanted&&!wanted.has(place.id)))return false;
  const locked=place.visible===false||place.state==='locked';
  if(onlyPlayable&&place.playable!==true)return false;
  if(kind&&kind!=='all'&&(locked||place.kind!==kind))return false;
  if(activity&&activity!=='all'&&(locked||place.previewProfile?.activity!==activity))return false;
  if(region&&region!=='all'&&(locked||place.regionCode!==region))return false;
  const fields=locked?[place.name,place.region,place.subtitle,place.description]:[place.name,place.shortName,place.challengeTitle,place.teaser,place.region,place.parentCity,place.countryName,place.continentName,place.experienceType,place.experienceLabel,place.researchCategory,...(place.researchCategories||[]),...(place.searchAliases||[])];
  const haystack=fields.filter(value=>typeof value==='string').join(' ').toLocaleLowerCase();
  return terms.every(term=>haystack.includes(term));
 }).sort((a,b)=>score(a.place)-score(b.place)||a.index-b.index).map(({place})=>place);
}

const PASSPORT_PREFERENCE_VERSION=1;
export const DEFAULT_TRAVEL=Object.freeze({passport:true,passportPreferenceVersion:PASSPORT_PREFERENCE_VERSION,highAltitudeMeters:7000,scubaLevel:null,freedivingStars:null,qualificationSource:'游戏预设，非真实履历'});
export const QUALIFICATION_TRACKS=freezeRows([
 {id:'highAltitude',name:'高海拔经历',field:'highAltitudeMeters',active:true,source:'游戏预设，非真实履历',description:'按专项经历逐级开放更高海拔的路线；本次试玩预设7000米级经历。',levels:[5000,6000,7000,8000].map(id=>({id,name:`${id.toLocaleString('zh-CN')} m`}))},
 {id:'scuba',name:'水肺潜水',field:'scubaLevel',active:false,source:'未配置',description:'预留OW、AOW与救援潜水进阶；未录入资格不等于已具备相应路线能力。此处为游戏资格目录，不是现实证件。',levels:[{id:'OW',name:'OW',detail:'开放水域'},{id:'AOW',name:'AOW',detail:'进阶开放水域'},{id:'RE',name:'救援',detail:'救援潜水员'}]},
 {id:'freediving',name:'自由潜水',field:'freedivingStars',active:false,source:'未配置',description:'预留1、2、3星专项进阶；不同体系的资格后续通过规则映射，本版不授予潜水资格。',levels:[{id:1,name:'1星'},{id:2,name:'2星'},{id:3,name:'3星'}]},
]);

export function normalizeTravel(travel={}){
 const source=travel&&typeof travel==='object'?travel:{};
 const hasAltitude=Object.hasOwn(source,'highAltitudeMeters');
 const altitude=hasAltitude?(typeof source.highAltitudeMeters==='number'&&Number.isFinite(source.highAltitudeMeters)?Math.max(0,source.highAltitudeMeters):null):DEFAULT_TRAVEL.highAltitudeMeters;
 return {passport:typeof source.passport==='boolean'?source.passport:DEFAULT_TRAVEL.passport,passportPreferenceVersion:PASSPORT_PREFERENCE_VERSION,highAltitudeMeters:altitude,
  scubaLevel:QUALIFICATION_TRACKS.find(track=>track.id==='scuba').levels.find(level=>level.id===source.scubaLevel)?.id??null,
  freedivingStars:QUALIFICATION_TRACKS.find(track=>track.id==='freediving').levels.find(level=>level.id===source.freedivingStars)?.id??null,
  qualificationSource:typeof source.qualificationSource==='string'?source.qualificationSource:DEFAULT_TRAVEL.qualificationSource,
  completedRoutes:Array.isArray(source.completedRoutes)?source.completedRoutes.filter((r,i,rows)=>r?.locationId==='everest'&&routeVariant(r.variant)&&rows.findIndex(x=>x?.locationId===r.locationId&&x?.variant===r.variant)===i).map(r=>({locationId:r.locationId,variant:r.variant})):[]};
}

// Earlier clients wrote passport:false at startup before any off switch
// existed. At the storage boundary only, move those profiles to the new default.
export function readSavedTravel(raw){
 const travel=normalizeTravel(raw);
 if(!Number.isInteger(raw?.passportPreferenceVersion)||raw.passportPreferenceVersion<PASSPORT_PREFERENCE_VERSION)travel.passport=DEFAULT_TRAVEL.passport;
 return travel;
}

const settledOutcomes=new Set(['complete','summit_assisted','retreated','assisted']);
const independentOutcomes=new Set(['complete','retreated']);
const routeVariant=value=>['summer','winter'].includes(value)?value:null;

// Add this object to each result record. An unknown old variant stays unknown;
// completing an earlier v4 route must not silently count as a summer victory.
export function buildExplorationMilestones(run,practice=null){
 const events=Array.isArray(run?.events)?run.events:[];
 const isPractice=!!practice;
 const outcome=run?.outcome??null;
 const settled=run?.finished===true&&settledOutcomes.has(outcome);
 const bridgePassed=events.some(event=>event?.type==='bridgePassed');
 const wallSegments=Math.min(3,events.filter(event=>event?.type==='wallGroupPassed').length);
 const summit=run?.summit===true;
 const independentReturn=settled&&independentOutcomes.has(outcome);
 const safeSettled=settled;
 return {version:1,locationId:'everest',variant:routeVariant(run?.variant),practice:isPractice,outcome,settled,bridgePassed,wallSegments,summit,independentReturn,safeSettled,
  eligibleJourney:!isPractice&&safeSettled&&(bridgePassed||wallSegments>0||summit)};
}

// Histories are local game records, not security credentials. Nevertheless, read
// structured facts conservatively: no prose parsing, no inferred season.
export function getHistoryMilestones(record){
 if(!record||typeof record!=='object')return null;
 const m=record.milestones;
 const practice=!!record.practice||m?.practice===true;
 if(practice)return null;
 const locationId=m?.locationId??record.locationId??'everest';
 if(locationId!=='everest')return null;
 const outcome=record.outcome??m?.outcome??(record.complete===true?'complete':null);
 if(!settledOutcomes.has(outcome))return null;
 if(m?.version===1){
  const settled=m.settled===true;
  const bridgePassed=m.bridgePassed===true,wallSegments=Math.max(0,Math.min(3,Number.isInteger(m.wallSegments)?m.wallSegments:0));
  const summit=m.summit===true&&record.summit!==false;
  return {version:1,locationId,variant:routeVariant(m.variant),practice:false,outcome,settled,
   bridgePassed,wallSegments,summit,
   independentReturn:settled&&m.independentReturn===true&&independentOutcomes.has(outcome),
   safeSettled:settled&&m.safeSettled===true,
   eligibleJourney:settled&&m.safeSettled===true&&(bridgePassed||wallSegments>0||summit)};
 }
 // Older result records imply settlement through their explicit final outcome.
 // A wall choice proves this non-practice run reached the wall after the bridge;
 // it is an experience marker only, and never implies a seasonal completion.
 const summit=record.summit===true;
 const bridgePassed=summit||(Array.isArray(record.choices)&&record.choices.length>0);
 return {version:0,locationId,variant:routeVariant(record.variant),practice:false,outcome,settled:true,bridgePassed,wallSegments:0,summit,
  independentReturn:independentOutcomes.has(outcome),safeSettled:true,eligibleJourney:bridgePassed||summit};
}

// Route achievements outlive the short, user-visible list of recent sessions.
// Only settled, non-practice summit + independent-return records grant one.
export function rememberRouteCompletions(travel={},history=[]){
 const next=normalizeTravel(travel);
 for(const record of Array.isArray(history)?history:[]){
  const m=getHistoryMilestones(record);
  if(!m||!m.variant||!m.settled||!m.summit||m.outcome!=='complete'||!m.independentReturn||!hasOpenEverestQualification(record))continue;
  if(!next.completedRoutes.some(r=>r.locationId===m.locationId&&r.variant===m.variant))next.completedRoutes.push({locationId:m.locationId,variant:m.variant});
 }
 return next;
}
export function hasSummerCompletion(history=[],travel={}){
 if(normalizeTravel(travel).completedRoutes.some(r=>r.locationId==='everest'&&r.variant==='summer'))return true;
 return (Array.isArray(history)?history:[]).some(record=>{
  const m=getHistoryMilestones(record);
  return !!m&&m.variant==='summer'&&m.settled&&m.summit&&m.outcome==='complete'&&m.independentReturn&&hasOpenEverestQualification(record);
 });
}

export function getExplorationProgress(history=[],travel=DEFAULT_TRAVEL){
 const travelState=normalizeTravel(travel),summerCompleted=hasSummerCompletion(history,travelState);
 const places=WORLD_PLACES.map(place=>{
  const overseas=place.country!=='CN',visible=!overseas||travelState.passport;
  if(!visible)return {...copy(place),name:'境外地点',shortName:'境外地点',challengeTitle:'尚未发现的路线',teaser:'开启探索护照后查看',countryName:'尚未发现',continent:'undiscovered',continentName:'尚未发现',regionCode:'undiscovered',kind:'undiscovered',experienceType:'待探索',duration:'',photo:null,photoCredit:null,sourceUrl:null,region:'尚未发现',subtitle:'护照之外，还有新的世界',description:'在「我的」开启探索护照，可查看境外地点。',abilities:[],skills:[],visible:false,unlocked:false,state:'locked',playable:false,
   previewProfile:null,interestLabel:null,parentCity:null,activityType:null,experienceLabel:'待探索',researchCategory:null,researchCandidateIds:[],researchCategories:[],searchAliases:[],researchSourceUrls:[],geoSourceUrl:null,coordinateStatus:null,
   unlockTitle:'探索护照已关闭',unlockDescription:'在「我的」打开探索护照，可查看境外地点。',nextAction:'passport-settings'};
  const ready=place.contentStatus==='playable';
  return {...copy(place),visible:true,unlocked:true,state:ready?'available':'preview',playable:ready,
   unlockTitle:ready?'起步地点 · 可试玩':place.contentStatus==='concept'?'虚拟路线构想 · 内容筹备中':'地点已发现 · 路线筹备中',
   unlockDescription:place.capability==='field-walk'?'可沿这段实地路线步行并原路返回。':place.capability==='scene-visit'?'可从地点详情进入现场。':ready?'专项经历、身体与技能条件在路线整备中检查。':place.contentStatus==='concept'?'此点展示虚拟路线构想与地理锚点，具体场景和挑战尚未制作。':'已开放地点与实景预览；护照不会把尚未制作的路线变成可玩内容。',nextAction:place.capability==='field-walk'||place.capability==='scene-visit'?'preview':ready?'detail':'preview'};
 });
 const discoveredIds=places.filter(place=>place.visible).map(place=>place.id);
 const nextGoal=!travelState.passport?{id:'passport',title:'探索境外地点',description:'探索护照已关闭，目前仅显示境内地点。',action:'passport-settings',label:'在我的开启',placeId:null}:
  !summerCompleted?{id:'summer',title:'为冬季路线留下经历',description:'完成珠峰夏季全程并独立返回，满足冬季路线的经历条件。',action:'detail',label:'查看珠峰路线',placeId:'everest'}:
  {id:'winter',title:'看看冬季的珠峰',description:'夏季经历条件已满足；进入路线详情查看身体与技术要求。',action:'detail',label:'查看冬季路线',placeId:'everest'};
 return {discoveredIds,discoveredCount:discoveredIds.length,total:places.length,places,nextGoal,travel:travelState,summerCompleted};
}

const numeric=value=>typeof value==='number'&&Number.isFinite(value)?value:null;
function requirement(id,label,actual,required,kind){return {id,label,actual,required,kind,met:actual!==null&&actual>=required};}

export function getRouteAccess({history=[],travel=DEFAULT_TRAVEL,body={},skills={},variant='summer'}={}){
 const v=routeVariant(variant),t=normalizeTravel(travel),isWinter=v==='winter';
 if(!v)return {allowed:false,variant:null,requirements:[{id:'variant',label:'路线版本',actual:variant,required:'summer / winter',kind:'route',met:false}],reason:'请选择已定义的夏季或冬季路线。'};
 const requirements=[
  requirement('altitude','7000米级专项经历',numeric(t.highAltitudeMeters),7000,'experience'),
  requirement('endurance','耐力',numeric(body?.endurance),55,'body'),
  requirement('strength','力量',numeric(body?.strength),50,'body'),
  requirement('balance','平衡',numeric(body?.balance),45,'body'),
  requirement('iceTool','冰镐使用',numeric(skills?.iceTool),isWinter?2:1,'skill'),
  requirement('fixedRope','固定绳操作',numeric(skills?.fixedRope),isWinter?2:1,'skill'),
 ];
 if(isWinter)requirements.push({id:'summerCompletion',label:'夏季登顶并独立返回',actual:hasSummerCompletion(history,t),required:true,kind:'season',met:hasSummerCompletion(history,t)});
 const missing=requirements.filter(item=>!item.met),allowed=missing.length===0;
 const reason=allowed?'路线条件已满足；途中仍需应对天气与身体变化。':`尚需满足：${missing.map(item=>item.kind==='body'?`${item.label}≥${item.required}`:item.kind==='skill'?`${item.label}达到${item.required===1?'入门':'熟练'}`:item.label).join('、')}。`;
 return {allowed,variant:v,name:isWinter?'珠峰冬季路线':'珠峰夏季路线',requirements,reason};
}
