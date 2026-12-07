import {uplandMapLines} from './assets/destination-guides/upland-map-lines.mjs?build=v21.2-20261105-route-stories';

// Elevation is a published absolute height in metres. Missing figures remain unknown.
// Route geometry follows [latitude, longitude]. The order of unlocated stops conveys
// narrative sequence only; an observation group does not imply a connected walking path.
const source = (label, url) => ({label, url});
const stop = (label, elevation, value, lat, lon) => ({label, elevation, value, lat, lon});
const places = {};
function guide(id, name, caption, nodes, geography, history, culture, sources, kind = 'sequence') {
  const map = uplandMapLines[id];
  const route = {name, kind: map ? 'track' : kind, source: sources[0].url};
  if (kind === 'waypoints') route.points = nodes.filter(n => Number.isFinite(n.lat) && Number.isFinite(n.lon)).map(n => [n.lat, n.lon]);
  if (map) {
    if (map.segments.length === 1) route.points = map.segments[0];
    else route.segments = map.segments;
    route.attribution = '© OpenStreetMap contributors · ODbL';
    sources = [...sources,
      source('地图线 · © OpenStreetMap contributors', 'https://www.openstreetmap.org/relation/' + map.osmId),
      source('地图线许可 · ODbL', 'https://www.openstreetmap.org/copyright')];
  }
  places[id] = {title: name, caption, route, nodes, chapters: {geography, history, culture}, sources};
}
guide('everest','珠峰南坡 · 南坳线','沿历史地图线从昆布冰川到南坳，到第四营后转向东南山脊。营地高度采用原档标记。',
  [stop('大本营',5256,'昆布冰川',27.9996646,86.8487946),stop('第一营地',6060,'越过冰瀑',27.9864173,86.8765224),stop('第二营地',6400,'西冰斗',27.9815643,86.8991408),stop('第三营地',7100,'洛子壁',27.9688883,86.9178104),stop('南坳营地',7920,'第四营地',27.9733654,86.9302508),stop('珠峰峰顶',8848.86,'中国与尼泊尔边界',27.9880614,86.92521)],
  '昆布冰川翻过陡坎时碎裂成冰塔和裂隙。更高处的西冰斗反而宽而平缓，直到洛子壁才重新抬升。地图上的营地对应这几次地形转换。',
  '1953年，丹增·诺尔盖和埃德蒙·希拉里经南坳登顶。这条历史线路的冰瀑段每季都要重新勘选，冰体移动也会改变梯桥的位置。',
  '昆布是夏尔巴社区生活的山谷。村落、寺院和高山牧场先于现代远征存在。当地的冰瀑修路队搭梯、架绳、巡查，沿线的营地由这些持续的劳动维系。',
  [source('萨加玛塔国家公园 · UNESCO','https://whc.unesco.org/en/list/120/'),source('昆布冰瀑修路队 · SPCC','https://www.spcc.org.np/index.php/our-engagement/khumbu-icefall-route-construction'),source('1953年首登 · IUCN 档案','https://whc.unesco.org/archive/advisory_body_evaluation/120.pdf')]);
guide('fuji','吉田口 · 北麓上行','追随旧登拜道，从北麓神社经马返、六合目（2,390米）登上火口北缘（3,710米）。最高点剑峰在火口另一侧。',
  [stop('北口本宫浅间神社',undefined,'旧登拜道起点'),stop('马返',undefined,'林中旧道'),stop('六合目',2390,'与现代上山线路相接'),stop('本八合目',3370,'山屋带'),stop('吉田口顶上',3710,'火口北缘')],
  '这座层状火山的坡面从森林逐步变成黑红色火山砾。吉田上行线抵达北侧火口边缘，富士山最高点剑峰（3,776米）位于火口西南侧，两处有一段环火口路相隔。',
  '吉田口长期服务于从北麓徒步登拜的人。过去信众从神社出发，一路经过各合目；今天从富士斯巴鲁线五合目（2,305米）起步的人，在山上与古道会合。',
  '富士讲的成员结伴登拜，御师在山脚接待信众。山屋、鸟居和浅间神社把上山途中原本只是高度变化的节点，变成有名称和仪式意义的停留处。',
  [source('北麓神社与吉田口古道 · 富士山地区指南','https://www.mt-fuji.gr.jp/cms_mt-fuji/pdf/area-guide-2015_english.pdf'),source('富士登山官网 · 吉田路线图与各站高度','https://www.fujisan-climb.jp/wp-content/themes/mtfuji-climbing-official-web/assets/pdf/yoshida_routes_pdf_ver0321.pdf'),source('富士登山官网 · 四条路线','https://www.fujisan-climb.jp/en/comparison-of-routes/'),source('富士山文化遗产 · UNESCO','https://whc.unesco.org/en/list/1418/')]);
guide('huangshan','云谷上山 · 始信峰','从后山的白鹅岭向始信峰走，花岗岩峰体之间以石阶相连。',
  [stop('云谷寺',undefined,'后山入口'),stop('白鹅岭',undefined,'索道上站片区'),stop('始信峰',1668,'山峰标高依所引文献')],
  '黄山花岗岩沿裂隙风化成细长石峰。冷暖空气交会时，云层会铺在山腰，峰尖像岛一样浮出。',
  '明清以来，画家和文人沿山径寻找构图。山水画里的孤峰、古松与大片留白，在山上常常是同一个视野里的实景。',
  '迎客松、始信峰等名字引导人以不同角度看岩石和树。石阶让人能在两块相邻巨岩间穿行，也把脚下的落差保留在视线中。',
  [source('云谷景区 · 黄山市政府','https://www.huangshan.gov.cn/English/Huangshanscenicplaces/SightsIntroduction/8326334.html'),source('始信峰高度 ·《东岳论丛》','https://dylc.cbpt.cnki.net/portal/journal/portal/client/paper/1156c51192bdf81d9c7e83b55d03e03e'),source('黄山 · UNESCO','https://whc.unesco.org/en/list/547/')]);
guide('siguniang','长坪沟 · 谷底步道','从寺院沿谷底依次看见枯树滩与木骡子。沿途仰望四姑娘山，不涉及攀上四座主峰。',
  [stop('喇嘛寺'),stop('枯树滩',3470),stop('木骡子',3760)],
  '长坪沟位于四姑娘山西侧，河谷两旁生长着针叶林。开阔滩地之间夹着密林，走到木骡子，雪峰从林冠上方升起。',
  '景区资料记载谷地曾是战场。今天沿谷而行的寺址、旧道与季节牧场，留下了与山口往来相关的另一层痕迹。',
  '嘉绒藏族的山峰传说和寺院传统，为四座相邻山峰赋予了鲜明的地方身份。沟中不少地名沿用当地叫法。',
  [source('长坪沟 · 四姑娘山管理局','https://www.sgns.cn/understand/cpg'),source('谷地步道 · 四姑娘山管理局','https://www.sgns.cn/info/weichat/6488-2026-04-20-02-45-46')]);
guide('haba','哈巴雪山 · 传统北线','从村口到大本营，再经大石板上雪坡。峰顶比村口高出约2,700米。',
  [stop('哈巴村清真寺桥',2700,'约'),stop('大草坪'),stop('大本营'),stop('大石板',4700,'报道标高'),stop('哈巴峰顶',5396)],
  '虎跳峡附近的河谷很深，哈巴村到峰顶在同一座山上跨过林地、裸岩和积雪。大本营以上的大石板是登顶线一个容易认出的转折。',
  '中国国家体育总局记录了2019年申加升从村口沿传统北线到峰顶再原路下山的过程。这段记录也留下了山路各节点的先后顺序。',
  '北线的起点以村里的桥命名。哈巴村向导和马队承担进山的向导、驮运和营地服务，山脚的生活与登山线路紧密相连。',
  [source('传统北线与海拔 · 国家体育总局','https://www.sport.gov.cn/n20001280/n20745751/n20767274/c21826309/content.html'),source('哈巴雪山登山线 · 云南省体育局','https://tyj.yn.gov.cn/tyzx/tycy/202310/t20231025_3417341.html')]);
