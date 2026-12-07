import {sonevaDiveStory} from './community/soneva-story.mjs';
import {communityFeed} from './community/feed.mjs';
import edition from './field-edition.mjs';
import {interestFor,interestStories,editSequence} from './interest-edition.mjs';
import {inlineCaptions} from './feed-captions.mjs';
import {storyPhotoEdits} from './story-photo-edits.mjs';
import {parisRailStory, parisFieldVisits, islandStoryEdit, islandFieldEntry} from './story-field-visits.mjs';
import cities from './editorial-a.mjs';
import field from './editorial-b.mjs';
import { getDiscoveryCover } from './destination-discovery.mjs';

const issue = './assets/story-issue/';
const photoSource = (name, url) => ({name, url});
const parisHistory = 'https://www.paris.fr/pages/8-anecdotes-etonnantes-sur-les-iles-parisiennes-16403';
const islandWalk = 'https://www.nps.gov/chis/planyourvisit/hiking-anacapa-island.htm';
const islandGeography = 'https://www.nps.gov/places/000/inspiration-point-3.htm';

const features = [
  sonevaDiveStory,
  {
    id: 'paris-inception-bridge', placeId: 'paris', routeId: 'birhakeim', placeName: '巴黎 · 比尔哈凯姆桥',
    category: '城市与建筑', format: '电影圣地巡礼', title: '《盗梦空间》的那面镜子，收工以后还剩什么？',
    dek: '巴黎的镜廊戏在这座桥取景。夜里站到拱门正中，只靠一排柱和地面上的灯光，就能把视线送到很远。',
    coverLabel: '巴黎 · 比尔哈凯姆桥', photoLead: {
      image: './assets/activity-preview/panorama-stills/paris.webp', imageAlt: '夜间从石拱门正中望向发亮的桥廊，湿地上映着灯光',
      caption: '比尔哈凯姆桥的夜景，取自当地实拍全景。', imageCredit: 'Alexandre Duret-Lutz · CC BY-SA 2.0 · 全景取景与转码',
      imageSource: photoSource('夜景全景原作', 'https://commons.wikimedia.org/wiki/File:Pont_de_Bir-Hakeim_December_2006.jpg'),
      imageLicense: photoSource('CC BY-SA 2.0','https://creativecommons.org/licenses/by-sa/2.0/'),
    },
    articleCaptions: ['《盗梦空间》的镜子撤走以后，这条长廊还在。','从河边看，刚才像没有尽头的长廊，其实只有桥这么长。'],
    beats: [
      {title: '站到拱门正中', text: '巴黎旅游局把比尔哈凯姆桥列为《盗梦空间》镜子一幕的取景地。看这张夜景，把视线放到地面的亮线尽头，试着找出最后一根还能分辨的柱子。'},
      {title: '换到河边', text: '从侧面看，柱子一根根分开了，铁桥下面有河，后面有房子。你更想把相机留在哪一侧？',
       image:'./assets/national-trails/covers/birhakeim.webp',frameLabel:'比尔哈凯姆桥 · 从河边回看',
       caption:'从岸边观察上层高架、桥柱和下层桥拱。',imageAlt:'塞纳河上的绿色桥拱与一排铁柱，河对岸是住宅',
       imageCredit:'Jerome Bon · CC BY 2.0 · 裁切与转码',imageSource:photoSource('白天照片原作','https://commons.wikimedia.org/wiki/File:Pont_de_Bir-Hakeim,_Paris_October_19,_2008.jpg'),
       imageLicense:photoSource('CC BY 2.0','https://creativecommons.org/licenses/by/2.0/')},
    ],
    source: photoSource('巴黎旅游局 · 电影在巴黎的取景地','https://parisjetaime.com/article/casting-de-luxe-du-parc-monceau-a-la-tour-eiffel-a478'),
  },
  {
    id: 'paris-airport-on-paper', placeId: 'paris', placeName: '巴黎天鹅岛', category: '建筑人文',
    title: '塞纳河上的机场，只存在于图纸里',
    dek: '1932 年，建筑师安德烈·吕尔萨看中了河中央这条狭长的岛。他打算把跑道架高，把机库藏到下面。',
    readLabel: '翻看机场构想', video: issue + 'paris-airport.mp4', videoLabel: '看机场构想', filmCaptioned: true,
    imageCaption: '从埃菲尔铁塔看天鹅岛。塞纳河在岛的两侧分流，铁路桥横穿这条窄长的陆地。',
    beats: [
      {title: '河中央，为什么正好有一条长岛？', text: '1827 年，巴黎为格勒内勒河港修了一道堤。今天的天鹅岛便由此而来。沿着河水看，两岸房屋铺开的地方，岛上只容得下一条狭长的步道。',
       image: issue + 'paris-overlook.jpg', imageAlt: '从上方看狭长的天鹅岛及跨岛铁桥', caption: '当代天鹅岛 · 游戏三维俯瞰。中段斜跨过岛的是鲁埃勒铁路桥。', imageCredit: 'MockLife · 天鹅岛步道场景取景'},
      {title: '如果把跑道抬高一层', text: '吕尔萨的图纸上，小飞机会沿岛的长轴起降。平台跨过当时的帕西高架桥，还伸出岛岸、探向塞纳河。停放飞机的机库和配套设施都安排在平台下方。这项计划最终留在了图纸上。',
       image: issue + 'paris-airport-section.svg', imageAlt: '上方是跑道，机库藏在平台之下，塞纳河从岛旁流过', caption: '按 1932 年构想绘制的剖面示意。各部分只表示上下关系，未按比例复原。', imageCredit: 'MockLife · 据巴黎市政府引用的馆藏说明绘制', imageSource: photoSource('机场提案说明', parisHistory)},
    ],
    source: photoSource('巴黎市政府 · 天鹅岛的来历与机场方案', parisHistory),
  },
  islandStoryEdit,
  parisRailStory,
  {
    id: 'fuji-goraikokan-supply', placeId: 'fuji', category: '山岳文化',
    title: '以前在富士山等天亮，晚饭吃什么？',
    dek: '吉田登山道上海拔 3,450 米的御来光馆，早年的菜单短得很。一碗米饭，配一点用酱汁慢煮的佃煮。',
    beats: [
      {title: '天亮以前靠一盏灯', text: '1926 年，一位修过峰顶神社的木匠开了这间山屋。客人在山上过夜，屋主得先把水运上来，用炭生火，夜里点电石灯。山屋的回忆里，各种物资数水最难运。'},
      {title: '山屋等来一条车道', text: '约到 1960 年，山顶要建气象观测站，履带车才开出一条运输道。自此物资能从静冈一侧送来。以前那碗朴素的晚饭，要先解决的就是一锅水怎么到山上。'},
    ],
    source: photoSource('富士吉田观光协会 · 御来光馆山屋记录', 'https://fujiyoshida.net/spot/index.php?p=280'),
    visualHint: '照片拍摄富士山山顶火山口。御来光馆在吉田道山腰，水、照明和运输的故事来自山屋记录。',
  },
  {
    id: 'crissy-returning-tide', placeId: 'crissy', category: '步道见闻',
    title: '这片旧机场，等了近百年才等回潮水',
    dek: '旧金山湾的潮水每天来去，克里西海岸的一片低地却曾被填平，改作军用机场。',
    beats: [
      {title: '从贝壳堆到跑道', text: '在这里生活的奥隆人曾季节性地来到河口捕鱼、采贝，留下了成堆的贝壳。后来人们排水、填平沼泽，建起军用机场。公园接手时，海湾仍在眼前，岸上却留下大片废弃的混凝土地面。'},
      {title: '潮水回来那天', text: '修复团队挖走填土、沙和淤泥。1999 年 11 月，海湾潮水重新进入水道，时隔约百年，淡水和海水第一次在这里重新汇合。重建的盐沼与相邻沙丘一起，给岸边的灌木、野花和湿地植物留出了各自的地带。'},
    ],
    source: photoSource('美国国家公园管理局 · 克里西海岸湿地修复', 'https://www.nps.gov/articles/crissy-field-restoration.htm'),
    visualHint: '封面和步行镜头位于海滨西段，东侧湿地的修复经过见公园档案。',
  },
  {
    id: 'riffelsee-two-mountain-outlines', placeId: 'riffelsee', category: '步道见闻',
    title: '拍完马特洪峰的倒影，再走一个湖',
    dek: '里费尔湖里映着马特洪峰的尖角。照片拍完再走一小段，还有一个更小的湖。往里费尔贝格去的人，还能找一座藏在屋顶轮廓里的山。',
    beats: [
      {title: '等水面把山尖接上', text: '从罗滕博登车站朝山下看，湖在铁轨左边。无风的清晨或傍晚，水面能把马特洪峰的尖顶完整地接住。当地铁路推荐的下一处取景地，就是步道旁那座更小的湖。'},
      {title: '屋顶学的是另一座山', text: '去里费尔贝格有几条路。沿西边经加根豪普特的那条，快到终点会遇到克劳斯兄弟礼拜堂。屋顶模仿的是背后的魏斯峰。前一个轮廓等风停就有了，这一个是人特地盖出来的。'},
    ],
    source: photoSource('戈尔内格拉特铁路 · 从罗滕博登到里费尔贝格', 'https://www.gornergrat.ch/en/stories/riffelsee-lake-trail-from-rotenboden-to-riffelberg'),
    visualHint: '封面拍到里费尔湖和马特洪峰。礼拜堂在更远的步道上，第二个湖和魏斯峰的关系见铁路导览。',
  },
];

