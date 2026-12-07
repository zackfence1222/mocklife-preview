import {FEATURED_SPORT_READINGS} from './featured-sport-places.mjs?build=v21.2-20261105-route-stories';
// Optional, source-backed long reading. This module owns no scene, navigation,
// passport, time, abilities or route state. Missing coverage returns null.
import {SCANNED_READINGS} from './scanned-destinations.mjs?build=v21.2-20261105-route-stories';
const deepFreeze = value => {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
};

export const PLACE_READING_SOURCES = deepFreeze({
  everestDem: {
    title: '珠峰原始DEM与来源说明',
    url: './assets/everest-source.md',
    checkedAt: '2026-11-04',
    identity: 'everest-dem-osm-v1',
    sha256: 'bba6e3b1f44e286b37fae16aeb857ebd13bc5f69aca7334f3d7b381fd89d2650',
    role: '原仓库归档数据，非新测绘',
  },
  everestRoute: {
    title: '珠峰南坳历史OSM线与独立营地审计',
    url: './assets/routes/everest-south-col.provenance.json',
    checkedAt: '2026-11-04',
    snapshotAt: '2026-10-01T07:03:20Z',
    role: '原始OSM地图线与POI归档，一手数据库派生',
  },
  spcc: {
    title: 'SPCC · Khumbu Icefall Route Construction',
    url: 'https://www.spcc.org.np/index.php/our-engagement/khumbu-icefall-route-construction',
    checkedAt: '2026-11-04',
    role: '冰瀑线路建设与维护机构的一手介绍',
  },
  fujiTrails: {
    title: '富士登山官方 · 四条路线与入口比较',
    url: 'https://www.fujisan-climb.jp/en/comparison-of-routes/',
    checkedAt: '2026-11-04',
    role: '富士登山官方路线介绍；不将时效开放信息固化为游戏规则',
  },
  fujiSigns: {
    title: '富士登山官方 · 路线标记',
    url: 'https://www.fujisan-climb.jp/en/avoid-getting-lost/',
    checkedAt: '2026-11-04',
    role: '官方路线识别资料',
  },
  milford: {
    title: '新西兰保护部 · Milford Track',
    url: 'https://www.doc.govt.nz/milfordtrack',
    checkedAt: '2026-11-04',
    role: 'DOC管理机构的步道与地貌介绍',
  },
  milfordGuide: {
    title: '新西兰保护部 · Milford Track步道指南',
    url: 'https://www.doc.govt.nz/globalassets/documents/parks-and-recreation/tracks-and-walks/fiordland/milford-track-walking-guide-brochure.pdf',
    checkedAt: '2026-11-04',
    role: 'DOC官方指南；距离属于整条步道，非本预览覆盖范围',
  },
  silfra: {
    title: '辛格韦德利国家公园 · Silfra地名与地理',
    url: 'https://www.thingvellir.is/fraedsla/ornefni/s/silfra/',
    checkedAt: '2026-11-04',
    role: '国家公园一手地理说明，冰岛语原文',
  },
  silfraNature: {
    title: '辛格韦德利国家公园 · 自然与地质',
    url: 'https://www.thingvellir.is/en/education/nature/',
    checkedAt: '2026-11-04',
    role: '国家公园一手自然地理介绍',
  },
  monteCarlo: {
    title: '蒙特卡洛大师赛官方 · 赛事与场馆',
    url: 'https://montecarlotennismasters.com/en/tournament/tournament-info/',
    checkedAt: '2026-11-04',
    role: '赛事主办方一手资料',
  },
  lauberhorn: {
    title: 'Jungfrau · Lauberhorn race track',
    url: 'https://www.jungfrau.ch/en-gb/jungfrau-ski-region/grindelwald-wengen/lauberhorn-race-track/',
    checkedAt: '2026-11-04',
    role: '山地铁路/雪区运营方一手介绍',
  },
  parisBridge: {
    title: '巴黎官方旅游局 · Pont Alexandre III',
    url: 'https://parisjetaime.com/transport/pont-alexandre-iii-p1875',
    checkedAt: '2026-11-04',
    role: '巴黎官方旅游局地标介绍',
  },
  parisArchive: {
    title: '巴黎市立博物馆 · 1900年亚历山大三世桥建造档案',
    url: 'https://parismuseescollections.paris.fr/en/node/842975',
    checkedAt: '2026-11-04',
    role: '巴黎市立博物馆原始馆藏记录；仅链接，未复制影像',
  },
  ericeira: {
    title: 'Save The Waves · Ericeira World Surfing Reserve',
    url: 'https://www.savethewaves.org/ericeira/',
    checkedAt: '2026-11-04',
    role: '世界冲浪保护区项目机构的一手介绍',
  },
  ribeira: {
    title: 'EuroVelo Portugal · Praia de Ribeira d’Ilhas',
    url: 'https://euroveloportugal.com/pt/poi/praia-de-ribeira-dilhas',
    checkedAt: '2026-11-04',
    role: '当地官方自行车路线网站的具名海滩资料与坐标',
  },
});