guide('annapurna','安纳普尔纳保护区 · 南侧大本营','沿莫迪河谷深入群峰围成的冰川盆地，终点是安纳普尔纳大本营。',
  [stop('德乌拉利',3230),stop('鱼尾峰大本营'),stop('安纳普尔纳大本营',4130)],
  '莫迪河把群峰中的冰川盆地与南麓山村连起来。走到大本营时，鱼尾峰和安纳普尔纳山群从谷底的两侧变成环绕四周的山壁。',
  '1986年启动的安纳普尔纳保护计划，把村落生活、森林和旅游管理纳入同一片保护区。南侧大本营徒步与穿越山群北侧的环线有不同的起终点。',
  '从古隆人聚落到山中茶屋，食宿与背运由沿途社区维系。当地人对群峰的敬意，也解释了为何山谷会被称为 Sanctuary。',
  [source('安纳普尔纳地区 · 尼泊尔旅游局','https://trade.ntb.gov.np/tourist-destination/annapurna-region/'),source('大本营分段高度 · 尼泊尔旅游部门','https://tourismnpl.gov.np/PlanTripItinerary'),source('保护区计划 · 尼泊尔自然保护信托','https://ntnc.org.np/project/annapurna-conservation-area-project-acap'),source('大本营路线与标高 · 当地路线运营方','https://www.ambitionhimalaya.com/wp-content/uploads/2025/03/Annapurna-Sanctuary-Trek-12-Days-Map.pdf')]);
guide('chamonix','霞慕尼 · 蒙坦韦尔冰川眺望','从霞慕尼乘齿轨铁路抬升到蒙坦韦尔，在观景台沿冰海冰川的流向看山。',
  [stop('霞慕尼车站'),stop('蒙坦韦尔',1913,'齿轨车站'),stop('冰海观景台')],
  '冰海冰川沿深谷向霞慕尼方向流动。观景台高于冰面，能从侧面比较裸露谷壁和冰舌的位置。',
  '通往蒙坦韦尔的齿轨列车于1908年开通，让冰川景观进入普通旅行者的视野。随着冰舌后退，今天在高处看见的是更长的一段裸岩。',
  '霞慕尼早期的高山向导把冰川观察与攀登经验传给访客。车站、冰川展馆和沿途记录把同一片冰在不同时代的样子并置起来。',
  [source('蒙坦韦尔与冰海冰川 · 霞慕尼旅游局','https://www.chamonix.com/sites/default/files/media/brochures/WINTER_PRESSFILE_24-25_GB.pdf')]);
guide('zermatt','采尔马特 · 五湖道','从布劳赫德出发，经过湖群抵达苏内加。部分湖面正好映出马特洪峰。',
  [stop('布劳赫德'),stop('施特利湖',2537),stop('格林德吉湖',2334),stop('格林湖',2316),stop('莫斯耶湖',2140),stop('莱湖',2232),stop('苏内加')],
  '五湖分布于不同高度。近冰川的湖受细岩粉影响，颜色偏乳白或青绿；澄清的湖面在无风时才容易看见马特洪峰倒影。',
  '冰川退缩和沉积塑造了这片高山湖区。步行道把早已分散在牧场和冰川地形中的几片湖串在一起，让人能在一次横越中比较差异。',
  '地名里反复出现的 See 在德语里是湖。这条山径也属于当地人的高山休闲景观，沿途有人看倒影、休息或寻找牧场植物。',
  [source('五湖步道官方路线图与高度范围 · 采尔马特', 'https://zermatt.swiss/en/p/5-lake-route-no-11-01tVj000005Ett8IAC'),source('五座湖的标高 · 采尔马特市镇','https://gemeinde.zermatt.ch/unser-dorf')]);
guide('dolomites','三尖峰 · 环山步道','从奥龙佐山屋经拉瓦雷多山口绕行，在山口另一侧看三座岩塔的北壁。',
  [stop('奥龙佐山屋'),stop('拉瓦雷多山屋',2344),stop('拉瓦雷多山口',2454),stop('三尖峰山屋',2405),stop('奥龙佐山屋',undefined,'环线返回')],
  '三尖峰的岩石记录了远古海洋沉积。风化使山体留下三根独立的岩塔，环线从南面山屋绕过山口，才显出北壁大段垂直的落差。',
  '这些山岭在第一次世界大战期间形成前线。曾经的军用道路和山间通道，如今部分接入徒步网络。',
  'Tre Cime di Lavaredo 和 Drei Zinnen 指同一组山峰。双语地名和沿路的山屋，记录着意大利语、德语等多种山地生活传统。',
  [source('三尖峰环线 · 当地旅游区','https://www.dreizinnen.com/en/activity/summer-walk-around-the-drei-zinnen-tre-cime-three-peaks-_569'),source('多洛米蒂 · UNESCO','https://whc.unesco.org/en/list/1237/')]);
guide('kilimanjaro','马兰古线 · 穿过四季山带','顺东南坡穿过山屋带，再上基博火口缘。本图收录至火口一侧，乌胡鲁峰为其后的最高点。',
  [stop('马兰古入口',1843),stop('曼达拉山屋',2743),stop('霍龙博山屋',3720),stop('基博山屋',4720),stop('吉尔曼点',undefined,'火口缘'),stop('乌胡鲁峰',5895,'峰顶')],
  '乞力马扎罗由希拉、马文济、基博三座火山体组成。马兰古线上先是山地森林，再是石南灌丛和高山荒漠；最后一段登上基博的火口缘。',
  '1973年建立的国家公园最初覆盖林线以上的山地及若干森林廊道。历史上的马兰古登山路发展出连续的山屋系统。',
  '山脚的查加社区长期在火山坡地耕作。马兰古线上的向导、背夫和山屋人员把沿途的水、食物与休息点连接成一趟行程。',
  [source('马兰古山屋标高 · 当地登山运营方','https://www.maranguhotel.com/wp-content/uploads/2022/07/KilimanjaroRouteElevations.pdf'),source('马兰古山屋与路线图 · 7summits','https://7summits.com/kilimanjaro/marangu-route'),source('乞力马扎罗国家公园 · UNESCO','https://whc.unesco.org/en/list/403/')]);
guide('banff','班夫 · 隧道山步道','从镇边的山径登上脊顶，看弓河如何绕过山脚。',
  [stop('下段登山口'),stop('山脊回折段'),stop('隧道山顶',1692)],
  '这座小山夹在班夫镇和弓河之间。随着山径折返上行，一侧看见城镇，另一侧看见河流以及更高的伦德尔山。',
  'Tunnel Mountain 的名字来自早年铁路开凿隧道的设想，铁路最终绕山而行。地名保留了那项没有实施的工程记忆。',
  '在当地原住民传统中，这座山的轮廓像一头躺卧的野牛。Sleeping Buffalo 这个名字让人从完全不同的角度辨认同一个山体。',
  [source('班夫市区步道图 · 加拿大公园署','https://parks.canada.ca/-/media/pn-np/ab/banff/wet4/visit/depliants-brochures/pdf/2024_map_townofbanff_en.pdf'),source('隧道山步道 · 班夫旅游局','https://www.banfflakelouise.com/experiences/tunnel-mountain-summit-trail')]);
guide('patagonia','佩里托莫雷诺 · 冰川观景栈道','这一地区参照选取洛斯格拉西亚雷斯国家公园内的冰川步道，从不同高度看冰墙；下方阿根廷湖约在海拔177米。',
  [stop('观景栈道入口'),stop('上层观景台'),stop('临湖观景台')],
  '南巴塔哥尼亚冰原向东伸出冰舌，在阿根廷湖岸形成陡峭冰墙。对岸栈道提供相对固定的视点，能看出冰墙和湖面的高度差。',
  '洛斯格拉西亚雷斯国家公园于1937年设立，后列入世界遗产。长期观测这座冰川，记录了它偶尔封住水道、又重新破裂的周期。',
  '佩里托莫雷诺这个名字纪念探索巴塔哥尼亚的弗朗西斯科·莫雷诺。今天这一带的木栈道将大量游客集中在对岸，保留冰川本身的活动空间。',
  [source('冰川前缘与湖面高度 · 阿根廷国家公园','https://www.argentina.gob.ar/sites/default/files/folleto_info_gral_pnlg_espanol_digital.pdf'),source('冰川栈道 · 阿根廷国家公园','https://www.argentina.gob.ar/parquesnacionales/patagonia-austral/parque-nacional-los-glaciares/actividades'),source('洛斯格拉西亚雷斯 · UNESCO','https://whc.unesco.org/en/list/145/')]);