const categoryByTag = {
  城市漫步: '城市与建筑', 建筑人文: '城市与建筑', 地方史: '城市与建筑',
  特色球场: '特色球场', 海岛度假: '度假旅居', 湖畔度假: '度假旅居',
  登山史: '山岳与步道', 山岳文化: '山岳与步道', 步道见闻: '山岳与步道',
  森林生态: '旷野生态', 沙漠生态: '旷野生态', 沙漠地貌: '旷野生态',
  海岛与水下: '海岛与水下', 水下考古: '海岛与水下', 海洋生态: '海岛与水下',
  岛屿生态: '海岛与水下', 海洋地质: '海岛与水下', 湖泊地貌: '海岛与水下',
};

const fieldVisits = new Map([...parisFieldVisits, islandFieldEntry].map(v => [v.storyId, v]));

// Choose what fulfils the cover's promise. A field anchor or a film illustration
// may accompany an article without becoming the main experience.
const fieldFirst = new Set(['paris-rouelle-train', 'anacapa-frenchys-cove']);
const leadOrder = [
  'paris-rouelle-train', 'anacapa-frenchys-cove', 'fuji-goraikokan-supply', 'wimbledon-soil-bounce',
  'highline-biscuit-freight', 'muirwoods-salmon-logs', 'rusall-rogaro-village', 'everest-news-runners',
  'sydney-one-sphere', 'yongala-safe-number', 'monte-carlo-terraces', 'dune45-sea-to-sand',
  'kyoto-stage-facing', 'riffelsee-two-mountain-outlines', 'kuda-huraa-dhoni', 'galapagos-iguana-salt',
  'paris-airport-on-paper', 'beijing-prayer-axis', 'crissy-returning-tide', 'positano-court-by-the-cliff', 'hoian-timber-repair',
  'whitesands-plant-pedestal', 'capri-quisisana-clinic', 'milford-tea-water', 'barcelona-gatehouses',
  'fuji-crater-pilgrimage', 'constitution-signers-handwriting', 'belize-storm-core', 'shanghai-eight-petals',
  'saolourenco-snail-cliffs', 'rainier-lookout-roof', 'rio-tiles-between-neighbourhoods', 'thingvellir-spoken-laws',
  'yosemite-waterfall-frazil', 'silfra-drowned-meadow', 'slufter-open-dike',
];
// The first two locations retain their field entry. Alternate new voices with the original issue.
const baseOrder=leadOrder.filter(id=>id!=='crissy-returning-tide');
const mixedIssue = baseOrder.slice(0,2);
for(let i=0; i<Math.max(baseOrder.length-2, Math.ceil(edition.length/2)); i++) {
  mixedIssue.push(...edition.slice(2*i, 2*i+2).map(work => work.id));
  if (baseOrder[i+2]) mixedIssue.push(baseOrder[i+2]);
}
// Mix reasons for visiting in the opening sequence. Keep the remaining edition in its edited order.
const openingWorks = [
  sonevaDiveStory.id,
  'paris-rouelle-train', 'anacapa-frenchys-cove', 'a-peak-lookout', 'sydney-one-sphere',
  'paris-inception-bridge', 'c-spring-moon', 'pick-red-clay', 'kyoto-stage-facing', 'b-lofoten-stockfish',
];
const issueOrder = [...new Set([...openingWorks, ...mixedIssue])];
const storyById = new Map([...features, ...cities, ...field, ...edition].map(story => [story.id, story]));
const additions=interestStories();