const source = id => PLACE_READING_SOURCES[id].url;
const chapter = (id, title, paragraphs, sourceIds, extra = {}) => ({
  id, title, paragraphs, facts: [], links: [],
  sourceUrls: sourceIds.map(source),
  sourceCheckedAt: '2026-11-04',
  ...extra,
});

const readings = deepFreeze({
  ...SCANNED_READINGS,
  ...FEATURED_SPORT_READINGS,
  everest: {
    chapters: [
      chapter('everest-relief', '先读地势，再看线路', [
        '这张图从本项目归档的珠峰高程网格派生。细线每隔100米，较粗线每隔500米；等高线密集处，地面在较短水平距离内变化更陡。阴影只帮助辨认山势，不表示当时的日照或雪况。',
        '高程保留原始采样，没有把山顶抬高到标称峰高。源DEM最高采样为8744米，图上珠峰8848.86米来自独立OSM标签；两种数值表达的对象不同。',
      ], ['everestDem'], {
        facts: [
          {label: '原高程网格', value: '257 × 257'},
          {label: '东西 / 南北采样间隔', value: '72.87 / 52.12', unit: 'm'},
          {label: '地理范围', value: '86.81–87.00°E · 27.945–28.065°N'},
        ],
        map: {
          kind: 'contours',
          imageUrl: './assets/destination-guides/everest-contours.webp',
          sourceUrl: './assets/destination-guides/everest-contours.provenance.json',
          intervalMetres: 100,
          verticalDatum: '源数据以海平面以上米记录；具体垂直基准与geoid改正未核准',
          caption: '原DEM派生地势图。OSM归档线路与营地参照保持原坐标；不是当季线路或现实导航。',
        },
        links: [
          {label: '放大查看地势图', url: './assets/destination-guides/everest-contours.png'},
          {label: '查看矢量资料图', url: './assets/destination-guides/everest-contours.svg'},
          {label: '下载原高程与线路数据', url: './assets/everest-source.json'},
        ],
      }),
      chapter('everest-archived-line', '一条历史地图线，六个独立参照点', [
        '橙线由归档OpenStreetMap数据的383个点构成，局部平面累计长度约13.85公里。这是地图水平线长，不是实测攀登距离，也不能换算成行走时间。',
        '大本营、C1至C4和珠峰的点位单独保留。大本营参照点距地图线起点约95.7米，C1距线约68.2米；图中没有把它们吸附在线上，也没有补画连接路径。这些点不是已确认的当季营地或补给站。',
      ], ['everestRoute'], {
        facts: [
          {label: 'OSM线路归档', value: '2026-10-01'},
          {label: '线路 / 独立点', value: '383个线点 / 6个参照点'},
          {label: '地图水平累计长度', value: 13.848, unit: 'km'},
        ],
        links: [{label: '查看归档线路与点位', url: './assets/routes/everest-south-col.geojson'}],
      }),
      chapter('everest-changing-icefall', '冰瀑中的线路为什么会变化', [
        'SPCC介绍，机构自1997年起承担昆布冰瀑攀登线路的建设与维护。负责这项工作的团队通常被称为“Icefall Doctors”。',
        '冰瀑持续不稳定，线路需要在登山期间监测和维护。因此，一份历史地图不能告诉我们某一季的梯桥、绳索、冰裂缝与可通行位置；本预览也没有这类当季调查。',
      ], ['spcc'], {facts: [{label: '资料中的建设维护机构', value: 'SPCC'}]}),
    ],
  },
  fuji: {
    chapters: [
      chapter('fuji-four-trails', '同一个山顶，四种入口', [
        '富士登山官方区分吉田、须走、御殿场和富士宫四条登山路线。它们的入口、爬升与上下降路线并不相同。吉田线从富士斯巴鲁线五合目起步，上行和下行分开。',
        '本预览的地理点仍是富士山峰顶参照，并非吉田五合目。观察峰体与寻找入口是两个尺度的问题。',
      ], ['fujiTrails'], {facts: [{label: '官方主要登山路线', value: 4, unit: '条'}]}),
      chapter('fuji-wayfinding', '颜色帮助识别路线', [
        '官方将四条路线的标记颜色统一用于路标与地图。颜色承担的是路线身份，不是难度排名，也不能用山顶方向代替返程路线识别。',
      ], ['fujiSigns'], {links: [{label: '查看官方路线标识说明', url: source('fujiSigns')}]}),
    ],
  },
  'milford-track': {
    chapters: [
      chapter('milford-pass-and-valleys', '在山口连接两侧谷地', [
        '米尔福德步道穿过冰川塑造的谷地、森林与瀑布地带，跨越Omanui / McKinnon Pass。DOC把山口纪念碑和山口避难棚分别介绍，山口地带是观察两侧谷地关系的位置。',
        '这里登记的是山口附近地理参照；它不等同于整条步道的起点，也不能从一个点推断所有步道转折。',
      ], ['milford']),
      chapter('milford-whole-track', '地图上的山口与整条步道', [
        'DOC步道指南给出的全程长度为53.5公里，路径穿过两个冰川谷地与麦金农山口。这个长度属于完整步道，不是本次地点预览的可步行范围。',
      ], ['milfordGuide'], {facts: [{label: 'DOC整条步道长度', value: 53.5, unit: 'km'}]}),
    ],
  },
  silfra: {
    chapters: [
      chapter('silfra-spring', '裂隙中的地下水', [
        '国家公园把Silfra描述为辛格韦德利湖西北部的一条裂隙。它的名字与流经其中的清澈地下水有关，这里也是湖区显著的泉水出口。',
        '从地理预览可以认识湖岸与裂谷环境；水下通道、深度和能见度没有包含在当前场景中。',
      ], ['silfra']),
      chapter('silfra-rift-valley', '裂谷不是一条精确的分界线', [
        '公园指出，把Silfra本身称为北美与欧亚板块的精确边界是一种误解。Almannagjá与Hrafnagjá之间是宽逾4公里的裂谷，Silfra是其中众多裂隙之一。',
        '理解这一点，可以把注意力从一条“分界缝”扩展到湖泊、熔岩地表与整片裂谷的空间关系。',
      ], ['silfra', 'silfraNature']),
    ],
  },
  'monte-carlo-country-club': {
    chapters: [
      chapter('monte-carlo-ground', '面向地中海的阶地球场', [
        '赛事官方将俱乐部描述为面向大海、分层布置的场地群。球场、阶地与海面之间的关系，是这里区别于封闭体育馆的空间特征。',
        '“Monte-Carlo”是赛事与俱乐部名称的一部分，场馆实际位于法国Roquebrune-Cap-Martin。',
      ], ['monteCarlo'], {facts: [{label: '场馆所在国家', value: '法国'}, {label: '主要比赛场地', value: '红土'}]}),
      chapter('monte-carlo-history', '赛事比当前影像更早', [
        '官方将赛事首届年份记为1897年。当前可主动打开的球场照片拍摄于2008年，是对当时球场与海岸关系的一次记录；它不能代表今天的看台、广告牌或赛事布局。',
      ], ['monteCarlo'], {facts: [{label: '赛事首届', value: 1897, unit: '年'}, {label: '预览照片拍摄', value: '2008-04-21'}], links: [{label: '照片作者、许可与处理记录', url: './assets/activity-preview/sources.json'}], sourceUrls: [source('monteCarlo'), './assets/activity-preview/sources.json']}),
    ],
  },
  'ski-lauberhorn': {
    chapters: [
      chapter('lauberhorn-landscape', '长距离速降与山势', [
        'Jungfrau官方列出的劳伯霍恩速降赛道长度为4480米，并称其为世界杯最长速降道。介绍中提及Hundschopf、Wasserstation与Hanneggschuss等路段名称。',
        '这里显示雪场所在山域；这些地名没有被连接成一条臆测赛道。当前也没有赛事布置、缆车路线或当季雪况数据。',
      ], ['lauberhorn'], {facts: [{label: '官方列出的速降赛道长度', value: 4480, unit: 'm'}]}),
    ],
  },
  'citywalk-paris-seine': {
    chapters: [
      chapter('alexandre-iii-city', '一座桥连接两岸的城市视线', [
        '亚历山大三世桥为1900年世界博览会揭幕。巴黎官方旅游局介绍，桥的一侧通向荣军院，另一侧是大皇宫与小皇宫；桥头四座高17米的柱顶饰有鎏金青铜飞马。',
        '从桥梁位置理解河面与两岸建筑的关系，比把整座巴黎标成一个景点更具体。巴黎市立博物馆保留了1900年的建桥影像，可继续阅读当时的城市记录。',
      ], ['parisBridge', 'parisArchive'], {facts: [{label: '揭幕年份', value: 1900, unit: '年'}, {label: '桥头柱高', value: 17, unit: 'm'}], links: [{label: '1900年建桥馆藏记录', url: source('parisArchive')}]}),
    ],
  },
  'surf-ericeira': {
    chapters: [
      chapter('ericeira-coast', '一处海滩，一片受保护的海岸', [
        'Save The Waves记录，埃里塞拉世界冲浪保护区在2011年获批并揭幕，是第二个世界冲浪保护区。它覆盖约5公里海岸，包含里贝拉迪利亚斯与Coxos等多处浪区。',
        '当前地理点落在里贝拉迪利亚斯海滩附近。岩崖、小海湾与沙滩构成的海岸是可以观察的地理背景；保护区范围不等于单个浪峰，也没有提供今天的浪况。',
      ], ['ericeira', 'ribeira'], {facts: [{label: '保护区揭幕', value: 2011, unit: '年'}, {label: '机构介绍的海岸长度', value: '约5', unit: 'km'}]}),
    ],
  },
});

export const PLACE_READING_IDS = Object.freeze(Object.keys(readings));

/** Return immutable sourced chapters, or null. Call only after place discovery;
 * this query does not grant visibility and does not mutate an active journey. */
export function getPlaceReading(placeId) {
  return typeof placeId === 'string' && Object.hasOwn(readings, placeId)
    ? readings[placeId]
    : null;
}