guide('machu-picchu','马丘比丘遗址 · 下台地线','遗址约在海拔2,430米。沿秘鲁文化部2-B线路，由梯田进入石城，再经广场和圣石。',
  [stop('下层平台'),stop('太阳神庙观景点'),stop('神庙广场'),stop('圣石')],
  '石城占据乌鲁班巴河弯上方的狭窄山脊。梯田既提供可利用的水平面，也帮助疏导雨水，让建筑适应多雨的陡坡。',
  '印加人在十五世纪建设了这处山地聚落。今天的游览线路依据遗址的承载能力分流，2-B从下台地进入核心区。',
  '石块磨合的接缝、水渠以及顺着山体轮廓布置的祭祀空间，体现印加人把山、水与建造联系起来的方式。',
  [source('下台地2-B路线图 · 秘鲁文化部','https://www.machupicchu.gob.pe/wp-content/uploads/2024/06/6-C2-R2B.pdf'),source('遗址高程 · UNESCO','https://whc.unesco.org/en/list/274/'),source('马丘比丘 · 秘鲁旅游局','https://www.peru.travel/attractions/machu-picchu')]);
guide('tongariro','汤加里罗 · 塔拉纳基瀑布环线','这条低处的环线从法卡帕帕村出发，沿熔岩边缘绕到瀑布，再返回村口。',
  [stop('法卡帕帕村'),stop('低段河谷步道'),stop('塔拉纳基瀑布',1200,'点位标高约数；瀑布落差约20米'),stop('上段熔岩台地'),stop('法卡帕帕村',undefined,'返回')],
  '瀑布从一片古熔岩流的前缘跌落。环线的一半贴着溪水和林地，另一半走开阔台地，能从两个高度看同一段火山地貌。',
  '火山与原住民的关系是汤加里罗同时具有文化和自然遗产价值的原因。塔拉纳基瀑布步道保留了近村观察火山地形的另一条线路。',
  '当地毛利人与群峰有族系和精神联系。山名、河名和山峰之间的传说，都是理解这片景观的一部分。',
  [source('塔拉纳基瀑布步道 · 新西兰保育部','https://www.doc.govt.nz/parks-and-recreation/places-to-go/central-north-island/places/tongariro-national-park/things-to-do/tracks/taranaki-falls-walking-track/'),source('汤加里罗国家公园 · UNESCO','https://whc.unesco.org/en/list/421/'),source('瀑布标高 · 地点资料','https://commons.wikimedia.org/wiki/Category:Taranaki_Falls')]);
guide('aconcagua-normal','阿空加瓜 · 霍尔科内斯常规线','从霍尔科内斯谷进入，经穆拉斯广场大本营转向北面，在最后的碎石沟接近山顶。',
  [stop('霍尔科内斯',2950,'护林站',-32.81090,-69.94251),stop('孔弗伦西亚营地',3500,'营区',-32.75950,-69.96651),stop('穆拉斯广场大本营',4300,'营区',-32.64764,-70.05770),stop('秃鹰巢营地',5400,'营区',-32.63807,-70.02926),stop('拉卡纳莱塔碎石沟',undefined,'沟口',-32.65344,-70.01619),stop('阿空加瓜峰顶',6962,'门多萨省公园资料口径',-32.65313,-70.01198)],
  '阿空加瓜高踞安第斯山脉。常规线绕开庞大的南壁，沿谷底逐步进入干燥高处，最后要越过由松散碎石组成的 Canaleta。',
  '山体上曾发现印加祭祀遗存，说明现代登山远征之前，这些高处已有人类活动。门多萨省在1983年设立省立公园。',
  '在远征季，驮运队伍把装备从山口送到大本营。Plaza de Mulas 的名称让人想到骡队；这里是山谷运输与更高处登山活动的交接点。',
  [source('常规北线 · Andeshandbook','https://www.andeshandbook.org/details/general/28'),source('2019年远征与营地高度 · 阿根廷政府','https://www.argentina.gob.ar/noticias/expedicion-militar-aconcagua-2019'),source('阿空加瓜省立公园 · 门多萨','https://sitios-nonprod.mendoza.gob.ar/energiayambiente/aconcagua/'),source('常规线营地参考点 · 7summits / © OpenStreetMap','https://7summits.com/es/aconcagua/ruta-normal')],'waypoints');
guide('denali-west-buttress','德纳利 · 西扶壁线','从卡希尔特纳冰川的大本营出发，越过西扶壁，到高营后经德纳利山口登上南峰。',
  [stop('卡希尔特纳大本营',2195,'冰川营地参考位置',62.96876,-151.17187),stop('十四营',4328,'14,200英尺',63.07040,-151.07650),stop('西扶壁高营',5242,'17,200英尺',63.07870,-151.05410),stop('德纳利山口',5547,'山口',63.08154,-151.03062),stop('南峰',6190,'峰顶',63.06911,-151.00624)],
  '西扶壁线先沿卡希尔特纳冰川行进，再登上冰川上方的山脊。高营到山口是一段高处横切，后续的峰顶山脊才通向较高的南峰。',
  '1913年，哈珀、萨克、斯塔克和卡斯滕斯一行首次有记录地登上南峰。今天熟悉的西扶壁线则在1951年由布拉德福德·沃什伯恩一行开辟。',
  'Denali 源自当地科尤孔阿萨巴斯卡语中的山名。冰川上的飞机接驳和护林员营地，让现代攀登与阿拉斯加社区的航空、向导工作连接起来。',
  [source('西扶壁营地及高程 · 美国国家公园管理局','https://www.nps.gov/dena/planyourvisit/expeditionplanning.htm'),source('登山年表 · 美国国家公园管理局','https://www.nps.gov/dena/planyourvisit/climbinghistory.htm'),source('西扶壁营地参考点 · 7summits / © OpenStreetMap','https://7summits.com/denali/west-buttress')],'waypoints');
guide('mont-blanc-gouter','勃朗峰 · 古特常规线','从鹰巢终点站上山，依次经过泰特鲁斯与古特山屋，最后沿雪脊接近冰雪峰顶。',
  [stop('鹰巢山屋',2372,'山屋',45.856047,6.799556),stop('泰特鲁斯山屋',3165,'山屋',45.854925,6.817477),stop('古特山屋',3815,'山屋',45.851060,6.830066),stop('博斯山脊'),stop('勃朗峰顶',undefined,'雪顶高度会变化',45.83278,6.865)],
  '山径从碎石和岩脊抬升至宽阔雪坡。古特山屋之上，要经过高处的雪穹与博斯山脊；积雪厚度会影响峰顶测高。',
  '1786年，巴尔马和帕卡尔从霞慕尼一侧首次有记录地登上勃朗峰。今日古特线属于后来发展出的通道，与当年的首登路线有别。',
  '法国山岳俱乐部经营沿途的山屋。它们提供宿营和天气交流的条件，也让限量床位、山屋守护者与高山向导成为整条线路的一部分。',
  [source('古特线与三座山屋 · 法国山岳俱乐部联合会','https://montblanc.ffcam.fr/GB_home.html'),source('勃朗峰攀登 · 霞慕尼旅游局','https://www.chamonix.com/activites/courses-d-alpinisme/ascension-du-mont-blanc'),source('峰顶地理点 · Mont Blanc','https://en.wikipedia.org/wiki/Mont_Blanc')],'waypoints');
guide('cotopaxi-north-normal','科托帕希 · 北侧火口缘','从北坡停车点登至何塞·里巴斯山屋，越过冰川进入圆锥形火山的顶部。',
  [stop('北侧停车点'),stop('何塞·里巴斯山屋',4800,'路线资料约数',-0.66384,-78.43846),stop('北侧冰川'),stop('火口缘',5897,'峰顶',-0.677,-78.436)],
  '科托帕西的锥形轮廓来自反复喷发堆积的火山物质。北坡在高处覆有冰川，冰的下方仍是一座活火山。',
  '1877年的喷发融化高处冰雪，泥流沿河谷奔向低地。山脚的沉积与山顶的火口因此属于同一段地质历史。',
  '火山位于基多以南的安第斯高地。以向导何塞·里巴斯命名的山屋，是许多人在冰川下方看到的最后一座建筑。',
  [source('科托帕希北坡路线 · Andeshandbook','https://www.andeshandbook.org/montanismo/ruta/275/normal__cara_norte'),source('喷发与冰川泥流 · 史密森全球火山计划','https://volcano.si.edu/volcano.cfm?vn=352050'),source('山屋位置 · © OpenStreetMap / Mapcarta','https://mapcarta.com/W246109919')],'waypoints');
