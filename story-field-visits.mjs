const bridgeHistory = {
  name: '法国土木工程协会 · 鲁埃勒桥',
  url: 'https://www.afgc.asso.fr/history-heritage/pont-rouelle-a-paris/',
};

export const parisRailStory = {
  id: 'paris-rouelle-train',
  placeId: 'paris',
  placeName: '巴黎天鹅岛 · 鲁埃勒桥',
  category: '城市漫步',
  title: '火车从河上过，你从它脚底下走',
  dek: '在天鹅岛靠河的栏杆边，能把一列过河的火车收进钢拱里。等车尾过去，再到树荫里找找，你自己该穿哪个桥洞？',
  readLabel: '找两个看桥的位置',
  video: './assets/story-issue/paris.mp4',
  videoLabel: '看一列车过河',
  imageCaption: '巴黎天鹅岛。俯瞰时，横切狭长岛身的是鲁埃勒铁路桥。',
  beats: [
    {
      title: '先把河岸当站台',
      text: '留在栏杆内，沿着水面找那道浅绿色的钢拱。车头钻进拱里，车窗从一根根钢梁后掠过。你可以只在这里等一班车，也可以回到身边的林荫道，走到铁轨的正下方。',
      image: './assets/story-issue/paris-rouelle-river.webp',
      imageAlt: '从天鹅岛护栏边看列车沿绿色钢拱横过塞纳河',
      caption: '鲁埃勒桥 · 天鹅岛河边。列车按场景时钟模拟运行。',
      imageCredit: 'MockLife · 可走场景取景',
    },
    {
      title: '让石拱给林荫道装个画框',
      text: '桥横着越过塞纳河，步道却顺着岛身从石拱中穿过去。停在洞口，路尽头的亮处刚好被框住。头顶那段铁路原本是为 1900 年世博会客人铺的，今天的列车仍从桥上过。',
      image: './assets/story-issue/paris-rouelle-portal.webp',
      imageAlt: '天鹅岛林荫道穿过鲁埃勒桥低矮的石拱，小路从拱后延续',
      caption: '同一座桥 · 步道上的视角。',
      imageCredit: 'MockLife · 可走场景取景',
      imageSource: bridgeHistory,
    },
  ],
  source: bridgeHistory,
};

// Offsets use trail-route.mjs routeFrame(rows, stationM, offsetM), in metres.
// Yaw points atan2(east, south), matching the walking lens, in radians.
export const parisFieldVisits = [
  {
    storyId: parisRailStory.id, placeId: 'paris', pointId: 'observe-cygnes-rer-window', routeId: 'cygnes',
    sceneTimeOffsetS: 31, stationM: 486, offsetM: -7.4, yawRad: -1.50, pitchRad: 0.035, zoomM: 0.75,
    actionLabel: '到铁路桥边等车',
  },
  {
    storyId: 'paris-airport-on-paper', routeId: 'cygnes',
    stationM: 17, offsetM: 0, yawRad: 2.39, pitchRad: 0.19, zoomM: 0.7,
    actionLabel: '去桥脚看高架',
  },
];

// The existing permalink and the west-islet background reading survive this edit.
const issue = './assets/story-issue/';
const source = {
  name: '美国国家公园管理局 · 灵感角',
  url: 'https://www.nps.gov/places/000/inspiration-point-3.htm'
};
export const islandFieldEntry = {
  storyId: 'anacapa-frenchys-cove',
  placeId: 'anacapa', pointId: 'trail-end',
  routeId: 'anacapa-crossing',
  stationM: 1564.9, offsetM: 4.1,
  // trail-walk's east/up/south world axes, atan2(delta east, delta south).
  yawRad: -1.35,
  pitchRad: -0.115,
  zoomM: 0.75,
  actionLabel: '走进灵感角'
};

export function fieldVisitAt(placeId, pointId) {
  return [...parisFieldVisits, islandFieldEntry].find(visit => visit.placeId === placeId && visit.pointId === pointId);
}

export const islandStoryEdit = {
  id: islandFieldEntry.storyId,
  placeId: 'anacapa',
  placeName: '阿纳卡帕岛灵感角',
  category: '海岛与水下',
  title: '灵感角，借一下前面那位的机位',
  dek: '步道尽头，一个穿橙外套的人正朝海拍照。站在他身后，镜头里是他的背影。往前走几步，让开他的背包，看看近处的岩脊和对岸之间隔着什么。',
  readLabel: '看两个机位',
  video: issue+'island-strait.mp4',
  videoLabel: '看步道转弯',
  imageCaption: '灵感角的日落实景，摄于东阿纳卡帕岛西端。',
  beats: [
    {
      title: '先把人留在画面里',
      text: '从土路旁望过去，橙衣人背着一个深色背包。金褐色的岩脊从他身旁伸向海面。走近几步，在木边内侧横挪一步，看看背包刚才挡住了什么。',
      image: issue+'island-01-photographer.webp',
      imageAlt: '橙衣游客背对步道站在海边，画面右侧露出一部分对岸海崖',
      caption: '第一个机位 · 灵感角步道。橙衣游客是场景里的虚拟人物。',
      imageCredit: 'MockLife · 东阿纳卡帕步道三维实录'
    },
    {
      title: '把近处的岩脊留在右下角',
      text: '岩脊一让开，中间那道蓝就有了形状。你站在东岛，水道对面已是中岛。站在原地转回去，还能找到刚才那顶帽子。',
      image: issue+'island-02-nearby-strait.webp',
      imageAlt: '近处的金色岩脊伸向画面右侧，对面的岩崖与它之间隔着蓝色水道',
      caption: '第二个机位 · 沿同一条土路走约七米，向西看。',
      imageCredit: 'MockLife · 同一次三维步行',
      imageSource: source
    },
    {
      title: '岛看起来挨得这么近，能走过去吗？',
      text: '灵感角的步道到这儿就要折返。公园把中岛和西岛留给野生动物。西岛有个例外，Frenchys Cove 那片小海滩可以乘船抵达；从那里上岸，也没有步道往岛里走。',
      image: issue+'anacapa-islets.webp',
      imageAlt: '东、中、西阿纳卡帕岛的位置图，分别标出灵感角与 Frenchys Cove',
      caption: '东岛的灵感角与西岛的小海滩在这张俯视图上都能找到。',
      imageCredit: 'USDA NAIP / USGS National Map · MockLife 裁切、标注',
      imageSource: {name:'美国地质调查局 · NAIP 航空影像',url:'https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-national-agriculture-imagery-program-naip'}
    }
  ],
  source
};
