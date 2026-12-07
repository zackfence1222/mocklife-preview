// Two named places shared by the upstream MySim lake/coast prototype.
// WGS84 points locate a property or park viewpoint, never the scanner pose.
const captures = [
  {
    id: 'rusall-terrace', name: '科莫湖 · 鲁萨尔露台', country: 'IT', countryName: '意大利',
    region: '科莫湖 · 特雷梅齐纳', kind: 'city', activity: 'citywalk', experienceLabel: '城市漫步',
    lat: 45.9876, lon: 9.2252, scope: 'hotel-property', anchor: 'Hotel Rusall 酒店位置',
    geoSourceUrl: 'https://www.gujjutours.com/en/hotels/tremezzo-88238/hotel-rusall-2498878',
    infoUrl: 'https://www.rusallhotel.com/en/contatti', focus: '露台与湖岸',
    teaser: '从泳池外沿望向科莫湖对岸的山脊。', scan: 'a2d0eace', scene: 'lake', author: 'tosolini',
    aliases: ['Lake Como', 'Hotel Rusall', 'Tremezzina', 'Tremezzo', '科莫湖酒店'],
    observation: '泳池外侧的铺地露台', readingTitle: '从露台看湖',
    reading: '酒店位于科莫湖西岸的 Rogaro。扫描中能看到露台边的躺椅、围栏，以及远处的湖面和群山。地图标出酒店所在位置，拍摄机位未经定位。',
    boundary: '本站展示露台扫描的作者封面。外部漫游覆盖泳池外侧的一段铺地；水面保留采集时的外观。',
  },
  {
    id: 'slufter-dunes', name: '特塞尔岛 · 斯吕夫特沙丘', shortName: '斯吕夫特沙丘', country: 'NL', countryName: '荷兰',
    region: '特塞尔岛 · 德斯吕夫特', kind: 'wilderness', activity: 'hiking', experienceLabel: '徒步',
    lat: 53.13115, lon: 4.81593, scope: 'nature-reserve-viewpoint', anchor: 'De Slufter 入口观景台',
    geoSourceUrl: 'https://www.fietsnetwerk.nl/en/places/viewpoint-de-slufter-de-cocksdorp/',
    infoUrl: 'https://www.texel.net/en/about-texel/explore-the-countryside/nature-reserves/de-slufter/', focus: '沙脊与潮滩',
    teaser: '沿浅色沙脊的缺口，望向开阔的潮滩。', scan: '24cc6561', scene: 'coast', author: 'roelof',
    aliases: ['Texel', 'Slufter Dune', 'De Slufter', '斯吕夫特', '特塞尔沙丘'],
    observation: '斯吕夫特沙丘的沙脊与洼地', readingTitle: '向北海敞开的沙丘',
    reading: '斯吕夫特的潮汐会进入沙丘之间的低地。从入口的台阶可俯瞰湿地，步道通向海滩。地图标在入口观景台；作者记录了保护区中的局部沙丘，具体拍摄机位未知。',
    boundary: '本站展示沙丘扫描的作者封面。外部漫游覆盖一段沙地，可观察静态地貌；现场潮位、步道和可通行范围随环境变化。',
  },
];

const scenePage = capture => 'https://superspl.at/scene/' + capture.scan;
const coverPath = capture => './assets/activity-preview/scans/' + capture.id + '.webp';
export const SCANNED_PLACES = captures.map(p => ({
  id:p.id, name:p.name, shortName:p.shortName||p.name, country:p.country, countryName:p.countryName,
  kind:p.kind, region:p.region, regionCode:'europe', continent:'europe', continentName:'欧洲',
  lat:p.lat, lon:p.lon, geoSourceUrl:p.geoSourceUrl, locationScope:p.scope, coordinateStatus:'approximate-reference',
  playable:false, previewOnly:true, contentStatus:'preview', duration:'地点预览', abilities:[], skills:[],
  searchAliases:p.aliases, photo:coverPath(p), photoCredit:p.author + ' · CC BY 4.0 · 实景扫描封面',
  sourceUrl:scenePage(p), subtitle:p.teaser, teaser:p.teaser, challengeTitle:p.observation, description:p.teaser,
  experienceLabel:p.experienceLabel, experienceType:p.activity, activityType:p.activity,
  previewProfile:{activity:p.activity,focus:{label:p.anchor,lat:p.lat,lon:p.lon,scope:p.scope,sourceUrl:p.geoSourceUrl},
    keyPoints:[],route:null,extent:null,heading:null,sourceUrls:[p.infoUrl],coverage:'local-scan-preview',
    subject:p.focus,boundary:p.boundary,limitations:'地点参照坐标；拍摄机位未注册。'},
}));
export const SCANNED_MEDIA = Object.fromEntries(captures.map(p => [p.id,Object.freeze({
  id:p.scan, kind:'photograph', origin:'scan-render', path:coverPath(p), label:'扫描封面',
  subject:p.observation, author:p.author, captureDate:null, license:'CC BY 4.0',
  licenseUrl:'https://creativecommons.org/licenses/by/4.0/', sourceUrl:scenePage(p),
  provenanceUrl:'./assets/activity-preview/scans/sources.json',
})]));
export const SCANNED_READINGS = Object.fromEntries(captures.map(p => [p.id,{
  chapters:[{id:p.id+'-scan',title:p.readingTitle,paragraphs:[p.reading],facts:[],
    links:[{label:'在地球查看地点坐标 ↗',url:'./index.html?destination='+encodeURIComponent(p.id)}],
    sourceUrls:[p.infoUrl],sourceCheckedAt:'2026-11-05'}],
}]));