guide('muztagh-ata-west','慕士塔格 · 西坡冰雪线','慕士塔格峰面向帕米尔高原的一侧相对舒展；传统西坡线由大本营进入冰川区，再登向宽阔顶坡。',
  [stop('西坡大本营'),stop('西坡冰川带'),stop('上部雪原'),stop('峰顶',7546,'国家体育总局登山资料口径')],
  '从西面看，山体像缓慢升起的巨大穹顶。冰川与积雪把顶部包成一体，坡度显得平缓，但谷底以上有很大的实际高差。',
  '1956年中苏联合登山队从西坡登顶。参与者的登山记述留下了从山脚进入冰雪、建立营地以及团队在高海拔协作的过程。',
  '慕士塔格常被解释为“冰山之父”。山麓的高原牧场与冰川融水相邻，从这一侧观察，便能理解当地人为什么以冰雪命名整座山。',
  [source('首登队员记述 · Alpine Journal','https://www.alpinejournal.org.uk/Contents/Contents_1959_files/AJ64%201959%2078-82%20Chan-Chun%20Muztagh%20Ata.pdf'),source('慕士塔格登山活动 · 国家体育总局','https://www.sport.gov.cn/n322/n14771/n14772/n14785/n14790/c29551215/content.html')]);
guide('huayna-potosi-normal','瓦伊纳波托西 · 松戈常规线','从松戈山口一侧的冰碛向上，在高营与冰川交界处，地貌由裸岩转为雪坡。',
  [stop('松戈山口',4700),stop('冰碛脊'),stop('高营',undefined,'山屋',-16.27453,-68.14108),stop('冰川平台'),stop('瓦伊纳波托西峰顶',6088,'峰顶',-16.2625,-68.15375)],
  '山体位于玻利维亚皇家山脉，冰碛脊从谷底引向冰川边缘。上部看起来宽阔的冰雪平台之后，仍有更陡的峰顶坡。',
  '早期攀登记录与现代东侧传统线都以冰川和末段陡坡为重要参照。随着冰川变化，同一条路线在不同时期可能出现不同的裂隙和通行位置。',
  '从拉巴斯可以看见皇家山脉。松戈山口一带既有山地生产、交通留下的设施，也有今天接待登山队的山屋和向导。',
  [source('松戈常规线及地图 · Andeshandbook','https://www.andeshandbook.org/montanismo/ruta/252/normal'),source('山体与首登记录 · Andeshandbook','https://www.andeshandbook.org/details/hill/177'),source('高营位置 · © OpenStreetMap / Mapcarta','https://mapcarta.com/es/N4705608704'),source('峰顶位置 · Huayna Potosí','https://en.wikipedia.org/wiki/Huayna_Potos%C3%AD')],'waypoints');
guide('ojos-del-salado-normal','奥霍斯德尔萨拉多 · 智利侧常规线','以绿湖为地区入口，经过阿塔卡马和特霍斯两处山屋，在高处穿越火山碎石坡。',
  [stop('绿湖',4342),stop('阿塔卡马山屋',5200),stop('特霍斯山屋',5900),stop('火口区'),stop('峰顶',6893,'Andeshandbook口径')],
  '这座高火山位于智利与阿根廷交界。干燥的阿塔卡马高原上，山麓是湖盆与盐壳，登高后很快过渡到火山岩屑和火口。',
  '1937年波兰远征队完成有记录的现代首登。两国边境附近的相邻顶点与历次测量，使这座山在不同时期的资料里有不同高度读数。',
  '智利侧行程依赖高原水源、道路和简易山屋。山屋用地名和人名区分，在荒凉火山地带成为比远处相似山脊更清楚的地标。',
  [source('智利侧常规线及地图 · Andeshandbook','https://www.andeshandbook.org/montanismo/ruta/8/normal'),source('登山史与测高 · Andeshandbook','https://www.andeshandbook.org/montanismo/cerro/8/ojos_del_salado')]);
guide('milford-track','米尔福德步道 · 湖岸到峡湾','从蒂阿瑙湖端一侧出发，翻麦金农山口，再顺阿瑟谷下到峡湾。',
  [stop('格莱德码头'),stop('克林顿小屋'),stop('明塔罗小屋'),stop('麦金农山口',1154,'DOC地图标高'),stop('丹普林小屋'),stop('沙蝇角')],
  '冰川削出的山谷两侧十分陡峭，步道借山口穿过分水岭。山口以北降水充沛，短促的溪流和落差很大的瀑布密布谷壁。',
  '毛利人早已在峡湾地区寻找并运输绿玉。1888年，昆廷·麦金农和欧内斯特·米切尔从内陆一侧找到了今天步道所经的山口。',
  'Piopiotahi 是米尔福德峡湾的毛利名字。步道两端与水路相接，湖船、峡湾和数座山屋共同决定了这趟穿越与普通公路步行的区别。',
  [source('米尔福德步道官方地图 · 新西兰保育部','https://www.doc.govt.nz/milfordtrack'),source('米尔福德步道线路手册 · DOC','https://dxcprod.doc.govt.nz/globalassets/documents/parks-and-recreation/tracks-and-walks/fiordland/milford-track-walking-guide-brochure.pdf')]);
guide('tongariro-crossing','汤加里罗 · 火山穿越线','从曼加特波波谷爬向红火口，再从翡翠湖一侧下到北面的出口。',
  [stop('曼加特波波'),stop('南火口'),stop('红火口',1886),stop('翡翠湖'),stop('凯特塔希出口')],
  '红火口的氧化铁使火山渣显出红色。翻过这道高点后，矿物质让翡翠湖呈现鲜明颜色，裸露的火山地表逐渐过渡到林地。',
  '汤加里罗在1993年因毛利人与群山的联系，成为最早按文化景观标准列入世界遗产的地点之一。',
  '当地 Ngāti Hikairo ki Tongariro 将山与湖视为祖先和家园。穿越线经过水体和山峰时，保持在标示线路上是对这种关系的尊重。',
  [source('穿越线路图与文化说明 · 新西兰保育部','https://www.doc.govt.nz/tongariroalpinecrossing'),source('汤加里罗国家公园 · UNESCO','https://whc.unesco.org/en/list/421/')]);
guide('torres-del-paine-w','百内 W 线 · 塔群支谷','此处放大 W 线东端的一条支谷，从山口住宿区经奇莱诺营地抵达塔群湖。',
  [stop('拉斯托雷斯起点'),stop('上行山口'),stop('奇莱诺营地'),stop('冰碛坡'),stop('塔群湖观景点')],
  '河谷先把群塔遮住，最后一道冰碛垄才把湖和三座花岗岩塔同时揭开。W线路的其他两段通向不同山谷。',
  '塔群所在的公园于1959年设立。此前，山地和周边草原已有牧场、狩猎与旅行的历史，留下与今天步道不同的路径。',
  '巴塔哥尼亚的 Aónikenk 人在这片草原活动。Paine 这个名称常被联系到当地表示蓝色的词，人在湖边就能看到蓝水与灰色群塔的鲜明对照。',
  [source('塔群支谷行程 · 百内国家公园旅游资料','https://torresdelpaine.com/tourist-attraction/mirador-base-de-las-torres/'),source('百内国家公园 · 智利国家森林机构','https://www.conaf.cl/parque_nacionales/parque-nacional-torres-del-paine/')]);
guide('inca-trail-intipunku','印加古道 · 太阳门方向','沿高山石径逐步靠近遗址，在太阳门第一次从高处看见马丘比丘。',
  [stop('皮斯卡库乔入口'),stop('瓦尔米瓦纽斯卡山口',4215),stop('维涅瓦伊纳遗址'),stop('太阳门'),stop('马丘比丘')],
  '这条古道越过高山口，又降进湿润的云雾林。太阳门位于遗址上方的山脊，穿门前后，马丘比丘由被山遮住转为完整进入视野。',
  '石阶、驿站和梯田曾属于印加道路系统。Intipunku 是进入马丘比丘的历史门户，路的终点因此先以一道门出现。',
  'Inti 是克丘亚语的太阳，Punku 是门。当地地名把方位与太阳联系起来，保留了沿道路理解时间和空间的方式。',
  [source('太阳门的用途与命名 · 秘鲁旅游局','https://www.peru.travel/es/inspirate/intipunku-la-entrada-principal-a-machupicchu-en-la-epoca-inca'),source('马丘比丘历史保护区 · SERNANP','https://visitaareasnaturales.sernanp.gob.pe/anps/santuario-historico-de-machupicchu/')]);
