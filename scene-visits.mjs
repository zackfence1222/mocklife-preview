import {sonevaDiveStory} from './community/soneva-story.mjs';

const sceneRoot = './scene-visits/';
const landmark = site => `landmarks/index.html?scene=${site}&embedded=1`;

const places = {
  'soneva-jani-water-villa': {
    name: 'Soneva Jani 水屋', stories: [sonevaDiveStory.title],
    shortName: '水屋与珊瑚礁',
    country: 'MV', countryName: '马尔代夫', region: '诺努环礁', continent: 'asia',
    lat: 5.720, lon: 73.414, kind: 'island', group: 'island',
    theme: '海岛与度假', aliases: ['马尔代夫水屋', 'R03', 'Tabuhan', '珊瑚礁', '潮汐假日'],
    description: '从 R03 水屋走到露台，选好潜水装备后乘船下潜。这段虚拟旅程用剪辑连接马尔代夫礁湖与印尼 Tabuhan 礁区。',
    image: 'r03-water-villa.webp', imageAlt: 'R03 水屋与礁湖的场景渲染',
    mapSource: 'https://www.mlsa.gov.mv/psm/N%20Medhufaru.pdf',
    credits: 'tabuhan/journey/credits.html', entry: 'tabuhan/journey/index.html',
  },
  'rome-colosseum': {
    name: '罗马斗兽场',
    country: 'IT', countryName: '意大利', region: '罗马', continent: 'europe',
    lat: 41.8902, lon: 12.4922, kind: 'city', group: 'culture',
    theme: '遗产与建筑', aliases: ['Colosseum', 'Rome', '罗马'],
    description: '沿看台侧廊走到栏杆边，回望拱券和竞技场。可漫步范围沿侧廊展开。',
    image: 'rome-colosseum.webp', imageAlt: '斗兽场看台侧廊的场景渲染',
    mapSource: 'https://whc.unesco.org/en/list/91/',
    credits: 'landmarks/credits.html', entry: landmark('rome'),
  },
  'berlin-brandenburg-gate': {
    name: '柏林勃兰登堡门', shortName: '勃兰登堡门',
    country: 'DE', countryName: '德国', region: '柏林', continent: 'europe',
    lat: 52.5163, lon: 13.3777, kind: 'city', group: 'culture',
    theme: '遗产与建筑', aliases: ['Brandenburg Gate', 'Brandenburger Tor', '柏林'],
    description: '从巴黎广场走向柱廊，在门洞内抬头看石刻，再回望广场。',
    image: 'berlin-brandenburg-gate.webp', imageAlt: '勃兰登堡门门洞的场景渲染',
    mapSource: 'https://www.visitberlin.de/en/brandenburg-gate',
    credits: 'landmarks/scenes/berlin/credits.html', entry: landmark('berlin'),
  },
  'osaka-shitennoji': {
    name: '大阪四天王寺五重塔', shortName: '四天王寺五重塔',
    country: 'JP', countryName: '日本', region: '大阪', continent: 'asia',
    lat: 34.6535, lon: 135.5167, kind: 'city', group: 'culture',
    theme: '遗产与建筑', aliases: ['Shitennoji', 'Shitennō-ji', '四天王寺', '大阪'],
    description: '从西南庭院走近石阶与朱漆门，抬头看五重塔最低一层檐下的瓦当和椽端。',
    image: 'osaka-shitennoji.webp', imageAlt: '四天王寺五重塔与庭院的场景渲染',
    mapSource: 'https://www.shitennoji.or.jp/',
    credits: 'landmarks/credits.html', entry: landmark('osaka'),
  },
  'petra-treasury': {
    name: '佩特拉卡兹尼神殿', shortName: '卡兹尼神殿',
    country: 'JO', countryName: '约旦', region: '佩特拉', continent: 'asia',
    lat: 30.3220, lon: 35.4516, kind: 'city', group: 'culture',
    theme: '遗产与建筑', aliases: ['Petra', 'Al-Khazneh', 'The Treasury', '佩特拉'],
    description: '从右前庭走近岩壁上的门廊，抬头看六根柱子和上下两层石刻。',
    image: 'petra-treasury.webp', imageAlt: '卡兹尼神殿右前庭的场景渲染',
    mapSource: 'https://whc.unesco.org/en/list/326/',
    credits: 'landmarks/credits.html', entry: landmark('petra'),
  },
};

const coordinateBasis = '地点参考锚点，和可活动范围分开';
const continentNames = {asia: '亚洲', europe: '欧洲'};
const imagePath = place => `${sceneRoot}covers/${place.image}`;

export function sceneVisit(id) {
  if (id === 'everest') {
    return {name: '珠峰 · 南坡远征', url: `${sceneRoot}everest/journey/index.html?embedded=1`};
  }
  if (!Object.hasOwn(places, id)) return null;
  const place = places[id];
  return {name: place.name, url: sceneRoot + place.entry};
}

export const visitWorldPlaces = Object.entries(places).map(([id, place]) => ({
  id, name: place.name, shortName: place.shortName ?? place.name,
  lat: place.lat, lon: place.lon, kind: place.kind, country: place.country,
  countryName: place.countryName, region: place.region,
  continent: place.continent, continentName: continentNames[place.continent], regionCode: place.continent,
  description: place.description, subtitle: place.description, teaser: place.description,
  photo: imagePath(place), photoCredit: 'MockLife · 场景渲染', sourceUrl: sceneRoot + place.credits,
  coordinateType: coordinateBasis, geoSourceUrl: place.mapSource, searchAliases: place.aliases,
  experienceType: place.theme, abilities: [], skills: [], playable: true, contentStatus: 'playable',
  capability: 'scene-visit',
}));

export function visitCover(id) {
  if (!Object.hasOwn(places, id)) return null;
  const place = places[id];
  return {
    path: imagePath(place), subject: place.imageAlt, width: 960, height: 540,
    kind: 'scan-render', label: '场景渲染', position: '50% 50%',
  };
}

export function visitAtlasPlace(id) {
  if (!Object.hasOwn(places, id)) return null;
  const place = places[id];
  const sourceUrl = sceneRoot + place.credits;
  return {
    id, name: place.name, shortName: place.shortName ?? place.name,
    theme: place.theme, group: place.group, country: place.countryName, countryCode: place.country,
    region: place.region, lat: place.lat, lon: place.lon, intro: place.description, playable: true,
    hero: {
      url: imagePath(place), thumb: imagePath(place), kind: 'render',
      alt: place.imageAlt, caption: place.imageAlt, credit: 'MockLife · 场景渲染', sourceUrl,
    },
    anchors: [{
      id: 'place', name: place.name, lat: place.lat, lon: place.lon, kind: 'landmark',
      sourceUrl: place.mapSource, basis: coordinateBasis,
    }],
    stories: [], related: [], nearby: [], sources: [{label: '场景素材与许可', url: sourceUrl}],
  };
}

export const visitDirectoryPlaces = Object.entries(places).map(([id, place]) => ({
  id, name: place.name, country: place.countryName, region: place.region,
  continent: continentNames[place.continent], theme: place.theme, group: place.theme,
  tags: [place.theme], stories: place.stories || [], work: '', walk: true,
  photo: '.' + imagePath(place), position: '50% 50%', imageType: '场景渲染', caption: place.imageAlt,
}));
