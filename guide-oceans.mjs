// Each entry describes its named reef, wreck or wave. Broader island and reserve
// records keep their scope in the copy; an observation is never a live sighting.
const node = (label, value, icon) => ({ label, value, icon });
const source = (label, url) => ({ label, url });

export const oceanGuides = {
  'raja-ampat': {
    title: '一座码头，两层世界',
    caption: '码头柱在水下成了礁。沿着同一根柱子，可以从附着的海绵看到外侧游过的鱼群。',
    nodes: [
      node('软珊瑚', '细小的珊瑚虫群落附在码头水下的立柱上。', 'coral'),
      node('海绵', '与软珊瑚一起覆盖桩身，可从轮廓和表面孔隙辨认。', 'sponge'),
      node('鲹鱼群', '活动在码头外的开阔水里，鱼群会移动。', 'fish'),
    ],
    chapters: {
      geography: '阿尔博雷克是四王群岛中的小岛。码头从村边伸向浅礁，竖直的桩提供附着面，横向伸展的礁石之间则留出通道。',
      history: '阿尔博雷克较早以村规参与海洋保护。村民把接待游客与照看近岸礁区放在一起，这个村庄后来成为当地社区旅游的代表。',
      culture: '上岸后可以看到村里女性编的帽子和 noken 网袋。渔船、手艺人和水下观察者共用一座码头，岸上的生活也构成这个潜点的一半。',
    },
    sources: [
      source('印度尼西亚旅游部 · 阿尔博雷克村', 'https://www.indonesia.travel/gb/en/destination/maluku-papua/west-papua/raja-ampat---arborek-tourism-village'),
      source('阿尔博雷克码头生境记录', 'https://indive.io/sites/raja-ampat/arborek-jetty'),
    ],
  },
  maldives: {
    title: '沿着弧形礁顶看鱼群',
    caption: '香蕉礁的东北端散落着巨石，另一侧向外伸出的礁壁遮住光线。亮处和暗处生长着不同形态的珊瑚。',
    nodes: [
      node('桌状珊瑚', '礁顶的珊瑚水平铺展，轮廓像一张张圆桌。', 'tableCoral'),
      node('海扇', '保护地记录了扇形的柳珊瑚，和礁顶的桌状珊瑚很容易区分。', 'fanCoral'),
      node('礁鱼群', '鱼群会沿礁绕行；封面记录了其中一次相遇。', 'fish'),
    ],
    chapters: {
      geography: '香蕉礁位于北马累环礁内。东北端的岩块与主礁分离，西北侧有悬出的棚状礁壁，水流绕过突起处时会形成涡流。',
      history: '当地名称 Gaathu Giri 与英语名 Banana Reef 指向同一处礁。马尔代夫在1995年划定的一批海洋保护地中就包括它。',
      culture: '当地海洋保护名录沿用迪维希语地名；潜水者则常用礁体弯曲的形状来记住它。从两种名字可以对照同一片海在当地地图和潜水人口中怎样被辨认。',
    },
    sources: [
      source('马尔代夫政府 · 香蕉礁保护地', 'https://protectedareas.environment.gov.mv/en/protected-areas/gaathugiri-aiydhashugiri'),
      source('环境管理局 · 历年保护地名录', 'https://www.era.gov.mv/assets/publications/PA%20list%20last%20updated%2010October2024_V4.2.pdf'),
    ],
  },
  dahab: {
    title: '蓝洞里外，两种蓝',
    caption: '洞口贴近岸线。中央是深蓝的水柱，外缘浅浅的礁脊接向一面长着珊瑚的外壁。',
    nodes: [
      node('礁盘洞口', '岸边的珊瑚礁盘有一处近圆形缺口，向下延伸成水柱。', 'rock'),
      node('鞍部浅礁', '洞缘较低的一段连接洞口与外侧海面。', 'rock'),
      node('外壁珊瑚', '当地记录的珊瑚主要在外壁，洞中央与礁缘景象迥异。', 'coral'),
    ],
    chapters: {
      geography: '达哈布位于西奈半岛东岸，面向亚喀巴湾。蓝洞开在岸边礁盘之中；从海面辨认洞口、浅色鞍部和外海，就能看懂深浅颜色的来源。',
      history: '达哈布的阿萨拉湾原有贝都因人聚落。旅游业沿岸发展后，近岸可达的礁壁吸引潜水学校，蓝洞也成为人们认识这段海岸的地标。',
      culture: '当地人的海岸生活延续到今天。达哈布海边的贝都因式坐席和面向海面的咖啡馆，给人一个从岸上观察礁盘的角度。',
    },
    sources: [
      source('Black Rock 当地潜水中心 · 蓝洞与鞍部', 'https://www.blackrockdivecentre.com/site/dahab-sites/'),
      source('Red Sea Marine · 达哈布聚落', 'https://redseamarinesharm.com/diving-in-dahab/'),
      source('PADI · 达哈布海岸见闻', 'https://blog.padi.com/what-its-like-to-dive-in-dahab-and-sharm-el-sheikh-egypt-right-now/'),
    ],
  },
  cozumel: {
    title: '穿过帕兰卡礁的光隙',
    caption: '帕兰卡包含几段相邻的礁体。花园段平台上的鱼会从珊瑚之间穿过，背景在白沙与深蓝之间交替。',
    nodes: [
      node('鹦嘴鱼', '当地在花园段和马蹄礁段都记录到鹦嘴鱼。', 'fish'),
      node('神仙鱼', '侧扁的身形经过礁壁时，轮廓格外明显。', 'fish'),
      node('箭蟹', '花园段的浅平台有箭蟹记录，细长的足比身体更醒目。', 'crab'),
    ],
    chapters: {
      geography: '帕兰卡礁在科苏梅尔岛西南侧。北端的花园段有平台与缓降的礁壁，再往前还有马蹄状礁体和通道，不能用单一断面代表整座礁。',
      history: '岛上保存着玛雅时期的圣赫尔瓦西奥遗址。近代的科苏梅尔礁区被纳入墨西哥国家海洋公园体系，礁群和海岸发展由此有了共同的管理边界。',
      culture: '今天，从圣米格尔海滨出发的潜水船会按不同礁段停靠。当地向导口中的“花园”和“马蹄”是用景物形状区分海底位置的办法。',
    },
    sources: [
      source('科苏梅尔潜水学校 · 各段礁体的记录', 'https://www.cozumeldiveschool.mx/reefs'),
      source('墨西哥保护地委员会 · 科苏梅尔礁区管理方案', 'https://www.conanp.gob.mx/que_hacemos/pdf/programas_manejo/cozumel.pdf'),
      source('墨西哥加勒比海旅游局 · 科苏梅尔岛', 'https://mexicancaribbean.travel/destinations/isla-cozumel'),
    ],
  },
  galapagos: {
    title: '黑色熔岩岸的访客',
    caption: '这些物种记录覆盖费尔南迪纳岛岸。地图用道格拉斯角定位，照片拍于岛的沿岸，具体潜点未确认。',
    nodes: [
      node('海鬣蜥', '海鬣蜥潜入近岸水域，在岩石上取食海藻。', 'iguana'),
      node('加拉帕戈斯企鹅', '岛屿西侧的冷水上涌，为群岛企鹅提供觅食水域。', 'seabird'),
      node('弱翅鸬鹚', '这种失去飞行能力的鸬鹚生活在群岛西部海岸。', 'seabird'),
    ],
    chapters: {
      geography: '拉昆布雷盾状火山占据全岛。熔岩曾一路流进海，岛外冷水受地形阻挡上涌，使贴岸的浅海拥有丰富的食物。',
      history: '1684年，英国航海者考利把它以 Narborough Island 之名记上海图。后来的西班牙语岛名 Fernandina 指向另一段命名历史；航海日志也留下了火山喷发的记录。',
      culture: '岛上没有常住村镇。保护区把到访集中在少数指定地点，观察者从船上或指定岸段辨认动物，岛屿自己的节奏得以延续。',
    },
    sources: [
      source('加拉帕戈斯保护协会 · 费尔南迪纳岛', 'https://www.galapagos.org/about_galapagos/the-islands/fernandina-island/'),
      source('加拉帕戈斯旅游局 · 埃斯皮诺萨角沿岸', 'https://www.visitgalapagos.travel/visitor-sites/punta-espinoza-galapagos-islands.html'),
    ],
  },
  'great-barrier-reef': {
    title: '在弗林礁辨认珊瑚花园',
    caption: '这是凯恩斯外海的一座具体礁体。从开阔的礁丘到成片鹿角珊瑚，同一座礁也有几种不同的景色。',
    nodes: [
      node('鹿角珊瑚', '枝条分叉，弗林礁的“珊瑚花园”有成片记录。', 'coral'),
      node('蠵龟', '当地潜水团队曾在珊瑚花园记录到这种头部宽大的海龟。', 'turtle'),
      node('独立礁丘', '一座座小礁丘从海床上升起，成为辨认观察位置的参照。', 'rock'),
    ],
    chapters: {
      geography: '弗林礁位于大堡礁外礁带。这里包含珊瑚花园和 Gordon’s Mooring 等不同观察区，礁丘、沙地与珊瑚枝丛在很短的距离内交替。',
      history: '大堡礁在1981年被列入世界遗产。管理机构后来为弗林礁单独制定场地计划，记录使用区域以及船只系泊的位置。',
      culture: '大堡礁众多原住民族群以“海洋家园”理解人与海的联系。口述知识与当代海域管理延续这种联系；今天来访弗林礁的船也使用指定系泊点。',
    },
    sources: [
      source('Pro Dive Cairns · 弗林礁观察记录', 'https://www.prodive.com.au/cairns/dive-sites/flynn-reef'),
      source('大堡礁海洋公园管理局 · 弗林礁场地计划', 'https://elibrary.gbrmpa.gov.au/jspui/bitstream/11017/847/3/current-site-plan-flynn-reef-2006.pdf'),
      source('澳大利亚环境部 · 大堡礁遗产', 'https://www.dcceew.gov.au/parks-heritage/heritage/places/national/great-barrier-reef'),
      source('大堡礁管理局 · 原住民与海洋家园', 'https://www.gbrmpa.gov.au/learn/traditional-owners/great-barrier-reef-traditional-owners'),
    ],
  },
  'belize-great-blue-hole': {
    title: '蓝色圆环里藏着陆地的痕迹',
    caption: '从上方先看见浅色的环礁。洞内钟乳石记录着一段比今天海面低得多的时期。',
    nodes: [
      node('加勒比礁鲨', '灯塔礁大蓝洞有这种鲨鱼的观察记录，动物往来没有固定时间。', 'shark'),
      node('环缘珊瑚', '洞口一圈浅色礁缘围住深蓝的水，与外侧泻湖相接。', 'coral'),
      node('洞壁钟乳石', '它们形成于洞穴露出海面、滴水能沉积矿物的时期。', 'rock'),
    ],
    chapters: {
      geography: '大蓝洞位于灯塔礁环礁的浅水泻湖内，直径约300米。海面较低时这里是石灰岩洞穴；海水淹没洞穴后，洞壁保存了钟乳石。',
      history: '探险家雅克·库斯托的考察让这处蓝洞广为人知。后来的航空和卫星影像又提供了一个新视角，让人能从空中分清洞、环礁和泻湖。',
      culture: '蓝洞由自然纪念地管理。当地向导带人从海面认识环礁，鸟瞰和船上观察同样能看清最具辨识度的圆环。',
    },
    sources: [
      source('伯利兹旅游局 · 蓝洞自然纪念地', 'https://www.travelbelize.org/attraction/blue-hole/'),
      source('NASA 地球观测站 · 灯塔礁与大蓝洞', 'https://science.nasa.gov/earth/earth-observatory/lighthouse-reef-and-the-great-blue-hole-147158/'),
    ],
  },
  'palau-blue-corner': {
    title: '礁台伸向大洋的一角',
    caption: '水流沿蓝角的礁壁掠过。看礁台边缘的水体，有机会见到经过的动物；同一次到访也可能只看到空旷的蓝。',
    nodes: [
      node('礁区鲨鱼', '鲨鱼会从迎流的礁角经过，观察记录随水流变化。', 'shark'),
      node('海龟', '当地潜点记录包含偶尔游过礁台的海龟。', 'turtle'),
      node('珊瑚礁台', '相对平坦的台面伸向外海，边缘落入深水。', 'coral'),
    ],
    chapters: {
      geography: '蓝角的水下平台是辨认这个潜点的关键。流过礁壁的水遇到转角，近处的珊瑚与外侧经过的大型动物常出现在不同背景前。',
      history: '附近石灰岩群岛保存有石砌村落、岩画和墓地遗迹，见证数千年间人与礁湖的关系。这些文化遗存属于群岛区域，蓝角自身是一处水下礁角。',
      culture: '帕劳把访客保护承诺和鲨鱼保护纳入海洋旅游。相片中最受注目的大型动物，正是当地希望能长期生活在这片海里的居民。',
    },
    sources: [
      source('PADI · 帕劳蓝角的观察记录', 'https://blog.padi.com/best-dive-sites-palau/'),
      source('UNESCO · 帕劳洛克群岛南部潟湖', 'https://whc.unesco.org/en/list/1386/'),
    ],
  },
  'richelieu-rock': {
    title: '在岩峰上寻找大小两种生命',
    caption: '苏林群岛海域的一处孤立岩礁。近看软珊瑚之间的小动物，抬头则可能遇到巡过礁峰的梭鱼群。',
    nodes: [
      node('虎尾海马', '当地团队在岩礁记录过这种小海马，善于藏身礁体。', 'seahorse'),
      node('梭鱼', '成群时，细长的轮廓从岩峰外侧游过。', 'fish'),
      node('软珊瑚', '密集的软珊瑚给岩面带来颜色，也为细小生物提供掩护。', 'coral'),
    ],
    chapters: {
      geography: '黎塞留岩礁藏在安达曼海水面之下，随潮水变化才露出一小部分。外侧开阔水体环绕礁峰，让微小的附着生物和成群游鱼能在同一潜点被记录。',
      history: '苏林群岛在1981年成为国家公园，黎塞留岩礁纳入这片海域的保护。莫肯人已在群岛海域航行、生活了数百年。',
      culture: '莫肯村落位于苏林群岛，不在这块离岸岩礁上。从岩礁往回看群岛，这一区别让离岸潜点与岛岸社群各自的位置更加清楚。',
    },
    sources: [
      source('Big Blue Khao Lak · 黎塞留岩礁生物记录', 'https://www.bigbluedivingkhaolak.com/dive-site/richelieu-rock/'),
      source('苏林群岛国家公园介绍', 'https://www.thainationalparks.com/mu-ko-surin-national-park'),
      source('UNESCO · 苏林群岛的莫肯社区', 'https://www.vliz.be/imisdocs/publications/270177.pdf'),
    ],
  },
  'nusa-penida-manta-point': {
    title: '礁蝠鲼的清洁站',
    caption: '佩尼达岛南岸的礁体上，有礁蝠鲼造访的清洁站。蝠鲼在这里放慢速度，让小鱼清理体表。',
    nodes: [
      node('礁蝠鲼', '研究者记录到礁蝠鲼在曼塔角聚集，也有个体多次回访。', 'ray'),
      node('清洁鱼', '小鱼在清洁站为蝠鲼清理体表，构成两种动物间的合作。', 'fish'),
      node('清洁站礁体', '这是动物反复利用的一处礁体，蝠鲼可能随时离开。', 'rock'),
    ],
    chapters: {
      geography: '曼塔角位于佩尼达岛南岸，面朝开阔海面。附近的礁体为蝠鲼清洁和社交提供固定参照，记录在此停留的行为有助于认识岛周海域。',
      history: '从20世纪80年代起，海藻种植支持佩尼达周边岛民的生计。旅游业兴起后一部分家庭转业，游客减少时又有人回到海藻田。',
      culture: '岛民看海的方式包括种海藻、驾驶潜水船和观察蝠鲼。邻近蓝梦岛农户照料的浅水海藻田，与南岸蝠鲼使用的清洁站是两类不同的水域。',
    },
    sources: [
      source('IUCN 鲨鳐重要区 · 佩尼达岛研究综述', 'https://sharkrayareas.org/wp-content/uploads/isra-factsheets/09Asia/Nusa-Penida-09Asia.pdf'),
      source('珊瑚三角中心 · 佩尼达海藻养殖', 'https://coraltrianglecenter.org/seaweed-farming-returns-to-nusa-penida-mpa/'),
    ],
  },
  silfra: {
    title: '循着淡水穿过裂隙',
    caption: '锡尔弗拉在冰岛内陆。这里最鲜明的生命颜色来自藻类，湖里的鱼很少深入裂隙。',
    nodes: [
      node('丝状绿藻', '细长的绿色藻丝附在石头上，当地潜水者昵称它们为“巨魔的头发”。', 'algae'),
      node('淡水浅池', '峡谷末段转入较浅的水池，池底能看到成片藻类。', 'freshwater'),
      node('玄武岩裂壁', '岩壁之间流过持续补给的冷泉水，峡谷的轮廓由此格外清楚。', 'rock'),
    ],
    chapters: {
      geography: '朗格冰川的融水经过多孔熔岩层过滤，以清冷泉水补给锡尔弗拉。深裂隙向浅水池过渡，光线与藻类在池底呈现不同颜色。',
      history: '1789年的地震打开了辛格韦德利地区多条裂隙。锡尔弗拉与地下泉水相连，形成今天可从水中观察的岩石剖面。',
      culture: '附近的辛格韦德利也是冰岛早期议会的所在地。自公元930年起，人们在这里露天集会、议法和裁决争议，同一片断裂地貌兼具自然与社会记忆。',
    },
    sources: [
      source('DIVE.IS · 锡尔弗拉水文与藻类', 'https://www.dive.is/dive-sites/silfra'),
      source('UNESCO · 辛格韦德利国家公园', 'https://whc.unesco.org/en/list/1152/'),
    ],
  },
  'ss-yongala': {
    title: '一艘船长成了一片礁',
    caption: '昆士兰近海的船体给海床上的动物添了一座立体栖身地。船旁巡游的鱼与这艘客货轮的历史属于同一幅景象。',
    nodes: [
      node('苏眉鱼', '成年鱼额部隆起、嘴唇较厚，当地有其沿船体活动的记录。', 'fish'),
      node('浪人鲹', '银灰色的大型鲹鱼会成群绕船巡游。', 'fish'),
      node('公牛鲨', '沉船观察名录中有公牛鲨，是否接近随水况变化。', 'shark'),
    ],
    chapters: {
      geography: '勇加拉号沉在澳大利亚昆士兰州鲍灵格林角附近海域。船壳和上层结构在海床上形成硬质表面，邻近水域巡游的鱼也会到这里捕食。',
      history: '1911年，这艘客货轮在气旋中沉没，船上无人生还。一个世纪后，2011年的“雅思”气旋再度改变船体，冲掉了部分附着生物与钢板。',
      culture: '昆士兰博物馆用不同时期的照片讲述船只、乘客和风暴。人们来这里也在探访一处海难遗址；鱼群和锈蚀的船身各承载一段历史。',
    },
    sources: [
      source('昆士兰博物馆 · 两次气旋与勇加拉号', 'https://www.museum.qld.gov.au/learn-and-discover/online-exhibitions/ss-yongala'),
      source('Yongala Dive · 船边物种记录', 'https://www.yongaladive.com.au/marine-life/'),
    ],
  },
  'ss-thistlegorm': {
    title: '货舱里的战时车队',
    caption: '红海这一处沉船留下了卡车和摩托车。舷侧、货舱口和甲板如今也为海洋生物提供了藏身处。',
    nodes: [
      node('蝙蝠鱼', '扁而高的鱼身在船壳边缘尤其容易辨认，潜点有其记录。', 'fish'),
      node('附着珊瑚', '船身暴露在水流中的部分提供了附着表面。', 'coral'),
      node('沉船货舱', '运往埃及的车辆仍留在舱内，是识别这艘船的标志。', 'wreck'),
    ],
    chapters: {
      geography: '船只停留在红海北部的古巴尔海峡一带。水流经过船身，舱口和甲板产生明暗层次，锈蚀钢板与附着生物共同改变轮廓。',
      history: '蒂斯特戈姆号1940年在英国下水。1941年，它在运送军用卡车、摩托车和铁路装备前往埃及的途中遭空袭沉没，货物成了一份战时运输清单。',
      culture: '当地潜水业与水下考古在这里相遇。2017年的考察用摄影测量记录船体，也观察到船只直接系缆对结构的损伤；人们可以对照不同时期的数字记录阅读这艘船。',
    },
    sources: [
      source('蒂斯特戈姆考古项目 · 造船与货物', 'https://thethistlegormproject.com/history/'),
      source('蒂斯特戈姆考古项目 · 沉船保护', 'https://thethistlegormproject.com/conservation/'),
      source('Hurghada Dive · 沉船生态记录', 'https://hurghada-dive.com/dive-sites/ss-thistlegorm'),
    ],
  },
  'gordon-rocks': {
    title: '在火山口外看鲨鱼',
    caption: '海浪冲进露出水面的岩柱之间，水下是火山口的残壁。移动的动物从壁外经过，出现时间随洋流而变。',
    nodes: [
      node('双髻鲨', '锤状头部勾出独特轮廓，当地有成群经过岩壁的记录。', 'shark'),
      node('鹰鳐', '展开的胸鳍像一对翅膀，可在岩礁外侧的深蓝水体活动。', 'ray'),
      node('海龟', '戈登岩礁也记录到海龟，与开阔水域的鲨群有不同的游姿。', 'turtle'),
    ],
    chapters: {
      geography: '戈登岩礁位于圣克鲁斯岛近海，岩柱和水下峭壁勾勒出火山口。洋流穿过岩口，带来礁鱼和远洋动物使用的不同水层。',
      history: '圣克鲁斯是一座火山活动早已停止的岛。长期定居与农业改变了岛陆，阿约拉港逐步成为有人居住的群岛中重要的交通与旅游中心。',
      culture: '从阿约拉港出海，当地船长和潜水向导会按当天洋流选择观察位置。港镇也与国家公园合作处理居民和游客产生的废弃物，岸上生活直接关系到周边海域。',
    },
    sources: [
      source('Galápagos Dive Training · 戈登岩礁', 'https://galapagosdivetraining.com/products/gordon-rocks'),
      source('加拉帕戈斯保护协会 · 圣克鲁斯岛与阿约拉港', 'https://www.galapagos.org/about_galapagos/the-islands/santa-cruz-island/'),
    ],
  },
  'sipadan-barracuda-point': {
    title: '梭鱼群怎样形成一道涡旋',
    caption: '诗巴丹岛的礁壁面向深水。潜点因梭鱼结群而得名，鱼群有时围成一圈，有时已经游向别处。',
    nodes: [
      node('梭鱼群', '大群梭鱼可围成旋转的队列，单条鱼的身体细而长。', 'fish'),
      node('绿海龟', '诗巴丹岛岸是绿海龟繁殖与产卵的水域。', 'turtle'),
      node('玳瑁', '沙巴旅游局也记录到玳瑁在岛周活动，嘴部比绿海龟尖。', 'turtle'),
    ],
    chapters: {
      geography: '诗巴丹是一座从深水中升起的海岛。浅礁离陡降的外壁很近，靠岸与外海两种环境在很短距离内相接。',
      history: '岛上的旅游住宿设施曾迁出，以减轻核心岛屿承受的压力。今天人们通常从周边岛屿或仙本那乘船前来，岛和礁区共同受公园管理。',
      culture: '这片海域既是当地向导工作的地方，也是绿海龟和玳瑁繁殖的家园。潜点名字让人记住梭鱼，而诗巴丹保护工作还要照看到岸上产卵的海龟。',
    },
    sources: [
      source('沙巴旅游局 · 诗巴丹岛、梭鱼与海龟', 'https://sabahtourism.com/destination/sipadan-island/?locale=en'),
      source('沙巴公园管理局 · 诗巴丹岛公园', 'https://www.sabahparks.org.my/sipadan-island-park'),
    ],
  },
  'maaya-thila': {
    title: '没有露出海面的礁丘',
    caption: '从水下看，玛雅提拉像一座四周陡降的小平台。浅顶之外，礁缘凸出的石块形成阴影。',
    nodes: [
      node('灰礁鲨', '马尔代夫保护地名录记录于此的礁鲨之一。', 'shark'),
      node('白鳍礁鲨', '背鳍带浅色尖端，可与灰礁鲨区分。', 'shark'),
      node('石头鱼', '体色与岩石相近，保护区在这个礁点记录过它。', 'fish'),
    ],
    chapters: {
      geography: '玛雅提拉位于北阿里环礁中部。礁顶大致呈方形，约在海面以下7至12米；这个数字描述礁顶的位置。四边分别跌入深水，还有小岩棚和离礁岩块。',
      history: '马尔代夫自1995年起陆续保护重要潜水礁点。玛雅提拉现有明确的保护边界，以独立礁丘为中心，连同周围的水域一起管理。',
      culture: '当地名称中的 thila 用来辨认水下礁丘。对船上的人而言，头顶看似平常的一片海面之下，仍有一个有名字、边界和生物记录的地方。',
    },
    sources: [
      source('马尔代夫政府 · 玛雅提拉保护地', 'https://protectedareas.environment.gov.mv/en/protected-areas/mayaa-thila'),
      source('马尔代夫生物多样性国家报告', 'https://www.cbd.int/doc/world/mv/mv-nr-05-en.pdf'),
    ],
  },
  'sanya-wuzhizhou': {
    title: '海底的珊瑚苗圃',
    caption: '照片展示岛岸。近岸水下的人工礁给珊瑚提供附着面，也给幼鱼留下藏身之处。',
    nodes: [
      node('造礁石珊瑚', '三亚的修复团队在这片海域记录了多种造礁石珊瑚。', 'coral'),
      node('软珊瑚', '本地生态调查也记录到软珊瑚，和形成坚硬骨架的石珊瑚不同。', 'coral'),
      node('海豚', '岛周海域有海豚来访的记录，出现的位置和时间会变。', 'dolphin'),
    ],
    chapters: {
      geography: '蜈支洲岛坐落在三亚海棠湾。岛岸、近岸天然珊瑚礁与投放的人工礁属于不同环境；海底的“船型屋”礁给珊瑚提供生长基，礁间缝隙成为小鱼的栖息地。',
      history: '2010年起，三亚在这片海域持续开展珊瑚修复、人工鱼礁投放与增殖放流。昔日部分受损的礁区成为长期监测的海洋牧场。',
      culture: '现场的珊瑚修复员需要在水下移植珊瑚、清理垃圾并观察新生长。游客也可通过当地公益项目认识珊瑚养护，海岛的故事还有这群照料海底的人。',
    },
    sources: [
      source('三亚旅文局 · 珊瑚修复与物种记录', 'https://lwj.sanya.gov.cn/wljsite/gqdt/202508/077da871eaa14a158744341ab46ba4da.shtml'),
      source('三亚旅游发展局 · 蜈支洲岛', 'https://www.visitsanya.com/zh/destination/%E4%B8%89%E4%BA%9A%E8%9C%88%E6%94%AF%E6%B4%B2%E5%B2%9B%E6%97%85%E6%B8%B8%E5%8C%BA'),
    ],
  },
  'shark-yolanda-reef': {
    title: '礁鞍两端，鱼群与沉船货物',
    caption: '穆罕默德角外海的两座礁体由一道较浅的鞍部相连。先辨认鲨鱼礁的陡壁，再看约兰达礁上散落的货物。',
    nodes: [
      node('梭鱼群', '当地在迎流的礁壁一侧记录到集群的梭鱼。', 'fish'),
      node('苏眉鱼', '大型隆额苏眉鱼会经过礁顶，辨认时可留意头部轮廓。', 'fish'),
      node('海扇', '海扇附在礁坡上，与散落在附近的陶瓷货物形成对照。', 'fanCoral'),
    ],
    chapters: {
      geography: '西奈半岛南端分隔苏伊士湾与亚喀巴湾。鲨鱼礁的礁壁从深水升起，约兰达礁与它相邻，中间的鞍部有别于两侧陡降的外壁。',
      history: '1980年，约兰达号货船在礁上出事。船身后来滑入更深的位置，部分浴缸、洗手盆等货物却停在浅一些的礁坡，成为这个潜点特殊的时间标记。',
      culture: '1983年设立的穆罕默德角国家公园把半岛与周边水域一同保护起来。向导会用两座礁各自的名字区分同一趟观察里的鱼群、珊瑚和沉船遗物。',
    },
    sources: [
      source('Red Sea Atlas · 穆罕默德角双礁', 'https://www.redseaatlas.com/diving/sites/ras-mohamed'),
      source('PADI · 鲨鱼礁与约兰达礁', 'https://www.padi.com/dive-site/egypt/shark-yolanda-reef-ras-mohammed/'),
    ],
  },
  'surf-ericeira': {
    title: '看长浪怎样沿礁展开',
    caption: '站在里贝拉迪利亚斯海滩，留意最先泛白的浪尖，以及白线随后沿礁移动的方向。',
    nodes: [
      node('浅礁平台', '海底礁台使涌浪在接近海岸时逐段破碎。', 'rock'),
      node('右向长浪', '从冲浪者面向岸的视角，浪面向右延伸；西至西北涌浪有利于这种形状。', 'wave'),
      node('海崖视野', '从高处能对照一整条浪线和海湾轮廓。', 'headland'),
    ],
    chapters: {
      geography: '葡萄牙埃里塞拉的保护区沿大西洋岸延伸约5公里。里贝拉迪利亚斯是其中一个浪点，开阔的海湾、礁台与岩岸共同决定浪形。',
      history: '20世纪70年代起，冲浪在埃里塞拉发展起来；里贝拉迪利亚斯后来成为国际赛事场地。2011年，这段海岸获世界冲浪保护区认证。',
      culture: '当地对海洋的认识早于现代冲浪。世代在海上工作的渔民、海滩边的冲浪学校和赛事组织者，如今共享同一段岸线。',
    },
    sources: [
      source('马夫拉市政府 · 里贝拉迪利亚斯具体浪点', 'https://www.cm-mafra.pt/pages/1025?poi_id=170'),
      source('Save The Waves · 埃里塞拉冲浪保护区', 'https://www.savethewaves.org/ericeira/'),
    ],
  },
  'surf-gold-coast': {
    title: '沙子让几个浪点连起来',
    caption: '从斯纳珀岩往彩虹湾看，岩岬的位置相对固定，海里的沙洲却在移动。白浪有时能串起两片海湾。',
    nodes: [
      node('斯纳珀岩岬', '岬角伸入水中，适合从岸上辨认第一道白浪的位置。', 'headland'),
      node('沿岸沙洲', '沿岸输沙和补沙持续塑造海底地形，浪的连接会改变。', 'sand'),
      node('右向浪壁', '条件吻合时，浪面从斯纳珀岩沿彩虹湾、绿山岬方向连续展开。', 'wave'),
    ],
    chapters: {
      geography: '黄金海岸南端一连串岬角和弧形沙湾面向太平洋。沙子沿岸向北移动，改变浅水地形，使相邻的浪段有时连成一体、有时彼此分开。',
      history: '1972年基拉的海岸工程和后来的输沙改变了这条岸线。斯纳珀岩一带连续的浪因而有了“Superbank”的名字，今天的浪形保留着工程与海流的共同痕迹。',
      culture: '当地人会用斯纳珀岩、彩虹湾和基拉来区分同一条岸线上的不同浪。黄金海岸的冲浪团体也参与海岸保护，风浪之外，他们同样关注沙从哪里来、又会往哪里去。',
    },
    sources: [
      source('Save The Waves · 黄金海岸', 'https://www.savethewaves.org/gold-coast/'),
      source('昆士兰州政府 · 特威德河输沙工程', 'https://www.qld.gov.au/environment/coasts-waterways/beach/tweed-river'),
    ],
  },
  'surf-guarda-do-embau': {
    title: '河口为左浪堆出沙洲',
    caption: '瓜尔达的浪与马德雷河相连。先认出河流入海的缺口，再看浪怎样沿着沙洲的一边破碎。',
    nodes: [
      node('马德雷河口', '河流在海滩切出水道，也持续搬运沙粒。', 'freshwater'),
      node('河口沙洲', '沙洲形状随河水和海浪改变，转折处决定浪从哪里翻起。', 'sand'),
      node('左向浪管', '在合适涌浪下，左向浪沿河口延伸，会出现中空的浪管。', 'wave'),
    ],
    chapters: {
      geography: '巴西圣卡塔琳娜州这片海滩紧邻州立公园，河口、沙丘和岩岬挨在一起。降雨、河流带来的泥沙以及大西洋涌浪都会改变破浪的位置。',
      history: '瓜尔达原是世代捕鱼、耕作的小村。20世纪70年代冲浪者来到河口，2019年这里获世界冲浪保护区认证，渔业、冲浪与保护成为当地共同的议题。',
      culture: '当地保留了季节性的鲻鱼捕捞传统。鱼季里，海滩使用会让位给渔业；同一片水面既是浪点，也是渔民赖以生活的海。',
    },
    sources: [source('Save The Waves · 瓜尔达河口、渔村与保护', 'https://www.savethewaves.org/guarda-do-embau/')],
  },
  'surf-huanchaco': {
    title: '芦苇小舟驶过的左浪',
    caption: '码头前的海和小镇共享一段沙底左浪。岸边尖头翘起的芦苇船，说明这里的人很早就学会了与浪相处。',
    nodes: [
      node('沙底岬角', '沙质海底使岸前的涌浪在固定的大方向上逐次破碎。', 'sand'),
      node('左向浪面', '从乘浪者面向岸的视角，浪向左打开。', 'wave'),
      node('湿地芦苇', '沿岸湿地产的 totora 芦苇，是当地制作传统渔船的材料。', 'reed'),
    ],
    chapters: {
      geography: '万查科位于秘鲁北岸，面向太平洋。镇前沙底形成有代表性的左向岬角浪，码头附近就能看清白浪从一点向岸侧依次翻起。',
      history: '西班牙人到来以前，当地渔民已经制作尖头芦苇船，利用波浪返回岸边。2013年获得冲浪保护区认证时，这种延续至今的技艺也是被看重的遗产。',
      culture: '当地称这种船为 caballito de totora，意为“芦苇小马”。保护湿地也就是保护造船的原料；一只岸边的渔船把湿地、渔业和乘浪联系起来。',
    },
    sources: [source('Save The Waves · 万查科与芦苇船传统', 'https://www.savethewaves.org/huanchaco/')],
  },
  'surf-malibu': {
    title: '从河口追一条右浪',
    caption: '马里布溪经潟湖入海，卵石岬角旁伸展着长浪。码头给远处的浪线提供了一个醒目的尺度。',
    nodes: [
      node('河口潟湖', '马里布溪在此汇入太平洋，溪流与海滩的形状有关。', 'freshwater'),
      node('卵石岬角', '海底的卵石与岬角塑造出逐段展开的破浪。', 'rock'),
      node('码头右浪', '受到合适的南向涌浪时，右向浪能沿着几个浪段向码头延伸。', 'wave'),
    ],
    chapters: {
      geography: '冲浪者海滩接着马里布溪口和潟湖。上游带来的水、砂石以及近岸海浪一起塑造卵石岬角，沿岸的不同浪段正是这套地形的表现。',
      history: '20世纪20年代，这里的长右浪已吸引冲浪者。马里布后来成为加州冲浪文化的重要地点，并于2010年获第一处世界冲浪保护区认证。',
      culture: '海滩是本地冲浪社群经常碰面的地方，附近的州立海滩也保留潟湖湿地。从社区的角度看，维护浪点还需要关心流进海中的河水。',
    },
    sources: [
      source('Save The Waves · 马里布', 'https://www.savethewaves.org/malibu/'),
      source('加州州立公园 · 马里布潟湖', 'https://www.parks.ca.gov/?page_id=835'),
    ],
  },
  'surf-noosa': {
    title: '在第一岬角读潮汐',
    caption: '努沙的第一岬角最靠近镇区。和缓的浪可以顺着海湾展开；潮位、外海涌浪一变，同一段也会突然卷起。',
    nodes: [
      node('第一岬角', '镇区旁的岬角是几个连续海湾中容易从岸上辨认的一处。', 'headland'),
      node('岩沙海床', '坚硬岩底与可移动的沙床一起决定白浪经过的路径。', 'sand'),
      node('低潮浪管', '珊瑚海涌浪到来时，低潮浅沙上有机会出现卷浪。', 'wave'),
    ],
    chapters: {
      geography: '努沙沿海由多个岬角、沙湾和开敞海滩组成。第一岬角受不同方向的涌浪和潮位影响；看清它的位置，才能分清海湾内和岬角外的浪。',
      history: '当地冲浪救生组织在20世纪初逐渐成形。到了1928年，一批取得资格的会员能够巡护海滩；后来冲浪俱乐部也开始举办赛事。',
      culture: '这段海岸与 Dalla 和 Kabi Kabi 原住民社群的生活相连，河口、浅海和陆地都曾提供食物。今天岸上巡护海滩的人也延续着当地熟悉海水的传统。',
    },
    sources: [source('Save The Waves · 努沙海岬与海岸社群', 'https://www.savethewaves.org/noosa/')],
  },
  'surf-north-devon': {
    title: '克罗伊德浪峰向两侧打开',
    caption: '海湾沙底会堆出一座座浅滩。涌浪触到浅滩时，常出现一个先立起来、再向两旁打开的浪尖。',
    nodes: [
      node('海湾沙床', '沙床随风浪变化，同一条海滩上的破浪点会移动。', 'sand'),
      node('双向浪峰', 'A形浪尖先在中部破碎，左右两侧各有一段浪面。', 'wave'),
      node('海岸步道', '步道连起北德文的一系列海湾，可从岸上观察不同浪形。', 'headland'),
    ],
    chapters: {
      geography: '克罗伊德是北德文大西洋岸的一座沙湾。较大范围内的河口、沙丘与沙滩维持着沙的循环，直接影响这里有名的双向浪峰。',
      history: '维多利亚时代已有城市访客来到这段海滨。原有的渔业和农业社区后来成了英国冲浪重镇，2023年北德文获世界冲浪保护区认证。',
      culture: '北德文设有英国冲浪博物馆。当地人的兴趣从浪板、赛事延伸到海岸步道和沙丘保护，因为海滩背后的沙源也会影响水中的浪。',
    },
    sources: [source('Save The Waves · 北德文冲浪保护区', 'https://www.savethewaves.org/north-devon/')],
  },
  'surf-playa-hermosa': {
    title: '黑沙滩上的双向浪峰',
    caption: '这是哥斯达黎加加拉维托的埃尔莫萨。破浪直接发生在沙底海滩，较尖的浪峰能向两侧展开。',
    nodes: [
      node('开放沙滩', '太平洋涌浪直接到达海岸，沙洲的位置会变。', 'sand'),
      node('双向浪峰', '浪在中间先立起，两边展开，在合适条件下会卷成浪管。', 'wave'),
      node('海龟沙滩', '周边的蓬塔马拉保护区设有海龟孵化与保护项目。', 'turtle'),
    ],
    chapters: {
      geography: '加拉维托海岸的埃尔莫萨有开敞沙滩、河口与红树林。近岸浪峰随沙床改变，陆侧的沙滩同时属于海龟繁殖环境。',
      history: '20世纪70年代，哥斯达黎加本地冲浪者逐渐认识这段海岸。道路交通的发展让更多人来到这里，2009年举办的国际冲浪赛事把它带进更多人的视野。',
      culture: '这里既有赛事传统，也有海龟孵化与保护项目。同一片沙滩上，白天观察破浪的位置，和夜里保护动物上岸的空间，是当地社区需要一起照看的两件事。',
    },
    sources: [source('Save The Waves · 加拉维托埃尔莫萨海滩', 'https://www.savethewaves.org/playa-hermosa/')],
  },
  'surf-punta-de-lobos': {
    title: '岩岬外的长左浪',
    caption: '在智利皮奇莱穆附近，太平洋涌浪绕过洛沃斯角。几段破浪有时会接成从岬外向岸内伸展的长线。',
    nodes: [
      node('离岸岩柱', '从岬顶向海望，突出的岩体提供不随海浪移动的参照。', 'headland'),
      node('左向岬角浪', '较大的涌浪可能把几段左向浪壁连在一起。', 'wave'),
      node('冷水上涌', '洪堡寒流系统带来的营养物质支持近岸藻类和海洋动物。', 'kelp'),
    ],
    chapters: {
      geography: '洛沃斯角的岩岬伸向太平洋，浪在岬角一侧依次破碎。附近的冷水上涌携带养分，让脚下的海既有长浪也有丰富的海洋生物。',
      history: '2015年，社区与保护团体发起购买岬端观景地的行动。2017年该地完成转移并正式成为冲浪保护区，保护了人们从岸上欣赏浪线的空间。',
      culture: '当地渔民世代采集海带、贝类与鱼。大浪冲浪者 Ramón Navarro 也是渔民之子，他参与维护岬角，关心的不仅是浪，还有后来的人能否继续在这里捕鱼。',
    },
    sources: [source('Save The Waves · 洛沃斯角与当地渔民', 'https://www.savethewaves.org/punta-de-lobos/')],
  },
  'surf-santa-cruz': {
    title: '在灯塔下看斯蒂默巷',
    caption: '斯蒂默巷就在圣克鲁兹的灯塔岬外。从崖顶能俯看冲浪者等待、起乘和沿岩岸滑行的完整过程。',
    nodes: [
      node('灯塔岬', '崖顶是固定观景点，灯塔里的冲浪博物馆正对这片水。', 'headland'),
      node('礁边浪面', '沿礁形成的浪面随太平洋涌浪变化，能从高处看出破浪方向。', 'wave'),
      node('冷水岸带', '这一带属于蒙特雷湾冷水生态系统；近岸有海獭、海狮与海鸟的记录。', 'seal'),
    ],
    chapters: {
      geography: '圣克鲁兹的岩岸朝向蒙特雷湾，斯蒂默巷就在西崖大道旁。站在灯塔岬上能越过崖缘俯看浪点，也能沿岸观察礁区向沙滩的变化。',
      history: '1885年，三位来访的夏威夷王子在圣洛伦索河口用红杉木板乘浪。那处示范地点在本市另一段海岸；今天位于斯蒂默巷旁的博物馆保存着此后一个多世纪的冲浪记忆。',
      culture: '当地冲浪俱乐部在1936年成立。照片、旧浪板和灯塔外正在发生的冲浪，让访问者能把同一种活动在不同时代的样子联系起来。',
    },
    sources: [
      source('圣克鲁兹市 · 灯塔冲浪博物馆', 'https://www.santacruzca.gov/Government/City-Departments/Parks-Recreation/Surfing-Museum'),
      source('Save The Waves · 圣克鲁兹海岸', 'https://www.savethewaves.org/santa-cruz/'),
    ],
  },
};