// These legacy discovery covers keep the photograph's rights in a companion
// manifest. Their public route source is a different document.
const coverCredits = {
  highline: ['Daniel Prostak (Crocodiletiger~commonswiki)', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:New_York%27s_High_Line_in_March_2025_18_stairs_overlooking_the_intersection.jpg'],
  rainier: ['brewbooks', 'CC BY-SA 2.0', 'https://commons.wikimedia.org/wiki/File:Leaving_Fremont_Lookout_-_Flickr_-_brewbooks.jpg'],
  anacapa: ['Elena Ruggeri / NPGallery', '公有领域', 'https://www.nps.gov/npgallery/AssetDetail/6936e185-c6d9-49d8-9ba5-3a39cffed946'],
  'constitution-gardens': ['Victoria Stauffenberg / National Park Service', '公有领域', 'https://npgallery.nps.gov/AssetDetail/673ac0ac-cb92-4585-a0b7-d71e1d3cbdec'],
  everest: ['Uwe Gille', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Everest-fromKalarPatar.jpg'],
};

const walks = {
  highline: ['highline', '沿高架步道看街区与楼层的高度。这是第十大道观景台附近，饼干厂在沿线另一处。'],
  'constitution-gardens': ['constitution-gardens', '沿花园湖北岸看水面与草坡。岛上的签名石位于这段步行镜头之外。'],
  muirwoods: ['muirwoods', '红杉溪沿岸的步行镜头。近处的溪床交代了幼鲑栖身的环境。'],
  whitesands: ['whitesands', '木栈道伸入白色石膏沙丘。人物给出了沙地与栈道的尺度。'],
  dune45: ['dune45', '从沙脊上回看两侧坡面的光影，沙纹沿一侧斜坡展开。'],
  'milford-sound': ['milford', '从步道透过树木看向峡湾水面，淡水和咸水的分层发生在水下。'],
  yosemite: ['lowerfalls', '在通往下瀑布的林径上看溪谷。这段游戏画面没有还原流冰发生的那一天。'],
  saolourenco: ['saolourenco', '人物沿海岬的裸岩路径往前走。石缝中蜗牛的分布取自调查记录。'],
  thingvellir: ['thingvellir', '步道与开阔熔岩地一起入镜。早期宣读法律的确切位置仍有争议。'],
  rainier: ['rainier', '沿裸露山脊走近高处能望向四周的地势。风暴损坏屋顶一事见公园档案。'],
  crissy: ['crissy', '从西段海滨步道望向金门大桥，盐沼修复区在海滨东侧。'],
  riffelsee: ['riffelsee', '沿湖区山径走向开阔的高山地带。更远处的礼拜堂在这段游戏步道之外。'],
};

// North-up Sentinel mosaics are registered to the existing place references.
// The ring on each crop marks the catalogue reference at its original pixel.
const atlasNotes = {
  sydney: '环内是悉尼歌剧院所在的岬角，港湾从两侧包住这一小片陆地。',
  barcelona: '古埃尔公园位于山坡与城区的交界，市区从这里向东南方的海岸铺开。',
  kyoto: '清水寺在京都东侧的山坡，山林和密集街区在这里相遇。',
  beijing: '从高处看天坛所在的绿地与周围街廓。圆圈标出祈年殿一带。',
  'citywalk-hoian-old-town': '来远桥位于会安沿河的古城街区，海岸在城镇东北面。',
  rio: '阶梯连接拉帕与山坡上的圣特雷莎。圆圈标出两片街区的交界一带。',
  'wimbledon-centre-court': '圆圈标出伦敦西南部的温布尔登球场，周围是街区与成片绿地。',
  'shanghai-qizhong-court': '圆圈标出上海闵行的旗忠网球中心。画面覆盖体育场周边街区。',
  'positano-il-san-pietro-court': '球场就在山坡与海面的交界处，陆地从这里往北迅速铺开。',
  'kuda-huraa-tennis': '度假区分布在北马累环礁中的小岛上。圆圈标出球场所在一带，浅色是岛缘的浅水区。',
  'capri-quisisana-court': '这座酒店位于卡普里岛上的城区。圆圈标出酒店一带，蓝色海面围着整个岛。',
  'ss-yongala': '勇加拉号沉船的参考位置在昆士兰近海，离开海岸已有一段距离。',
  galapagos: '费尔南迪纳岛沿岸参考位置在道格拉斯角一带。海鬣蜥封面的具体拍摄点没有登记。',
  'belize-great-blue-hole': '大蓝洞位于灯塔礁内，圆圈标出海面开口一带。岩穴与取芯点位于水下。',
};
const atlasSource = photoSource('EOX Sentinel-2 无云影像', 'https://cloudless.eox.at/documentation/faq');
const gsiSource = photoSource('日本国土地理院 · 航空写真', 'https://maps.gsi.go.jp/development/ichiran.html#seamlessphoto');
const ortho = './assets/activity-preview/ortho/';
const worldImages = './assets/world/places/';
const otherFigures = {
  'monte-carlo-country-club': {
    image: ortho + 'monte-carlo-country-club.webp', caption: '法国 IGN 正射影像。球场嵌在道路与地中海之间，可对照台地和红土场的排列。',
    imageCredit: 'IGN · BD ORTHO · Licence Ouverte · 拼接、转码',
    imageSource: photoSource('法国国家地理及森林信息研究所', 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-ORTHO'),
  },
  fuji: {
    image: ortho + 'fuji.webp', caption: '日本国土地理院正射影像。俯看火山口，可辨出一圈坑缘及向外下降的岩坡。',
    imageCredit: '日本国土地理院 · 地理院タイル · 拼接、转码', imageSource: gsiSource,
  },
  'rusall-terrace': {
    image: worldImages + 'rusall-terrace-detail.webp', caption: '科莫湖西岸的周边地形。鲁萨尔酒店位于湖畔山坡的罗加罗村一带。',
    imageCredit: 'EOX IT Services GmbH · Copernicus Sentinel 2016 · CC BY 4.0', imageSource: atlasSource,
  },
  'slufter-dunes': {
    image: worldImages + 'slufter-dunes-detail.webp', caption: '特塞尔岛的西岸。向海的一侧可以对照开阔沙地与内侧的低地。',
    imageCredit: 'EOX IT Services GmbH · Copernicus Sentinel 2016 · CC BY 4.0', imageSource: atlasSource,
  },
  silfra: {
    image: worldImages + 'silfra-detail.webp', caption: '裂隙位于辛格瓦德拉湖的北岸，水下潜点与较开阔的湖面在这里相接。',
    imageCredit: 'EOX IT Services GmbH · Copernicus Sentinel 2016 · CC BY 4.0', imageSource: atlasSource,
  },
  everest: {
    image: issue + 'camp.jpg', caption: '珠峰大本营的游戏画面。帐篷立在冰碛碎石上，这是当代营地场景，1953 年的采访见随队记者手记。',
    imageCredit: 'MockLife · 珠峰大本营场景实录',
  },
};

function secondaryFigure(story) {
  const id = story.placeId;
  if (walks[id]) {
    const [walk, caption] = walks[id];
    return {image: issue + 'walk-' + walk + '.webp', caption, imageCredit: 'MockLife · 当代三维步道实录'};
  }
  if (atlasNotes[id]) {
    return {
      image: issue + 'map-' + id + '.webp', caption: atlasNotes[id],
      imageCredit: 'EOX IT Services GmbH · Copernicus Sentinel 2016 · CC BY 4.0 · 裁切、定位标注',
      imageSource: atlasSource,
    };
  }
  if (story.id === 'fuji-goraikokan-supply') {
    return {...otherFigures.fuji, caption: '正射影像中的圆形凹地是富士山顶火山口。御来光馆在东北侧的吉田道山腰，这张峰顶图只用于辨认山形。'};
  }
  return otherFigures[id];
}

// The same photograph can be the cover and a chapter's opener. Pair each
// distinct picture once with the caption written for that picture.
function inlineFrames(item, visible) {
  const pictures = new Map([[item.image, {
    image: item.image, imageAlt: item.imageAlt, position: item.imagePosition, frameLabel: item.coverLabel
  }]]);
  for (const beat of item.beats) {
    if (beat.image && !pictures.has(beat.image)) {
      pictures.set(beat.image, {image: beat.image, imageAlt: beat.imageAlt || beat.caption, frameLabel: beat.frameLabel, placeId: beat.framePlaceId});
    }
  }
  const distinct=[...pictures.values()];
  return (item.articleCaptions || inlineCaptions[item.id]).map((text, i) => {
    const photo = distinct[i];
    const destination = visible.get(photo.placeId) || visible.get(item.placeId);
    return {...photo, text, placeId: destination.id, destinationName: destination.shortName || destination.name};
  });
}

export function getStoryFeed(places = []) {
  const visible = new Map(places.filter(p => p && p.visible !== false).map(p => [p.id, p]));
  const feed = [];
  for (const id of issueOrder) {
    const story = storyById.get(id);
    if (!story) continue;
    const place = visible.get(story.placeId);
    if (!place) continue;
    // A sport qualification can lock the activity while the place remains visible.
    const cover = getDiscoveryCover(place.state === 'locked' ? {...place, state: 'preview'} : place);
    if (!cover) continue;
    const name = story.placeName || place.shortName || place.name;
    const [author, license, url] = coverCredits[place.id] || [cover.author, cover.license, cover.sourceUrl];
    const cc = /^CC (BY(?:-SA)?) ([0-9.]+)$/.exec(license || '');
    const licenseUrl = cover.licenseUrl || (cc && 'https://creativecommons.org/licenses/' + cc[1].toLowerCase() + '/' + cc[2] + '/');
    const figure = story.articleCaptions ? null : secondaryFigure(story);
    const fieldVisit = fieldVisits.get(story.id);
    const canWalk = place.capability === 'field-walk' || place.playable;
    const item = {
      ...story,
      originalCategory: categoryByTag[story.category] || story.category,
      category: interestFor(story.id, categoryByTag[story.category] || story.category),creator:'desk',
      placeName: name,
      image: cover.largePath || cover.path, thumbnail: cover.path,
      imageKind: cover.kind === 'scan-render' ? '实景扫描封面' : '地点实景照片',
      imageAlt: cover.subject || name, imagePosition: cover.position || '50% 50%',
      imageCredit: [author, license, '取景、缩放及 WebP 转码'].filter(Boolean).join(' · '),
      imageLicense: licenseUrl ? photoSource(license, licenseUrl) : undefined,
      imageSource: photoSource('封面原作', url),
      imageCaption: story.imageCaption || story.visualHint,
      ...storyPhotoEdits[story.id],
      readLabel: story.readLabel || '读这篇', videoLabel: story.videoLabel || '看片段',
      primaryFormat: fieldVisit && fieldFirst.has(story.id) ? 'field' : 'reader',
      fieldVisit, exploreLabel: fieldVisit?.actionLabel || (canWalk ? '探索' : '查看') + name,
      ...(place.id === 'everest' && !story.articleCaptions ? {video: issue + 'camp.mp4', videoLabel: '看大本营'} : {}),
      beats: story.beats.map((beat, i) => i === 1 && figure && !beat.image
        ? {...beat, ...figure, imageAlt: figure.caption} : {...beat}),
    };
    if (story.photoLead) {
      const shot = story.photoLead;
      Object.assign(item, {image:shot.image, thumbnail:shot.image, imageAlt:shot.imageAlt, imageCaption:shot.caption,
        imageCredit:shot.imageCredit, imageSource:shot.imageSource, imageLicense:shot.imageLicense, imageKind:'配图', imagePosition:'50% 50%'});
    }
    item.feedFrames=inlineFrames(item, visible);
    // The modern railway film shows this subject in motion. Other clips
    // remain illustrations in the article unless they show its actual subject.
    item.feedFilm=story.inlineFilm || ['paris-rouelle-train','paris-airport-on-paper'].includes(item.id);
    feed.push(item);
  }
  for (const story of additions) {
    if (!visible.has(story.placeId)) continue;
    const photo = story.photoLead;
    feed.push({...story,image:photo.image,imageCredit:photo.imageCredit,imageSource:photo.imageSource,
      imageLicense:photo.imageLicense,imagePosition:photo.position,imageCaption:photo.caption,imageAlt:photo.imageAlt,
      primaryFormat:'reader',readLabel:'看手记',exploreLabel:story.placeName,
      feedFrames:story.pictureFrames.map((f,i)=>({...f,text:story.articleCaptions[i],placeId:story.placeId,destinationName:story.placeName,frameLabel:story.placeName}))});
  }
  for (const story of feed) {
    story.coverPlace = visible.get(story.placeId);
    for (const frame of story.feedFrames || []) frame.coverPlace = visible.get(frame.placeId || story.placeId);
  }
  return communityFeed(editSequence(feed,issueHighlights));
}

const issueHighlights = ['seattle-ti6-comeback','hida-tracks-through-the-lens','chengdu-bamboo-chair',
  'montreux-smoke-on-the-water','boston-fenway-ladder','kuda-postcard','westlake-white-snake',
  'paris-rouelle-train','osaka-ebisu-running-sign','new-york-william-waterlilies','ur-five-flower-spaces',
  'everest-news-runners','marrakesh-storyteller-circle','rocky-follow-the-camera','buenos-aires-bookstore-stage',
  'bangkok-skybar-colours','anacapa-frenchys-cove','tokyo-kappabashi-ice','pick-red-clay','abbey-six-exposures'];