guide('tour-du-mont-blanc','环勃朗峰 · 三国环线','这里以莱苏什为参照，沿常规环路越过法国、意大利与瑞士的山口。',
  [stop('莱苏什'),stop('莱孔塔米讷'),stop('库马约尔'),stop('尚佩湖'),stop('霞慕尼谷'),stop('莱苏什',undefined,'环线返回')],
  '这条环路绕过勃朗峰山群的外缘。冰川和峰顶始终在路的一侧，随着山口和谷地方向变化，同一山体会露出不同的面。',
  '今天连成一圈的路线借用了牧道、山口道路和很早就存在的村落通道。法国、意大利和瑞士境内的分段仍有各自的当地名称。',
  '沿途山屋提供宿夜，也使这一圈成为村镇之间的旅行。餐桌、语言和地名过一个山口就可能不同，山体本身却一直在身旁。',
  [source('环勃朗峰线路图 · 山屋与线路管理网络','https://www2.montourdumontblanc.com/fr/itineraire')]);
guide('west-coast-trail','西海岸步道 · 帕切纳湾至戈登河','沿温哥华岛西岸在雨林和潮间带之间交替，跨越尼蒂纳特水道。',
  [stop('帕切纳湾'),stop('察瓦特瀑布'),stop('尼蒂纳特水道'),stop('卡尔马纳海岸'),stop('戈登河')],
  '海岸的砂岩平台、雨林和河口把步道分割成不同节奏。部分线路须随潮位调整，木梯和摆渡在湿润峡谷里连接陆段。',
  '原住民长期沿这段海岸出行。近代沉船事故促成救生道路的改建，今天的长线在许多地方沿用了这些通行走廊。',
  'Huu-ay-aht、Ditidaht 和 Pacheedaht 三个原住民族与这片海岸有持续的关系。游客通过他们的传统领地，也会在河口接触到当地渡船和社区服务。',
  [source('西海岸步道与历史 · 加拿大公园署','https://parks.canada.ca/pn-np/bc/pacificrim/activ/sco-wct')]);
guide('angels-landing','天使降临 · 锡安峡谷山脊','从石窟站进入西缘山径，经沃尔特回头弯到侦察观景点，最后转向狭窄砂岩脊。',
  [stop('石窟站'),stop('冷藏峡谷'),stop('沃尔特回头弯'),stop('侦察观景点'),stop('天使降临山脊')],
  '维尔京河切穿纳瓦霍砂岩，留下突入峡谷中央的岩脊。到侦察观景点前走的是回折山路，此后脚下的山脊明显变窄。',
  '二十世纪二十年代，公园组织修筑这条步道。以早期管理者 Walter Ruesch 命名的密集回头弯，在一小片陡壁上连续改变方向。',
  '早期旅行者为突出峡谷的绝壁取名 Angels Landing。今天人们也可以停在侦察观景点看地形，最后的链条路段只是行程的末段。',
  [source('天使降临路线 · 美国国家公园管理局','https://www.nps.gov/thingstodo/hike-angels-landing.htm'),source('历史步道记录 · NPS','https://npgallery.nps.gov/NRHP/GetAsset/NRHP/86003707_text')]);
guide('laugavegur','洛格维格 · 温泉谷到索斯默克','从兰德曼纳劳卡向南，依次翻过黑曜石高地、湖岸与黑沙台地。',
  [stop('兰德曼纳劳卡'),stop('赫拉芬廷纳斯凯尔'),stop('天鹅湖'),stop('埃姆斯特鲁尔'),stop('索斯默克')],
  '出发地的流纹岩山坡带着黄、红和绿的色调。步道经过黑曜石地带、湖盆与暗色火山沙地，最后进入受山体遮护的桦树林。',
  '冰岛徒步协会逐步建立山屋，将原本分散的高地通道组织成今天这条跨区步道。山屋的位置仍决定着常见的分段方式。',
  'Laugavegur 的名称与温泉有关。沿途许多地名直接指湖泊、岩石或河谷，人们用这些具体的地形记住穿越方向。',
  [source('洛格维格官方步道 · 冰岛徒步协会','https://www.fi.is/en/hiking-trails/trails/laugavegur'),source('线路形成史 · 冰岛徒步协会','https://www.fi.is/is/fi/frettir/svona-vard-laugavegurinn-til')]);
guide('tasmania-overland','塔斯马尼亚 · 陆上步道','从罗尼溪进入摇篮山高地，穿过多座山屋，抵达圣克莱尔湖。',
  [stop('罗尼溪'),stop('瀑布谷'),stop('温德米尔湖'),stop('佩利昂小屋'),stop('水仙小屋',undefined,'湖岸'),stop('辛西娅湾',undefined,'延伸湖岸段')],
  '冰川侵蚀出的湖泊散落在高原，山径在纽扣草湿地、桉树林和裸露山脊之间切换。从高处回望，能看出许多湖位于宽阔的冰蚀谷底。',
  '早期向导、护林者和步道建设者逐步连接了这条穿越线。水仙小屋位于湖的北端，从这里继续沿湖岸走到辛西娅湾是额外路段。',
  '塔斯马尼亚原住民与高地长期相连。今天沿路的营地与架高栈道引导人穿过湿地，让脆弱的泥炭和纽扣草得到恢复。',
  [source('陆上步道逐段图与说明 · 塔斯马尼亚公园管理局','https://parks.tas.gov.au/explore-our-parks/cradle-mountain/overland-track/overland-track-walk-notes')]);
guide('west-highland-way','西高地路 · 从低地到本尼维斯山脚','由米尔盖维向北，沿洛蒙德湖进入旷野与山谷，终点位于威廉堡。',
  [stop('米尔盖维'),stop('德莱门'),stop('罗瓦德南'),stop('国王屋'),stop('金洛赫利文'),stop('威廉堡')],
  '线路先穿过低地村落，继而贴着洛蒙德湖岸，在兰诺赫荒原一带变得开阔。最后越山进入本尼维斯山脚的谷地。',
  '1980年开放的西高地路把旧驮运道、军路和地方步道串起。脚下的长路曾运送牲畜、人员和物资，如今用于长途徒步。',
  '湖岸村镇与山谷客栈是这条线的重要部分。盖尔语地名保留了一套按山、湖、河口来辨认地形的方法。',
  [source('西高地路官方地图与八段路程','https://www.westhighlandway.org/the-route/')]);
guide('praslin','安塞拉齐奥 · 花岗岩海湾','沿白沙看海湾两端的花岗岩和岸边的塔卡马树，三个观察点都在同一处沙滩。',
  [stop('弧形沙岸'),stop('岸边树荫'),stop('花岗岩岬角')],
  '安塞拉齐奥位于普拉兰岛西北岸。花岗岩把浅色沙岸分成数段，海湾尺度很小，岸边的岩块却足以遮住下一段水面。',
  '普拉兰岛内陆保留着海椰子自然生长的五月谷森林，1983年列入世界遗产。海湾与谷地是岛上两种截然不同的景观。',
  '在塞舌尔的法语和克里奥尔语地名中，Anse 常出现在海湾名称里。沿岛看地图，便能从这个词辨认出许多有各自名字的小海岸。',
  [source('海湾实景 · 塞舌尔旅游局','https://www.seychelles.com/blog-details/5130/highlights/top-beaches-seychelles-where-pristine-sands-meet-crystal-clear-waters'),source('五月谷 · UNESCO','https://whc.unesco.org/en/list/261/')],'observation');
guide('guilin','象鼻山 · 江岸看水月','站在江岸辨认山体、象鼻下的水月洞，以及高处的普贤塔。',
  [stop('漓江岸'),stop('水月洞'),stop('山顶普贤塔')],
  '象鼻山临漓江而立。石灰岩受水侵蚀后，在山体与“象鼻”之间留下通洞。洞口和水面倒影在特定角度合成一轮圆月。',
  '水月洞及附近岩壁保留了历代题刻，桂林山水很早就进入文人的旅行和诗歌。山顶的明代普贤塔又给山形加了一个人造的标记。',
  '从远处看是一头向江中伸鼻的大象，走到江边却会先注意到洞口的光。象鼻、月影与塔，展示了当地人如何给喀斯特地貌赋形和命名。',
  [source('象山景区 · 文化和旅游部','https://sjfw.mct.gov.cn/site/dataservice/culdetails?curId=10&id=35020'),source('桂林漓江风景区 · UNESCO','https://whc.unesco.org/en/tentativelists/108/')],'observation');
