import {editorialPhotoSource} from './destination-discovery.mjs?build=khumbu-field-30';

// WGS84 reference points for the place shown in discovery. Photo and site
// references have different roles. In particular the Fernandina photo has
// no capture coordinates, so its island coastline remains a regional entry.
const divePlaces = {
  'raja-ampat': {
    name: '四王群岛 · 阿尔博雷克码头', shortName: '阿尔博雷克码头',
    lat: -0.5634152, lon: 130.5186131,
    source: 'https://www.openstreetmap.org/node/9865449636',
    context: 'https://indive.io/sites/raja-ampat/arborek-jetty',
    aliases: ['Arborek Jetty', 'Aerborek Jetty', 'Raja Ampat'],
    description: '阿尔博雷克岛的码头旁，浅水珊瑚紧贴水面，能看见礁石之间的缝隙。',
    reference: 'OpenStreetMap contributors 记录的 Aerborek Jetty 潜水点。封面作者描述为阿尔博雷克岛码头水下。'
  },
  maldives: {
    name: '北马累环礁 · 香蕉礁', shortName: '香蕉礁',
    lat: 4.23933, lon: 73.53187,
    source: 'https://files.epa.gov.mv/file/2928',
    context: 'https://protectedareas.environment.gov.mv/en/protected-areas/gaathugiri-aiydhashugiri',
    aliases: ['Banana Reef', 'Gaathu Giri', 'Gaathugiri', 'North Malé Atoll'],
    description: '北马累环礁的香蕉礁弯成一道弧。照片里，成群的黄鱼沿着礁面游过。',
    reference: '马尔代夫环保署保护地名录第 3 项 Banana Reef（Gaathu Giri）的参考点。'
  },
  dahab: {
    name: '达哈布蓝洞', shortName: '达哈布蓝洞',
    lat: 28.57250, lon: 34.53667,
    source: 'https://cdws.travel/divesites/dahab',
    context: 'https://www.padi.com/dive-site/egypt/blue-hole-3/',
    aliases: ['Blue Hole', 'Dahab Blue Hole', '达哈卜蓝洞'],
    description: '红海的深蓝色透过水下拱门，潜水员的身影映在亮处，四周是陡直的礁壁。',
    reference: '埃及潜水与水上运动商会列出的 Blue Hole 坐标，经纬度由度分秒转换；参考点覆盖潜点周边。'
  },
  cozumel: {
    name: '科苏梅尔 · 帕兰卡礁', shortName: '帕兰卡礁',
    lat: 20.32934, lon: -87.02768,
    source: 'https://www.padi.com/dive-site/mexico/palancar-2/',
    aliases: ['Palancar Reef', 'Cozumel', '帕兰卡珊瑚礁'],
    description: '科苏梅尔岛西南的帕兰卡礁由多段珊瑚礁组成。阳光穿过礁壁间的开口，照亮水下通道。',
    reference: '科苏梅尔当地潜店 Scuba Life 在 PADI 提供的帕兰卡礁参考点。照片未细分至某个洞穴。'
  },
  'great-barrier-reef': {
    name: '大堡礁 · 弗林礁', shortName: '弗林礁',
    lat: -16.730021, lon: 146.268045,
    source: editorialPhotoSource('great-barrier-reef'),
    context: 'https://www.padi.com/dive-site/australia/flynn-reef/',
    aliases: ['Flynn Reef', 'Great Barrier Reef'],
    description: '凯恩斯外海的弗林礁上，盘状、枝状与圆丘状的珊瑚层层叠在同一片礁石上。',
    reference: '封面作者 Toby Hudson 标注的弗林礁拍摄坐标，供观察这片礁体。'
  },
  galapagos: {
    name: '费尔南迪纳岛沿岸', shortName: '费尔南迪纳岛沿岸',
    lat: -0.3054, lon: -91.6632, scope: 'coastal-region',
    focusLabel: '道格拉斯角 · 岛屿沿岸参考点',
    source: 'https://faolex.fao.org/docs/pdf/ecu85128.pdf',
    context: 'https://www.galapagos.org/about_galapagos/the-islands/fernandina-island/',
    aliases: ['Fernandina Island', 'Galápagos', 'Cabo Douglas', '道格拉斯角'],
    description: '在加拉帕戈斯的费尔南迪纳岛沿岸，海鬣蜥潜入水下，在铺着海藻的岩石上觅食。',
    reference: '地图用厄瓜多尔公园名录中的道格拉斯角海区中心定位这段岛岸。封面只确认拍于费尔南迪纳岛沿岸，具体拍摄潜点未知。'
  }
};

const courtNames = {
  'positano-il-san-pietro-court': ['波西塔诺圣彼得酒店海崖球场', '波西塔诺海崖球场'],
  'capri-quisisana-court': ['卡普里奎西萨纳酒店网球场', '奎西萨纳网球场'],
  'monte-carlo-country-club': ['蒙特卡洛乡村俱乐部兰尼埃三世球场', '蒙特卡洛中央球场'],
  'indian-wells-stadium-1': ['印第安维尔斯网球花园一号球场', '印第安维尔斯一号球场'],
  'gstaad-open-centre-court': ['格施塔德罗伊·埃默森球场', '格施塔德埃默森球场'],
  'kitzbuhel-open-centre-court': ['基茨比厄尔网球场', '基茨比厄尔网球场'],
  'umag-stadium': ['乌马格戈兰·伊万尼塞维奇球场', '乌马格中央球场'],
  'kuda-huraa-tennis': ['库达呼拉四季度假村网球场', '库达呼拉网球场'],
  'wimbledon-centre-court': ['温布尔登中央球场', '温布尔登中央球场'],
  'rio-jockey-club-centre-court': ['里约公开赛古加·库尔滕中央球场', '里约公开赛中央球场']
};

function aliasesFor(place, extra = []) {
  return [...new Set([...(place.searchAliases || []), place.name, place.shortName, ...extra].filter(Boolean))];
}

export function refineCollectionPlace(place) {
  const site = divePlaces[place.id];
  if (site) {
    const { name, shortName, lat, lon, description } = site;
    const scope = site.scope || 'dive-site';
    const focus = { label: site.focusLabel || shortName, lat, lon, scope, sourceUrl: site.source };
    const sourceUrls = [...new Set([site.source, site.context, editorialPhotoSource(place.id)].filter(Boolean))];
    return {
      ...place, name, shortName, lat, lon, description, teaser: description, subtitle: description,
      challengeTitle: shortName, searchAliases: aliasesFor(place, site.aliases),
      locationScope: scope, coordinateType: site.reference, coordinateStatus: 'source-reference',
      geoSourceUrl: site.source, sourceUrl: site.source, researchSourceUrls: sourceUrls,
      previewProfile: {
        ...place.previewProfile, focus, keyPoints: [{ id: place.id + '-reference', ...focus }],
        coverage: 'geographic-reference', limitations: site.reference, sourceUrls
      }
    };
  }

  const names = courtNames[place.id];
  if (!names) return place;
  const [name, shortName] = names;
  const profile = place.previewProfile;
  return {
    ...place, name, shortName, challengeTitle: shortName, searchAliases: aliasesFor(place),
    previewProfile: {
      ...profile, focus: { ...profile.focus, label: shortName },
      keyPoints: profile.keyPoints.map(point =>
        point.id === place.id + '-reference' ? { ...point, label: shortName } : point
      )
    }
  };
}