guide('xiamen','鼓浪屿 · 日光岩登高','从日光岩寺一侧拾级而上，在岩顶对照鼓浪屿的屋顶、海峡与厦门岸线。',
  [stop('日光岩寺'),stop('花岗岩石阶'),stop('日光岩顶')],
  '小岛上突起的花岗岩山头形成天然瞭望点。街巷里的屋顶在山腰时彼此遮挡，到岩顶才连成一幅海港全景。',
  '开埠以后，中外居民在鼓浪屿共同生活，经贸、教育与宗教建筑密布小岛。日光岩一带也保留着郑成功相关的地方记忆。',
  '鼓浪屿长期有浓厚的音乐传统，因而有“琴岛”之称。从山顶看下去，庙宇与各式外廊住宅并置，能看出海港城市的人口往来。',
  [source('鼓浪屿文化 · 福建省政府','https://fj.gov.cn/zwgk/ztzl/sxzygwzxsgzx/sdjj/wvjj/202408/t20240830_6508715.htm'),source('鼓浪屿国际历史社区 · UNESCO','https://whc.unesco.org/en/list/1541/')]);
guide('sanya','亚龙湾 · 沙岸与村落','先看弧形沙滩和海岸林，再从资料认识附近博后村。这三处是海湾观察线索。',
  [stop('弧形沙岸'),stop('岸后林带'),stop('博后村',undefined,'海湾腹地')],
  '亚龙湾位于三亚东南沿海，背后有低山，前方是海湾与长段沙岸。海滩、林带和村落在很短的距离内依次转换。',
  '近几十年，度假设施沿湾发展。海湾腹地博后村从农业生产延伸到乡村旅游，游客所见的海岸也因此有了不同的土地用途。',
  '博后村是黎族聚居村落。玫瑰种植、民宿和当地的饮食生活，都为这处常以沙滩示人的海湾提供了另一种观察角度。',
  [source('博后村与亚龙湾 · 三亚旅游发展局','https://www.visitsanya.com/zh/destination/%E5%8D%9A%E5%90%8E%E6%9D%91')],'observation');
guide('qinghai-lake','青海湖 · 湖岸与河口','从岸上依次辨认草地、河流入湖的湿地与远处的水面。这里采用湖区范围观察。',
  [stop('湖滨草原'),stop('河口湿地'),stop('青海湖面',3196,'约，湖水位会变化')],
  '青海湖位于封闭盆地，河水入湖后主要通过蒸发离开，湖水因此含盐。入湖河口和浅水区形成水鸟集中的湿地。',
  '湖岸线随降水与水量长期变化。不同年代的观测记录保留了湖泊缩小和扩张的过程，同一个岸上观察点到水边的距离也会变。',
  '对周边藏族社区，湖泊既是牧场旁的自然水体，也是有精神意义的地方。环湖活动和牧业生活把不同季节的湖岸连在一起。',
  [source('青海湖地理 · 中国科学院地理所','https://english.igsnrr.cas.cn/ecg/naturalscenery/lakes/202011/t20201119_251407.html'),source('青海湖遗产预备资料 · UNESCO','https://whc.unesco.org/en/tentativelists/6186/')],'observation');
guide('dunhuang','鸣沙山 · 沙脊俯瞰月牙泉','在沙山与泉水之间看同一幅景象，水线贴近地面，在沙脊高处才显出完整的弯月形。',
  [stop('鸣沙山麓'),stop('月牙泉岸'),stop('沙脊观景处')],
  '沙丘围出低地，泉水在其中形成一道窄弯。风不断搬运细沙，但泉的位置和四周沙山之间保留着很强的轮廓对比。',
  '月牙泉很早便进入敦煌的地方记载。敦煌位于古丝绸之路的交通线上，水源与绿洲让过往旅人能在戈壁边缘停留。',
  '“鸣沙”来自砂粒滑动时的声音，“月牙”取自水体外形。骆驼队和沙山下的建筑让来自丝路绿洲的生活痕迹延续至今。',
  [source('鸣沙山月牙泉 · 敦煌丝绸之路文博会','https://www.gswbj.gov.cn/a/2024/06/24/20887.html')],'observation');
guide('changbai','长白山北坡 · 从森林看火山口','分辨山麓森林、长白瀑布和火口缘的天池。它们属于不同高度的观景区。',
  [stop('北坡森林'),stop('长白瀑布'),stop('天池火口缘')],
  '长白山层状火山顶部有破火山口，天池就坐落其中。向下的生态带从高山苔原变为针阔混交林，瀑布把高处水系和谷地相连。',
  '约一千年前的一次强烈喷发塑造了今天的山顶地貌。火山灰、熔岩和火口湖使这座山成为研究东亚火山史的重要地点。',
  '长白山在满族等社区的传统里具有特殊意义。当地的森林仪式、山名和剪纸艺术，都保留了人与山林之间的联系。',
  [source('长白山地质公园 · UNESCO','https://www.unesco.org/en/iggp/mount-changbaishan-unesco-global-geopark')],'observation');
guide('ha-long','下龙湾 · 蒂托岛石阶','以湾内蒂托岛的短登高为例，从岛滩拾级到顶，周围的石灰岩峰林逐层显现。',
  [stop('蒂托岛沙滩'),stop('山腰石阶'),stop('顶端观景台')],
  '下龙湾的石灰岩峰林被海水分隔成许多岛。近水面时船和岩壁挡住视线，登到岛顶才看得出水道在峰丛间如何转折。',
  '1962年，苏联宇航员盖尔曼·季托夫访问此岛后，岛以他的名字命名。今天的海滩和登高石阶都在这座小岛上。',
  '海湾的水道曾服务于渔民和水上社区。岛名、鱼筏和船行方向把这些外形相似的石灰岩峰变成当地人熟悉的地标。',
  [source('蒂托岛 · 下龙湾管理机构','https://halongbay.com.vn/en/places/3-ti-top-island'),source('下龙湾与吉婆群岛 · UNESCO','https://whc.unesco.org/en/list/672/')]);
guide('komodo','科莫多 · 洛良岸边与林地','在科莫多岛的洛良地区，从岸边向热带旱林观察。野生动物出没的位置随时间变化。',
  [stop('洛良海岸'),stop('旱林林缘'),stop('疏林草地')],
  '科莫多岛有干燥草原、季风林与红树林。科莫多巨蜥在陆地觅食，周围海域却属于另一套珊瑚礁生态。',
  '科莫多国家公园于1980年成立，保护对象从巨蜥延伸到岛屿及周围海域。岛上早已有居民和渔业生活。',
  '科莫多社区与巨蜥共处的传统融入地方叙事。今天的陆地观察由公园管理和向导制度组织，人和动物共享的是同一块自然栖息地。',
  [source('科莫多国家公园管理局','https://tnkomodo.ksdae.kehutanan.go.id/'),source('科莫多人与生物圈 · UNESCO','https://www.unesco.org/en/mab/komodo')],'observation');
guide('baikal','贝加尔湖 · 岸上观察湖冰','从岸边看近处的冰纹、远岸山体和开阔湖面。湖冰季节变化很大，观察点均以岸上为基准。',
  [stop('湖岸岩层'),stop('岸边冰纹'),stop('远岸山脊')],
  '贝加尔湖位于活动裂谷，深水盆地夹在两侧山地之间。冬季近岸冰会出现透明层、裂纹与堆积的白色冰块。',
  '湖盆的形成可追溯到约二千五百万年前。漫长的隔离和深水环境孕育出大量特有生物，包括贝加尔海豹。',
  '湖岸的布里亚特等社区把水体、岩石与地方信仰联系起来。岸上生活、渔业和季节性交通都受湖泊结冰与消融影响。',
  [source('贝加尔湖 · UNESCO','https://whc.unesco.org/en/list/754/')],'observation');
guide('palawan','爱妮岛 · 巴奎特湾石灰岩海岸','以巴拉望北端的巴奎特湾为范围，看岩塔、潮水入口和泻湖。三处景观隔着水面。',
  [stop('巴奎特湾'),stop('石灰岩岛壁'),stop('米尼洛岛泻湖')],
  '爱妮岛海岸有陡直石灰岩壁，海水从狭小开口进入平静泻湖。海草床、珊瑚和小岛森林占据不同的高度与水深。',
  '海湾及周边被纳入海陆联合保护范围。环境调查把石灰岩洞穴、近岸栖息地和岛屿土地利用放在同一张区域图里理解。',
  'El Nido 在西班牙语中有“鸟巢”的意思，地区名与岛上洞穴里的金丝燕巢有关。沿海社区的渔业与旅游同样依赖这片海湾。',
  [source('爱妮岛地理与社区资源 · 巴拉望可持续发展理事会','https://pcsd.gov.ph/wp-content/uploads/2020/12/3-Municipality-of-El-Nido-ECAN-Resource-Management-Plan-2015-2020.pdf')],'observation');
guide('lofoten','罗弗敦 · 雷讷布林根石阶','从雷讷一带登上面向峡湾的山脊，渔屋所在的低地和群岛轮廓在脚下展开。',
  [stop('石阶入口'),stop('山腰石阶'),stop('雷讷布林根山脊',484,'地方旅游局标高')],
  '罗弗敦的尖峭山脊从海面陡升，冰川曾切开如今被海水淹没的谷地。登上雷讷布林根，狭窄水道、岩岛和临港村落会同时进入视野。',
  '登山者渐多后，当地请尼泊尔夏尔巴筑路工修建石阶，以减轻陡坡侵蚀。山径是今天的工程，也是观察古老峡湾地貌的窗口。',
  '冬季鳕鱼洄游促成了罗弗敦长期的渔业传统。海岸的小渔屋和晒鱼架是干鳕鱼生产留下的辨识度很高的景观。',
  [source('雷讷布林根步道 · 罗弗敦旅游局','https://visitlofoten.com/en/guide/reinebringen-hike/'),source('鳕鱼与风干鱼 · 罗弗敦旅游局','https://visitlofoten.com/en/topic/lofoten-food/skrei-and-stockfish/')]);
guide('santorini','圣托里尼 · 火口缘村落步道','沿火山口一侧从费拉向北，经过菲罗斯特法尼和伊莫洛维里抵达伊亚。',
  [stop('费拉'),stop('菲罗斯特法尼'),stop('伊莫洛维里'),stop('伊亚')],
  '步道紧贴高出海面的破火山口外缘，山体的截面能看到不同层次的火山沉积。西侧是被海水填满的火口，东侧地势延伸向岛内。',
  '史前聚落阿克罗蒂里被火山喷发埋藏，保留了建筑、壁画和器物。沿火口缘走时能直观理解，为什么一次喷发会改写整座岛的海岸线。',
  '白墙村屋、小教堂与石铺巷道沿脊线展开。岛上村落的建筑顺应风、日照和坡度，使这段山径不断从岩石转入有人居住的街巷。',
  [source('火口缘步道 · Discover Greece','https://www.discovergreece.com/experiences/explore-best-hiking-trails-santorini'),source('圣托里尼考古遗址 · 希腊旅游局','https://www.visitgreece.gr/en/experiences/culture/archaeological-sites-monuments/archaeological-sites-of-santorini')]);
guide('serengeti','塞伦盖蒂 · 草原生态观察','以塞罗内拉一带为参照，从保护区的观察设施辨认草原、岩丘与河谷。这里展示栖息地关系。',
  [stop('塞罗内拉访客中心'),stop('花岗岩丘'),stop('河岸林带')],
  '草原中露出岛状花岗岩丘，河谷旁则有明显的带状树荫。雨季与旱季改变草和水的位置，角马、斑马与捕食者也随之移动。',
  '国家公园在二十世纪中叶建立。后来保护工作越来越注重整条迁徙线路，因为群兽跨越塞伦盖蒂和相邻保护区的边界。',
  '过去与今天的牧业社区都通过水源和季节来判断草地。今天，巡护员、研究人员和访客中心向人们讲解同一片草原的动物迁徙。',
  [source('塞伦盖蒂国家公园 · UNESCO','https://whc.unesco.org/en/list/156/'),source('塞罗内拉访客中心 · 坦桑尼亚国家公园','https://www.tanzaniaparks.go.tz/')],'observation');
guide('namib','纳米布 · 死亡谷盐沼','从苏丝斯黎沙丘间的通道接近死亡谷，先见红沙，再见浅色黏土盘与枯树。',
  [stop('沙丘间通道'),stop('死亡谷黏土盘'),stop('枯树群')],
  '察乌查布河在沙丘之间留下终止于沙漠的盆地。死亡谷的浅色地面是干涸黏土盘；红沙、黑色枯树与白地形成强烈明暗层次。',
  '河流曾把水带入盆地，后来沙丘改变了水道，树木因失水而枯死。极端干燥使许多树干长年保留直立的姿态。',
  'Sossusvlei 和 Deadvlei 等地名描述干盆地的地貌。沿途的聚落、取水点和进入沙漠的道路，同样受到极少降水和间歇河流制约。',
  [source('纳米布沙海 · UNESCO','https://whc.unesco.org/en/list/1430/'),source('南部沙丘与盆地 · 纳米比亚旅游局','https://visitnamibia.com.na/2022/03/southern-region/')]);
guide('grand-canyon','大峡谷南缘 · 时间之路','从亚瓦派地质博物馆沿南缘走向村落。脚下每米约代表一百万年的地质时间。',
  [stop('亚瓦派地质博物馆'),stop('岩石标本与时间刻度'),stop('韦尔坎普访客中心')],
  '向峡谷看去，颜色和厚度不同的岩层叠在一起。时间之路把地质年龄换算成步行距离，沿途还能触摸取自各层的岩石标本。',
  '这条展示步道由地质学者与国家公园合作建立。它让人同时观察地层形成的年代与科罗拉多河后来切开峡谷的过程。',
  '峡谷亦是多个原住民族长期生活与往来的家园。在南缘，地质解说设施、村落和通往谷内的老道路共同构成当代景观。',
  [source('时间之路地图和刻度 · 美国国家公园管理局','https://www.nps.gov/grca/planyourvisit/the-trail-of-time.htm')]);
guide('yosemite','优胜美地 · 下瀑布环线','在谷底森林中绕行，到桥上看约98米高的下段瀑布，再回到环线入口。',
  [stop('环线入口'),stop('下瀑布步道桥'),stop('林中东侧支路'),stop('环线入口',undefined,'返回')],
  '冰川把主谷削深后，支谷留在高处，水从花岗岩崖壁跌落。融雪期水量大，夏末同一面岩壁可能只剩细流。',
  '约塞米蒂谷在1864年获得早期法律保护。后来的谷底道路、桥梁和环线使访客可以从很近的距离看到瀑布末段。',
  '这片山谷长期是原住民的家园。国家公园保留着与 Ahwahneechee 相关的地名和讲述，瀑布也有远早于现代公园的地方记忆。',
  [source('下瀑布步道图 · 美国国家公园管理局','https://www.nps.gov/yose/planyourvisit/lowerfalltrail.htm'),source('瀑布观景区与地方文化 · NPS','https://www.nps.gov/places/000/yosemite-falls.htm')]);
guide('yellowstone','黄石 · 上间歇泉盆地','从老忠实泉沿盆地木栈道观察热泉群，辨认持续蒸汽、池面颜色与喷泉锥。',
  [stop('老忠实间歇泉'),stop('城堡间歇泉'),stop('大间歇泉')],
  '地下热源使水在裂隙中循环，在特定构造中蓄压喷发。同在一个盆地，间歇泉、持续冒汽的孔洞与彩色热泉呈现不同表象。',
  '黄石在1872年成为国家公园。长期记录喷发时间帮助人们比较间歇泉的节律，也显示各喷口有不同的周期和变化。',
  '多支原住民族早已使用黄石地区的黑曜石、狩猎地和热泉。现代木栈道把访客引到可观察的位置，也保护热泉周边薄而脆弱的地表。',
  [source('上间歇泉盆地导览 · 美国国家公园管理局','https://www.nps.gov/places/000/upper-geyser-basin-orientation-west-of-old-faithful.htm')]);
guide('hawaii','基拉韦厄伊基 · 熔岩湖步道','从观景点望向1959年的熔岩湖遗迹，沿雨林中的步道下到冷凝的火口底。',
  [stop('伊基观景点'),stop('火口缘雨林'),stop('凝固熔岩湖面'),stop('火口缘')],
  '走在火口底，可以看见熔岩冷却收缩形成的裂纹。雨林占据上方湿润的火口缘，脚下一片深色岩面在短距离内就换了景。',
  '1959年基拉韦厄伊基喷发，岩浆在火口中形成熔岩湖。科学家持续钻孔观测其冷却过程，使这处火口留下十分具体的时间记录。',
  '夏威夷传统把火山活动与佩蕾联系起来。火口名称使用夏威夷语，Iki 意为“小”，区别于更大的基拉韦厄主火山。',
  [source('伊基观景点 · 美国国家公园管理局','https://www.nps.gov/places/kilauea-iki-overlook.htm'),source('1959年喷发记录 · NPS','https://www.nps.gov/havo/learn/nature/kilauea-iki.htm')]);
guide('uyuni','乌尤尼 · 盐原边缘','观察盐壳的几何纹、低处积水与盐原上的岛丘。点位标出地区参照，未提供穿越盐原线路。',
  [stop('盐壳多边形'),stop('浅水倒影'),stop('印加瓦西岛',undefined,'盐原内地标')],
  '高原古湖退去，在广阔盆地留下厚盐层。旱时多边形白色盐纹延伸向地平线，有浅水时盐原会形成一大片水平反射面。',
  '盐原记录了古湖的涨落。今天对地下卤水和锂资源的研究，又给这片常被当作镜面景观的地方增加了新的历史章节。',
  '科尔查尼等边缘聚落以采盐和盐制品闻名。当地人用季节和地面积水判断交通条件，游客熟悉的白色地平线也是居民的生产环境。',
  [source('乌尤尼盐沼与岛丘 · 玻利维亚旅游局','https://boliviatravel.gob.bo/salar-de-uyuni-y-lagunade-colores/')],'observation');
guide('iguazu','伊瓜苏 · 魔鬼咽喉栈道','从阿根廷侧的魔鬼咽喉站沿栈桥跨过河道，抵达俯瞰瀑布的观景台。',
  [stop('魔鬼咽喉站'),stop('跨河栈桥'),stop('魔鬼咽喉观景台')],
  '伊瓜苏河在玄武岩台地边缘分成许多水道，然后突然下切。接近魔鬼咽喉时，水雾和声响会早于完整的瀑布进入感官。',
  '阿根廷在1934年设立伊瓜苏国家公园，后来与巴西侧的保护地一起守护跨境瀑布和大西洋森林。',
  'Iguazú 的瓜拉尼语词源意为“大水”。沿现代铁路和栈桥到达瀑布时，这个地名仍然准确描述了这里最强烈的体验。',
  [source('魔鬼咽喉栈道 · 阿根廷国家公园','https://www.argentina.gob.ar/parquesnacionales/nea/parque-nacional-iguazu/actividades'),source('伊瓜苏国家公园 · UNESCO','https://whc.unesco.org/en/list/303/')]);
guide('milford-sound','米尔福德峡湾 · 岸边短环线','从主停车区穿过山毛榉林到滨水步道，在岸边看米特峰和辛巴德谷口。',
  [stop('峡湾停车区'),stop('山毛榉林'),stop('岸边观景处'),stop('环线入口',undefined,'返回')],
  '冰川把谷底切到海平面以下，海水进入后形成峡湾。近岸林地很低，米特峰却在对岸骤然升起，构成强烈的尺度反差。',
  '此地的毛利名称为 Piopiotahi。欧洲海图将其命名为 Sound，而峡湾的狭长形状和陡直谷壁实际上记录着冰川作用。',
  '南岛毛利人曾前往峡湾地区寻找绿玉。今天林间路旁的解说连接着两个名字，一边是冰川地貌，一边是地区的故事。',
  [source('米尔福德滨岸步道 · 新西兰保育部','https://www.doc.govt.nz/parks-and-recreation/places-to-go/fiordland/places/fiordland-national-park/things-to-do/tracks/milford-foreshore-walk/')]);
guide('uluru','乌鲁鲁 · 山脚环步道','沿岩体基部巡看，经过穆蒂朱鲁水潭一带和马拉步道附近的岩壁。',
  [stop('马拉步道口'),stop('山脚环道'),stop('库尼亚步道岔口',undefined,'水潭在支线上'),stop('山脚西侧')],
  '巨岩表面各处的裂隙、冲沟与岩洞让同一块砂岩显出不同形态。下雨时水沿岩壁汇入山脚水潭，成为干旱地区的重要水源。',
  '1985年，公园土地归还 Aṉangu 传统所有者，并与公园管理机构共同管理。2019年停止登岩，来访者从山脚理解这处圣地。',
  'Tjukurpa 联系着 Aṉangu 的法律、知识、祖先与土地。环线经过的部分区域有特定文化意义，相关故事与摄影范围由传统所有者说明。',
  [source('山脚环道 · 澳大利亚国家公园','https://uluru.gov.au/things-do/activities/walks/uluru-walks/uluru-base-walk/'),source('乌鲁鲁登岩关闭的历史 · Parks Australia','https://uluru.gov.au/discover/history/uluru-climb-closure/')]);
guide('taveuni','塔韦乌尼 · 塔沃罗雨林瀑布','由布马公园访客中心先到第一处瀑布，再循林径寻找更高的两级瀑布。',
  [stop('布马访客中心'),stop('第一瀑布'),stop('第二瀑布'),stop('第三瀑布')],
  '塔沃罗瀑布位于厚密海岸森林中。第一处水池离入口较近，后两段沿山林继续抬升，河流反复从岩台上跌落。',
  '布马国家遗产公园保护岛上大面积森林。将瀑布开放为村落管理的自然游览地，为保护森林提供了与砍伐不同的收入来源。',
  '当地村庄参与保护和接待，瀑布步道因此也是社区土地的一部分。Fiji Tourism 使用 Tavoro 与 Bouma 两种名字指称这组瀑布。',
  [source('布马瀑布与社区 · 斐济旅游局','https://www.fiji.travel/places-to-go/taveuni-island/places/bouma-falls')]);
guide('antarctic-peninsula','南极半岛近岸 · 昂韦尔岛','以帕尔默站附近海岸为地区参照，从裸岩海湾看冰舌与海面浮冰。',
  [stop('昂韦尔岛海岸'),stop('亚瑟港海湾'),stop('冰川前缘',undefined,'地区观察')],
  '昂韦尔岛在南极半岛以西，冰川覆盖大部分陆地。裸露岩岸、浮冰和冰川前缘是三种不同的表面，随着季节出现的位置也会变化。',
  '美国帕尔默站在1968年启用，为海洋生态和南极近岸研究提供长期观测点。岛上地点以科研站和海湾为参照。',
  '这里的当代人类活动主要体现为科研合作和海上补给。长期重复观测同一片水域，使浮游生物、磷虾与企鹅之间的关系能跨年比较。',
  [source('帕尔默站与昂韦尔岛 · 美国国家科学基金会','https://www.nsf.gov/od/opp/ail/palmer-station')],'observation');
guide('svalbard','朗伊尔城 · 煤矿谷地','从峡湾边的城镇向朗伊尔谷内望，看旧索道、工人居住区与谷头山地。',
  [stop('朗伊尔城'),stop('旧运煤索道'),stop('新城矿工居住区')],
  '朗伊尔城位于斯匹次卑尔根岛的峡湾谷地。开阔谷底保留碎石河道，两侧层状山坡在极夜和极昼呈现完全不同的光线。',
  '城镇以二十世纪初经营煤矿的 John Munro Longyear 命名。Nybyen 是矿业时代兴建的居住区，山坡上的索道支架也保留了运煤线路的痕迹。',
  '煤矿带来来自不同地区的工人，后来科研、教育与旅游又进入这座小城。极昼与极夜使季节对当地生活的影响格外直观。',
  [source('朗伊尔城的地方历史 · Visit Svalbard','https://en.visitsvalbard.com/visitor-information/destinations/longyearbyen')],'observation');
guide('slufter-dunes','斯吕夫特 · 潮汐沙丘步径','从堤上观景点下到盐沼边缘，沿允许步行的南侧区域绕行。',
  [stop('堤顶观景点'),stop('盐沼步径'),stop('潮沟边缘'),stop('观景点',undefined,'环线返回')],
  '海水经沙丘缺口进入谷地，潮沟会随着涨落潮改变宽度。盐生植物和海鸟沿高度略有不同的湿地分布。',
  '1855年建堤后，人们多次尝试封闭海水入口，最终留下了与北海相通的缺口。今天看到的盐沼正是人造堤与潮汐共同塑造的景观。',
  '岛上居民曾希望围垦土地，如今把这里作为鸟类繁殖与栖息地管理。访客可进入南部步径，北部有更严格的生态保护范围。',
  [source('斯吕夫特历史与通行范围 · 特塞尔岛旅游局','https://www.texel.net/en/about-texel/explore-the-countryside/nature-reserves/de-slufter/')]);
export const uplandGuides = Object.freeze(places);
