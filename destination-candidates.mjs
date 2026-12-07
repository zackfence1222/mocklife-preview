// Read-only import of the 2026-11-04 destination research workbook.
// Research suggestions are provenance, never active gameplay requirements.
const deepFreeze=value=>{if(value&&typeof value==='object'){for(const child of Object.values(value))deepFreeze(child);Object.freeze(value);}return value;};
export const DESTINATION_RESEARCH_SOURCE=deepFreeze({
  "file": "MockLife_全球地点候选.xlsx",
  "sha256": "2499c24a17adf755c34df109c673863b7b67d4780f5288453f596d16dbae2ce1",
  "researchedAt": "2026-11-04",
  "sheets": [
    {
      "name": "使用说明",
      "rows": 12
    },
    {
      "name": "地点清单",
      "rows": 71
    }
  ],
  "candidateCount": 70,
  "originalMissingCoordinateCount": 17,
  "scope": "地球点位与地点预览；不注册实际路线、挑战、技能、天气或现实准入"
});
export const DESTINATION_CANDIDATES=deepFreeze([
  {
    "id": "everest-southeast-ridge",
    "sheet": "地点清单",
    "row": 2,
    "category": "登山",
    "name": "珠峰南坡 Southeast Ridge",
    "englishName": "Everest Southeast Ridge",
    "countryName": "尼泊尔/中国（峰顶边界；路线从尼泊尔侧）",
    "countryCodes": [
      "NP",
      "CN"
    ],
    "originalCoordinates": {
      "lat": 27.9881,
      "lon": 86.925,
      "scope": "summit"
    },
    "geographicNote": "峰顶 27.9881, 86.9250；非大本营坐标",
    "proposal": "昆布冰瀑梯桥、洛子壁、南坳换氧、夜间风口与返程；体验5–10分钟压缩",
    "environmentProposal": "气温；风；坡度；海拔；地表状态",
    "bodyProposal": "耐力；力量；平衡；耐寒",
    "skillProposal": "登山；冰雪攀登",
    "equipmentProposal": "登山靴；保温层；背包",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：高海拔经历、冰镐和固定绳能力；准备足量供氧。",
    "seasonNote": "游戏设定：高海拔/固定绳/冰镐熟练；春季窗口为常见方案，逐年核",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "mountain",
    "nearbyCatalogNote": "珠穆朗玛峰 (everest, 约0.0km, playable)",
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.spcc.org.np/index.php/our-engagement/khumbu-icefall-route-construction",
      "https://dash.explorenepal.org/himalayan-peaks/mount-everest"
    ],
    "coordinateSourceUrls": [
      "https://dash.explorenepal.org/himalayan-peaks/mount-everest"
    ],
    "verificationNote": "坐标是珠峰峰顶（来源Explore Nepal），不是尼泊尔南坡起点；路线及国家边界另建。"
  },
  {
    "id": "kilimanjaro-machame",
    "sheet": "地点清单",
    "row": 3,
    "category": "登山",
    "name": "乞力马扎罗 Machame",
    "englishName": "Kilimanjaro Machame Route",
    "countryName": "坦桑尼亚",
    "countryCodes": [
      "TZ"
    ],
    "originalCoordinates": null,
    "geographicNote": "基利马扎罗山顶；坐标待核",
    "proposal": "热带雨林→荒原→高山荒漠→碎石夜登；水分/高反适应与节奏",
    "environmentProposal": "气温；风；坡度；海拔；地表状态",
    "bodyProposal": "耐力；力量；平衡；耐寒",
    "skillProposal": "登山；冰雪攀登",
    "equipmentProposal": "登山靴；保温层；背包",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：中等级耐力与长途步行经历。",
    "seasonNote": "草案：中高耐力、高海拔适应；季节待核",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "mountain",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.tanzaniaparks.go.tz/kilimanjaro/visitor-guide"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。"
  },
  {
    "id": "aconcagua-normal",
    "sheet": "地点清单",
    "row": 4,
    "category": "登山",
    "name": "阿空加瓜 Normal Route",
    "englishName": "Aconcagua Normal Route",
    "countryName": "阿根廷",
    "countryCodes": [
      "AR"
    ],
    "originalCoordinates": {
      "lat": -32.81111,
      "lon": -69.94222,
      "scope": "trailhead"
    },
    "geographicNote": "Horcones路线入口 **-32.81111, -69.94222**，是入口而非峰顶，来自UIAA度分秒换算",
    "proposal": "砾石河谷、Plaza de Mulas、风寒和适应节奏；无技术攀岩不等于低风险",
    "environmentProposal": "气温；风；坡度；海拔；地表状态",
    "bodyProposal": "耐力；力量；平衡；耐寒",
    "skillProposal": "登山；冰雪攀登",
    "equipmentProposal": "登山靴；保温层；背包",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：高海拔经历、较强耐力与抗寒。",
    "seasonNote": "草案：高耐力/高海拔；实际许可与季节另核",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "mountain",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.theuiaa.org/mountain-medicine/aconcagua/"
    ],
    "coordinateSourceUrls": [
      "https://www.theuiaa.org/mountain-medicine/aconcagua/"
    ],
    "verificationNote": "坐标是UIAA Horcones入口度分秒换算，非峰顶；具体经纬需复核。"
  },
  {
    "id": "denali-west-buttress",
    "sheet": "地点清单",
    "row": 5,
    "category": "登山",
    "name": "德纳利 West Buttress",
    "englishName": "Denali West Buttress",
    "countryName": "美国阿拉斯加",
    "countryCodes": [
      "US"
    ],
    "originalCoordinates": {
      "lat": 63.06917,
      "lon": -151.00639,
      "scope": "summit_approx"
    },
    "geographicNote": "目标德纳利峰，锚点待核",
    "proposal": "冰川绳队、雪橇负重、裂隙与严寒、风暴窗口",
    "environmentProposal": "气温；风；坡度；海拔；地表状态",
    "bodyProposal": "耐力；力量；平衡；耐寒",
    "skillProposal": "登山；冰雪攀登",
    "equipmentProposal": "登山靴；保温层；背包",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：严寒生存、冰川绳队和较强负重。",
    "seasonNote": "待核实",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "mountain",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://home.nps.gov/dena/planyourvisit/expeditionplanning.htm",
      "https://en.wikipedia.org/wiki/List_of_extreme_points_of_the_United_States"
    ],
    "coordinateSourceUrls": [
      "https://en.wikipedia.org/wiki/List_of_extreme_points_of_the_United_States"
    ],
    "verificationNote": "德纳利峰顶参考点，非西扶壁的冰川起点。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "mont-blanc-gouter",
    "sheet": "地点清单",
    "row": 6,
    "category": "登山",
    "name": "勃朗峰 Goûter 普通线",
    "englishName": "Mont Blanc Gouter Route",
    "countryName": "法国/意大利（路线法国侧）",
    "countryCodes": [
      "FR",
      "IT"
    ],
    "originalCoordinates": {
      "lat": 45.83278,
      "lon": 6.865,
      "scope": "summit_approx"
    },
    "geographicNote": "峰顶/路线锚点待核",
    "proposal": "落石风险区、山屋、冰雪脊线；窗口和节奏管理",
    "environmentProposal": "气温；风；坡度；海拔；地表状态",
    "bodyProposal": "耐力；力量；平衡；耐寒",
    "skillProposal": "登山；冰雪攀登",
    "equipmentProposal": "登山靴；保温层；背包",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：冰雪攀登、冰川行进和路线判断。",
    "seasonNote": "待核实",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "mountain",
    "nearbyCatalogNote": "霞慕尼 · 阿尔卑斯谷地 (chamonix, 约10.1km, concept)",
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.chamonix.com/activites/courses-d-alpinisme/ascension-du-mont-blanc",
      "https://en.wikipedia.org/wiki/Mont_Blanc"
    ],
    "coordinateSourceUrls": [
      "https://en.wikipedia.org/wiki/Mont_Blanc"
    ],
    "verificationNote": "峰顶参考点，非Goûter线路起点；法意边界争议需按项目口径处理。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "fuji-yoshida",
    "sheet": "地点清单",
    "row": 7,
    "category": "登山",
    "name": "富士山 Yoshida 吉田线",
    "englishName": "Mount Fuji Yoshida Trail",
    "countryName": "日本",
    "countryCodes": [
      "JP"
    ],
    "originalCoordinates": {
      "lat": 35.360556,
      "lon": 138.727222,
      "scope": "summit_provisional"
    },
    "geographicNote": "剑峰锚点约 **35.360556, 138.727222**，应复核；非吉田五合目",
    "proposal": "火山碎石坡、山屋、高度适应、夜登迎日出；适合低门槛入门",
    "environmentProposal": "气温；风；坡度；海拔；地表状态",
    "bodyProposal": "耐力；力量；平衡；耐寒",
    "skillProposal": "登山；冰雪攀登",
    "equipmentProposal": "登山靴；保温层；背包",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：新手可尝试；保暖与基础耐力影响表现。",
    "seasonNote": "通常7–9月开放期；当年日期/通行政策以官方为准",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "官方登山开放期和通行规定按当年公告确认。",
    "suggestedKind": "mountain",
    "nearbyCatalogNote": "富士山 · 火山步道 (fuji, 约0.0km, concept)",
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.fujisan-climb.jp/en/comparison-of-routes/",
      "https://whatstaller.com/objects/mount-fuji"
    ],
    "coordinateSourceUrls": [
      "https://whatstaller.com/objects/mount-fuji"
    ],
    "verificationNote": "坐标为第三方引用的剑峰近似值，非吉田线起点；上生产前需用日本官方坐标核验。"
  },
  {
    "id": "cotopaxi-north-normal",
    "sheet": "地点清单",
    "row": 8,
    "category": "登山",
    "name": "科托帕希火山北坡常规线",
    "englishName": "Cotopaxi North Normal Route",
    "countryName": "厄瓜多尔",
    "countryCodes": [
      "EC"
    ],
    "originalCoordinates": {
      "lat": -0.677,
      "lon": -78.436,
      "scope": "volcano_approx"
    },
    "geographicNote": "火山峰顶待核",
    "proposal": "冰川裂隙、火山锥冰雪、昼夜冷热和风；夜登冰川",
    "environmentProposal": "气温；风；坡度；海拔；地表状态",
    "bodyProposal": "耐力；力量；平衡；耐寒",
    "skillProposal": "登山；冰雪攀登",
    "equipmentProposal": "登山靴；保温层；背包",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：高海拔、冰镐与冰川绳队。",
    "seasonNote": "待核实",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "mountain",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.andeshandbook.org/details/general/275",
      "https://volcano.si.edu/volcano.cfm?lang=en&vn=352050"
    ],
    "coordinateSourceUrls": [
      "https://volcano.si.edu/volcano.cfm?lang=en&vn=352050"
    ],
    "verificationNote": "史密森尼火山目录位置，三位小数约百米尺度，非路线起点或精确峰顶。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "muztagh-ata-west",
    "sheet": "地点清单",
    "row": 9,
    "category": "登山",
    "name": "慕士塔格峰西坡",
    "englishName": "Muztagh Ata West Slope",
    "countryName": "中国新疆",
    "countryCodes": [
      "CN"
    ],
    "originalCoordinates": null,
    "geographicNote": "峰顶待核",
    "proposal": "高海拔雪坡、冰川裂隙与高营地，装备重量和适应；避免描述为无风险",
    "environmentProposal": "气温；风；坡度；海拔；地表状态",
    "bodyProposal": "耐力；力量；平衡；耐寒",
    "skillProposal": "登山；冰雪攀登",
    "equipmentProposal": "登山靴；保温层；背包",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：高海拔经历、抗寒与冰川行进。",
    "seasonNote": "草案：7000米经历/冰川；登山许可、路线与季节另核",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "mountain",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.chinamountaineering.org/peaks/muztagh-ata/history/",
      "https://www.cxma.org.cn/field-guides/muztagh-ata"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。"
  },
  {
    "id": "huayna-potosi-normal",
    "sheet": "地点清单",
    "row": 10,
    "category": "登山",
    "name": "瓦伊纳波托西 Normal Route",
    "englishName": "Huayna Potosi Normal Route",
    "countryName": "玻利维亚",
    "countryCodes": [
      "BO"
    ],
    "originalCoordinates": null,
    "geographicNote": "峰顶待核",
    "proposal": "冰川行进、陡雪坡和扎营，约6000米级进阶",
    "environmentProposal": "气温；风；坡度；海拔；地表状态",
    "bodyProposal": "耐力；力量；平衡；耐寒",
    "skillProposal": "登山；冰雪攀登",
    "equipmentProposal": "登山靴；保温层；背包",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：高海拔徒步经历和基础冰雪技术。",
    "seasonNote": "草案：冰雪技术/高海拔；季节与资质另核",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "mountain",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.andeshandbook.org/montanismo/ruta/252/normal"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。"
  },
  {
    "id": "ojos-del-salado-normal",
    "sheet": "地点清单",
    "row": 11,
    "category": "登山",
    "name": "奥霍斯德尔萨拉多 Normal Route",
    "englishName": "Ojos del Salado Normal Route",
    "countryName": "阿根廷/智利（路线智利侧）",
    "countryCodes": [
      "CL",
      "AR"
    ],
    "originalCoordinates": {
      "lat": -27.109,
      "lon": -68.541,
      "scope": "volcano_approx"
    },
    "geographicNote": "峰顶待核",
    "proposal": "高海拔火山、干冷缺水、稀薄空气，远程营地与节水；别把所有高山都做成冰墙",
    "environmentProposal": "气温；风；坡度；海拔；地表状态",
    "bodyProposal": "耐力；力量；平衡；耐寒",
    "skillProposal": "登山；冰雪攀登",
    "equipmentProposal": "登山靴；保温层；背包",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：高海拔、耐力和荒漠补给经验。",
    "seasonNote": "待核实",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "mountain",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.andeshandbook.org/details/general/8",
      "https://volcano.si.edu/volcano.cfm?lang=en&vn=355130"
    ],
    "coordinateSourceUrls": [
      "https://volcano.si.edu/volcano.cfm?lang=en&vn=355130"
    ],
    "verificationNote": "史密森尼火山目录位置，非Normal Route起点。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "milford-track",
    "sheet": "地点清单",
    "row": 12,
    "category": "徒步",
    "name": "Milford Track 米尔福德步道",
    "englishName": "Milford Track",
    "countryName": "新西兰",
    "countryCodes": [
      "NZ"
    ],
    "originalCoordinates": {
      "lat": -44.80194,
      "lon": 167.76611,
      "scope": "route_waypoint_approx"
    },
    "geographicNote": "从Lake Te Anau北端至Sandfly Point；路线锚点待核",
    "proposal": "雨林、瀑布、山口、浮桥；雨季溪流涨水/桥况与多日补给",
    "environmentProposal": "温度；降雨；风；坡度；路面湿滑",
    "bodyProposal": "耐力；平衡；负重",
    "skillProposal": "徒步；路线判断",
    "equipmentProposal": "徒步鞋；背包；雨衣",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：基础徒步与连续行走能力。",
    "seasonNote": "DOC说明 Great Walk季大致11–4月，山屋/船需按当季预约",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "DOC称Great Walk季山屋与交通须预约；每年具体规则核实。",
    "suggestedKind": "wilderness（建议，需人工确认）",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.doc.govt.nz/milfordtrack",
      "https://en.wikipedia.org/wiki/McKinnon_Pass"
    ],
    "coordinateSourceUrls": [
      "https://en.wikipedia.org/wiki/McKinnon_Pass"
    ],
    "verificationNote": "麦金农山口作为路线中间锚点，不是路线起点或终点。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "tongariro-crossing",
    "sheet": "地点清单",
    "row": 13,
    "category": "徒步",
    "name": "Tongariro Alpine Crossing 汤加里罗穿越",
    "englishName": "Tongariro Alpine Crossing",
    "countryName": "新西兰",
    "countryCodes": [
      "NZ"
    ],
    "originalCoordinates": null,
    "geographicNote": "火山穿越线；锚点待核",
    "proposal": "火山口、彩色湖、碎石下坡；风向、火山风险预警与路线保持",
    "environmentProposal": "温度；降雨；风；坡度；路面湿滑",
    "bodyProposal": "耐力；平衡；负重",
    "skillProposal": "徒步；路线判断",
    "equipmentProposal": "徒步鞋；背包；雨衣",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：徒步入门；冬季变体增加冰雪技能要求。",
    "seasonNote": "DOC列20.2km单程；5–10月冬季需高山技能",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "wilderness（建议，需人工确认）",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.doc.govt.nz/parks-and-recreation/places-to-go/central-north-island/places/tongariro-national-park/things-to-do/tracks/tongariro-alpine-crossing/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。"
  },
  {
    "id": "torres-del-paine-w",
    "sheet": "地点清单",
    "row": 14,
    "category": "徒步",
    "name": "Torres del Paine W 百内W线",
    "englishName": "Torres del Paine W Trek",
    "countryName": "智利",
    "countryCodes": [
      "CL"
    ],
    "originalCoordinates": null,
    "geographicNote": "国家公园内多日线路，非单一塔峰坐标",
    "proposal": "雪山、湖、冰川、风口与山屋；强风/营地安排",
    "environmentProposal": "温度；降雨；风；坡度；路面湿滑",
    "bodyProposal": "耐力；平衡；负重",
    "skillProposal": "徒步；路线判断",
    "equipmentProposal": "徒步鞋；背包；雨衣",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：多日徒步、负重与风中行走。",
    "seasonNote": "季节和开放/是否需向导因年变化，查CONAF",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "wilderness（建议，需人工确认）",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.conaf.cl/parque_nacionales/parque-nacional-torres-del-paine/",
      "https://torresdelpaine.com/en/programs/trekking-programs/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。"
  },
  {
    "id": "inca-trail-intipunku",
    "sheet": "地点清单",
    "row": 15,
    "category": "徒步",
    "name": "Inca Trail 印加古道至太阳门",
    "englishName": "Inca Trail to Intipunku",
    "countryName": "秘鲁",
    "countryCodes": [
      "PE"
    ],
    "originalCoordinates": null,
    "geographicNote": "马丘比丘周边线路；非遗址点代替整线",
    "proposal": "台阶与遗迹、雾中太阳门、海拔上升；耐力、休息与探索观察",
    "environmentProposal": "温度；降雨；风；坡度；路面湿滑",
    "bodyProposal": "耐力；平衡；负重",
    "skillProposal": "徒步；路线判断",
    "equipmentProposal": "徒步鞋；背包；雨衣",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：徒步与一定高海拔适应。",
    "seasonNote": "现实配额、向导及关闭月份需以最新规定核",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "wilderness（建议，需人工确认）",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.peru.travel/es/inspirate/intipunku-la-entrada-principal-a-machupicchu-en-la-epoca-inca"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。"
  },
  {
    "id": "tour-du-mont-blanc",
    "sheet": "地点清单",
    "row": 16,
    "category": "徒步",
    "name": "Tour du Mont Blanc 环勃朗峰",
    "englishName": "Tour du Mont Blanc",
    "countryName": "法国/意大利/瑞士",
    "countryCodes": [
      "FR",
      "IT",
      "CH"
    ],
    "originalCoordinates": null,
    "geographicNote": "约170km环线，不可用一个点代表全线",
    "proposal": "冰川观景、山口、草甸、边境山村与天气切换",
    "environmentProposal": "温度；降雨；风；坡度；路面湿滑",
    "bodyProposal": "耐力；平衡；负重",
    "skillProposal": "徒步；路线判断",
    "equipmentProposal": "徒步鞋；背包；雨衣",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：多日徒步与山路体能。",
    "seasonNote": "游戏建议夏季无雪窗口；现实各山口开放另核",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "wilderness（建议，需人工确认）",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www2.montourdumontblanc.com/en/home"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。"
  },
  {
    "id": "west-coast-trail",
    "sheet": "地点清单",
    "row": 17,
    "category": "徒步",
    "name": "West Coast Trail 西海岸步道",
    "englishName": "West Coast Trail",
    "countryName": "加拿大",
    "countryCodes": [
      "CA"
    ],
    "originalCoordinates": {
      "lat": 48.792879,
      "lon": -125.115281,
      "scope": "trailhead_provisional"
    },
    "geographicNote": "温哥华岛Pachena Bay—Gordon River；两端坐标待核",
    "proposal": "海岸潮汐择路、长梯、泥泞和缆车；同时规划速度、补给",
    "environmentProposal": "温度；降雨；风；坡度；路面湿滑",
    "bodyProposal": "耐力；平衡；负重",
    "skillProposal": "徒步；路线判断",
    "equipmentProposal": "徒步鞋；背包；雨衣",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：多日负重、梯子与潮汐路径判断。",
    "seasonNote": "加拿大公园通常5–9月开放并预约；需查看每年最新消息",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "Parks Canada说明过夜季需预约，按当年政策和实际开放查询。",
    "suggestedKind": "wilderness（建议，需人工确认）",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.parks.canada.ca/pn-np/bc/pacificrim/activ/sco-wct",
      "https://www.outdoorvancouver.ca/west-coast-trail-hike/"
    ],
    "coordinateSourceUrls": [
      "https://www.outdoorvancouver.ca/west-coast-trail-hike/"
    ],
    "verificationNote": "Pachena Bay北入口第三方坐标，非整条路线；实地/官方地图需复核。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "angels-landing",
    "sheet": "地点清单",
    "row": 18,
    "category": "徒步",
    "name": "Angels Landing 天使降临",
    "englishName": "Angels Landing",
    "countryName": "美国犹他州",
    "countryCodes": [
      "US"
    ],
    "originalCoordinates": null,
    "geographicNote": "锡安国家公园山脊；锚点待核",
    "proposal": "沙岩窄脊、铁链、会车让行；短时专注平衡和暴露感",
    "environmentProposal": "温度；降雨；风；坡度；路面湿滑",
    "bodyProposal": "耐力；平衡；负重",
    "skillProposal": "徒步；路线判断",
    "equipmentProposal": "徒步鞋；背包；雨衣",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：基础徒步、平衡和暴露环境稳定。",
    "seasonNote": "待核实",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "NPS说明自Scout Lookout继续走Angels Landing链段需要许可。",
    "suggestedKind": "wilderness（建议，需人工确认）",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.nps.gov/thingstodo/hike-angels-landing.htm"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。"
  },
  {
    "id": "laugavegur",
    "sheet": "地点清单",
    "row": 19,
    "category": "徒步",
    "name": "Laugavegur 劳格维古尔步道",
    "englishName": "Laugavegur Trail",
    "countryName": "冰岛",
    "countryCodes": [
      "IS"
    ],
    "originalCoordinates": {
      "lat": 63.9909,
      "lon": -19.0612,
      "scope": "trailhead_approx"
    },
    "geographicNote": "Landmannalaugar—Þórsmörk；两端坐标待核",
    "proposal": "彩色山、黑曜石、蒸汽地热与裸地；强风、降雨、过溪",
    "environmentProposal": "温度；降雨；风；坡度；路面湿滑",
    "bodyProposal": "耐力；平衡；负重",
    "skillProposal": "徒步；路线判断",
    "equipmentProposal": "徒步鞋；背包；雨衣",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：多日徒步、保暖和雨中行走。",
    "seasonNote": "山屋运营/季节待核；冬季另为高难模式",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "wilderness（建议，需人工确认）",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.fi.is/en/hiking-trails/trails/laugavegur",
      "https://www.laugavegshlaup.is/en/gps-track"
    ],
    "coordinateSourceUrls": [
      "https://www.laugavegshlaup.is/en/gps-track"
    ],
    "verificationNote": "赛事组织方Landmannalaugar参考点，非整条路线；与其他来源有约百米差异。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "tasmania-overland",
    "sheet": "地点清单",
    "row": 20,
    "category": "徒步",
    "name": "Overland Track 陆上步道",
    "englishName": "Overland Track",
    "countryName": "澳大利亚塔斯马尼亚",
    "countryCodes": [
      "AU"
    ],
    "originalCoordinates": null,
    "geographicNote": "摇篮山—圣克莱尔湖；两端待核",
    "proposal": "草甸、湖、木栈道、泥湿及山地多变天气；携带和休息",
    "environmentProposal": "温度；降雨；风；坡度；路面湿滑",
    "bodyProposal": "耐力；平衡；负重",
    "skillProposal": "徒步；路线判断",
    "equipmentProposal": "徒步鞋；背包；雨衣",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：连续徒步与负重。",
    "seasonNote": "需要按当地季节、预订政策确认",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "wilderness（建议，需人工确认）",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://parks.tas.gov.au/explore-our-parks/cradle-mountain/overland-track/overland-track-plan-your-trip",
      "https://parks.tas.gov.au/explore-our-parks/cradle-mountain/overland-track"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。"
  },
  {
    "id": "west-highland-way",
    "sheet": "地点清单",
    "row": 21,
    "category": "徒步",
    "name": "West Highland Way 西高地之路",
    "englishName": "West Highland Way",
    "countryName": "英国苏格兰",
    "countryCodes": [
      "GB"
    ],
    "originalCoordinates": null,
    "geographicNote": "Milngavie—Fort William 154km，端点待核",
    "proposal": "湖岸、林地、高地雨雾与村镇补给；长途节奏和风景摄影",
    "environmentProposal": "温度；降雨；风；坡度；路面湿滑",
    "bodyProposal": "耐力；平衡；负重",
    "skillProposal": "徒步；路线判断",
    "equipmentProposal": "徒步鞋；背包；雨衣",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：徒步入门；强度随所选路段变化。",
    "seasonNote": "待核实",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "wilderness（建议，需人工确认）",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.westhighlandway.org/the-route/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。"
  },
  {
    "id": "belize-great-blue-hole",
    "sheet": "地点清单",
    "row": 22,
    "category": "潜水",
    "name": "Great Blue Hole 大蓝洞",
    "englishName": "Great Blue Hole",
    "countryName": "伯利兹 Lighthouse Reef",
    "countryCodes": [
      "BZ"
    ],
    "originalCoordinates": {
      "lat": 17.31528,
      "lon": -87.53444,
      "scope": "dive_site_approx"
    },
    "geographicNote": "海上环礁蓝洞；点位待核",
    "proposal": "下潜检查、下降速度、气量、环礁礁壁和深蓝光线",
    "environmentProposal": "水温；水深；海流；能见度；光照",
    "bodyProposal": "耐寒；耐力",
    "skillProposal": "游泳；中性浮力；潜水",
    "equipmentProposal": "面镜；脚蹼；水肺或浮潜装备",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：水肺进阶、深潜经验和气量规划。",
    "seasonNote": "水肺进阶/深潜训练；避免将最大深度当固定游玩目标；季节待核",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "diving",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.padi.com/dive-site/belize/the-great-blue-hole/",
      "https://en.wikipedia.org/wiki/Great_Blue_Hole"
    ],
    "coordinateSourceUrls": [
      "https://en.wikipedia.org/wiki/Great_Blue_Hole"
    ],
    "verificationNote": "蓝洞地理中心的百科锚点，不是船只入水点。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。 部分来源经度相差数公里，使用前以官方水域数据复核。"
  },
  {
    "id": "palau-blue-corner",
    "sheet": "地点清单",
    "row": 23,
    "category": "潜水",
    "name": "Blue Corner 蓝角",
    "englishName": "Blue Corner",
    "countryName": "帕劳 Ngemelis附近",
    "countryCodes": [
      "PW"
    ],
    "originalCoordinates": {
      "lat": 7.13361,
      "lon": 134.22028,
      "scope": "dive_site_provisional"
    },
    "geographicNote": "岛礁外缘；点位待核",
    "proposal": "观察海流再选择路线、稳定位置、远距离观察鲨群",
    "environmentProposal": "水温；水深；海流；能见度；光照",
    "bodyProposal": "耐寒；耐力",
    "skillProposal": "游泳；中性浮力；潜水",
    "equipmentProposal": "面镜；脚蹼；水肺或浮潜装备",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：水肺进阶、漂流潜水与浮力控制。",
    "seasonNote": "待核实",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "diving",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://blog.padi.com/best-dive-sites-palau/",
      "https://en.wikipedia.org/wiki/Blue_Corner"
    ],
    "coordinateSourceUrls": [
      "https://en.wikipedia.org/wiki/Blue_Corner"
    ],
    "verificationNote": "百科锚点，潜点/入水点随洋流与运营商变化，地图上线前核对。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "richelieu-rock",
    "sheet": "地点清单",
    "row": 24,
    "category": "潜水",
    "name": "Richelieu Rock 石龙岗",
    "englishName": "Richelieu Rock",
    "countryName": "泰国安达曼海",
    "countryCodes": [
      "TH"
    ],
    "originalCoordinates": {
      "lat": 9.36333,
      "lon": 98.02194,
      "scope": "dive_site_approx"
    },
    "geographicNote": "海中礁石；点位待核",
    "proposal": "绕礁观察、流场遮蔽、海洋生物摄影",
    "environmentProposal": "水温；水深；海流；能见度；光照",
    "bodyProposal": "耐寒；耐力",
    "skillProposal": "游泳；中性浮力；潜水",
    "equipmentProposal": "面镜；脚蹼；水肺或浮潜装备",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：水肺基础；强流环境需更高熟练度。",
    "seasonNote": "OW/AOW由当日流况和路线决定；开放季以公园最新公告为准",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "diving",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.padi.com/dive-site/thailand/richelieu-rock-2/",
      "https://en.wikipedia.org/wiki/Surin_Islands"
    ],
    "coordinateSourceUrls": [
      "https://en.wikipedia.org/wiki/Surin_Islands"
    ],
    "verificationNote": "礁石参考点；另有第三方来源9.36510,98.02220，约数百米出入，须现场/官方确认。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "nusa-penida-manta-point",
    "sheet": "地点清单",
    "row": 25,
    "category": "潜水",
    "name": "Manta Point 曼塔角",
    "englishName": "Manta Point Nusa Penida",
    "countryName": "印度尼西亚佩尼达岛",
    "countryCodes": [
      "ID"
    ],
    "originalCoordinates": {
      "lat": -8.7986,
      "lon": 115.5275,
      "scope": "dive_site_provisional"
    },
    "geographicNote": "点位非佩尼达岛中心；待核",
    "proposal": "海况入水、保持距离等待蝠鲼、控制姿态和不接触生物",
    "environmentProposal": "水温；水深；海流；能见度；光照",
    "bodyProposal": "耐寒；耐力",
    "skillProposal": "游泳；中性浮力；潜水",
    "equipmentProposal": "面镜；脚蹼；水肺或浮潜装备",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：浮潜或水肺入门；水流与浪高单独决定难度。",
    "seasonNote": "待核实",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "diving",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.padi.com/diving-in/indonesia/nusa-penida/",
      "https://indive.io/sites/nusa-penida-lembongan/manta-point"
    ],
    "coordinateSourceUrls": [
      "https://indive.io/sites/nusa-penida-lembongan/manta-point"
    ],
    "verificationNote": "第三方潜点定位；不要与Manta Bay混淆，潜水入点和蝠鲼出现会变化。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "silfra",
    "sheet": "地点清单",
    "row": 26,
    "category": "潜水",
    "name": "Silfra 裂隙",
    "englishName": "Silfra",
    "countryName": "冰岛辛格韦德利",
    "countryCodes": [
      "IS"
    ],
    "originalCoordinates": null,
    "geographicNote": "淡水裂隙；点位待核",
    "proposal": "冷水干衣、中性浮力、岩壁间缓慢穿越与清澈视觉",
    "environmentProposal": "水温；水深；海流；能见度；光照",
    "bodyProposal": "耐寒；耐力",
    "skillProposal": "游泳；中性浮力；潜水",
    "equipmentProposal": "面镜；脚蹼；水肺或浮潜装备",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：冷水适应、干衣操作与浮力控制。",
    "seasonNote": "待核实",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "水肺/浮潜、干衣及运营方资格要求依具体服务而异，需核实。",
    "suggestedKind": "diving",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.padi.com/dive-site/iceland/silfra/",
      "https://www.dive.is/dive-sites/silfra"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "两个潜点资料给64.255,-21.123及64.25750,-21.11860，且可能指不同入水位置，未核定统一锚点，故置空；另需核对干衣及运营方要求。"
  },
  {
    "id": "ss-yongala",
    "sheet": "地点清单",
    "row": 27,
    "category": "潜水",
    "name": "SS Yongala 勇加拉号",
    "englishName": "SS Yongala",
    "countryName": "澳大利亚昆士兰",
    "countryCodes": [
      "AU"
    ],
    "originalCoordinates": {
      "lat": -19.30444,
      "lon": 147.62528,
      "scope": "wreck_approx"
    },
    "geographicNote": "沉船；点位待核",
    "proposal": "沿沉船外围观察、洋流气耗与鱼群摄影",
    "environmentProposal": "水温；水深；海流；能见度；光照",
    "bodyProposal": "耐寒；耐力",
    "skillProposal": "游泳；中性浮力；潜水",
    "equipmentProposal": "面镜；脚蹼；水肺或浮潜装备",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：水肺进阶、海流和深度适应。",
    "seasonNote": "待核实",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "diving",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.yongaladive.com.au/ss-yongala",
      "https://www.padi.com/dive-center/australia/yongala-dive/",
      "https://en.wikipedia.org/wiki/SS_Yongala"
    ],
    "coordinateSourceUrls": [
      "https://en.wikipedia.org/wiki/SS_Yongala"
    ],
    "verificationNote": "沉船锚点；地图站点与其他来源的纬度相差约300米，须核验精确范围，非船只系泊点。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "ss-thistlegorm",
    "sheet": "地点清单",
    "row": 28,
    "category": "潜水",
    "name": "SS Thistlegorm 蒂斯特戈姆号",
    "englishName": "SS Thistlegorm",
    "countryName": "埃及红海",
    "countryCodes": [
      "EG"
    ],
    "originalCoordinates": null,
    "geographicNote": "WWII沉船；点位待核",
    "proposal": "下潜到沉船外侧、辨识物件、回程耗气与海流",
    "environmentProposal": "水温；水深；海流；能见度；光照",
    "bodyProposal": "耐寒；耐力",
    "skillProposal": "游泳；中性浮力；潜水",
    "equipmentProposal": "面镜；脚蹼；水肺或浮潜装备",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：进阶水肺与沉船外围观察技能。",
    "seasonNote": "待核实",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "diving",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.padi.com/dive-site/egypt/thistlegorm-wreck/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。"
  },
  {
    "id": "gordon-rocks",
    "sheet": "地点清单",
    "row": 29,
    "category": "潜水",
    "name": "Gordon Rocks 戈登礁",
    "englishName": "Gordon Rocks",
    "countryName": "厄瓜多尔加拉帕戈斯",
    "countryCodes": [
      "EC"
    ],
    "originalCoordinates": null,
    "geographicNote": "圣克鲁斯岛附近海中岩礁；点位待核",
    "proposal": "伴随海流避让、观察双髻鲨与耗气管理",
    "environmentProposal": "水温；水深；海流；能见度；光照",
    "bodyProposal": "耐寒；耐力",
    "skillProposal": "游泳；中性浮力；潜水",
    "equipmentProposal": "面镜；脚蹼；水肺或浮潜装备",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：水肺进阶、流潜和气量规划。",
    "seasonNote": "待核实",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "diving",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://travel.padi.com/dive-trip/galapagos/gordon-s-rocksroyi-ilil-daibing-yeohaeng-12522/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。"
  },
  {
    "id": "sipadan-barracuda-point",
    "sheet": "地点清单",
    "row": 30,
    "category": "潜水",
    "name": "Barracuda Point 梭鱼风暴点",
    "englishName": "Barracuda Point Sipadan",
    "countryName": "马来西亚诗巴丹",
    "countryCodes": [
      "MY"
    ],
    "originalCoordinates": {
      "lat": 4.12239981,
      "lon": 118.6309967,
      "scope": "dive_site_provisional"
    },
    "geographicNote": "诗巴丹岛海域；点位待核",
    "proposal": "海底落差、流向与梭鱼群远距观赏",
    "environmentProposal": "水温；水深；海流；能见度；光照",
    "bodyProposal": "耐寒；耐力",
    "skillProposal": "游泳；中性浮力；潜水",
    "equipmentProposal": "面镜；脚蹼；水肺或浮潜装备",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：水肺进阶与中性浮力。",
    "seasonNote": "待核实",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "诗巴丹潜水的实时配额/许可证和当地保护区规定需核实。",
    "suggestedKind": "diving",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://blog.padi.com/world-class-dive-sites-in-sipadan-malaysia/",
      "https://www.scubaspotadvisor.com/en/diving-spots/malaysia/maritime-zone/barracuda-point-sipadan-4891"
    ],
    "coordinateSourceUrls": [
      "https://www.scubaspotadvisor.com/en/diving-spots/malaysia/maritime-zone/barracuda-point-sipadan-4891"
    ],
    "verificationNote": "第三方潜点参考坐标，非诗巴丹岛中心；待地图/运营机构复核。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "maaya-thila",
    "sheet": "地点清单",
    "row": 31,
    "category": "潜水",
    "name": "Maaya Thila 玛雅提拉",
    "englishName": "Maaya Thila",
    "countryName": "马尔代夫北阿里环礁",
    "countryCodes": [
      "MV"
    ],
    "originalCoordinates": null,
    "geographicNote": "海底礁丘；点位待核",
    "proposal": "环绕礁丘、低光/夜潜寻找生物并管理手电和回程气量",
    "environmentProposal": "水温；水深；海流；能见度；光照",
    "bodyProposal": "耐寒；耐力",
    "skillProposal": "游泳；中性浮力；潜水",
    "equipmentProposal": "面镜；脚蹼；水肺或浮潜装备",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：基础水肺；夜间变体需要夜潜技能。",
    "seasonNote": "待核实",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "diving",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.padi.com/dive-site/maldives/maaya-thila/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "不同资料给出4.082,72.879与4.0072,72.8233等互不一致的坐标；未能确认同一礁丘，故保留null，待权威海图复核。"
  },
  {
    "id": "positano-il-san-pietro-court",
    "sheet": "地点清单",
    "row": 32,
    "category": "网球",
    "name": "Il San Pietro di Positano 海边球场",
    "englishName": "Il San Pietro di Positano Tennis Court",
    "countryName": "意大利波西塔诺",
    "countryCodes": [
      "IT"
    ],
    "originalCoordinates": {
      "lat": 40.6234,
      "lon": 14.5039,
      "scope": "hotel_approx"
    },
    "geographicNote": "岩壁与海之间的网球场；海风影响落点/高球",
    "proposal": "岩壁与海之间的网球场；海风影响落点/高球",
    "environmentProposal": "风；气温；湿度；光照；球场材质",
    "bodyProposal": "敏捷；耐力；反应；协调",
    "skillProposal": "网球；发球；击球",
    "equipmentProposal": "网球拍；网球；适用场地球鞋",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：网球基础与海风落点控制。",
    "seasonNote": "待核实（场馆营业与赛事时间变化）",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "酒店官方设施页说明该网球场仅供住客使用、需提前预约。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.ilsanpietro.com/facilities/",
      "https://www.relaischateaux.com/details/il-san-pietro-di-positano/"
    ],
    "coordinateSourceUrls": [
      "https://www.relaischateaux.com/details/il-san-pietro-di-positano/"
    ],
    "verificationNote": "酒店网络官方名录坐标，不是球场坐标，场馆内定位待核。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "capri-quisisana-court",
    "sheet": "地点清单",
    "row": 33,
    "category": "网球",
    "name": "Grand Hotel Quisisana 网球场",
    "englishName": "Grand Hotel Quisisana Tennis Court",
    "countryName": "意大利卡普里岛",
    "countryCodes": [
      "IT"
    ],
    "originalCoordinates": {
      "lat": 40.54944,
      "lon": 14.24417,
      "scope": "hotel_approx"
    },
    "geographicNote": "岛屿景观、海风与阳光；轻松对打/落点练习",
    "proposal": "岛屿景观、海风与阳光；轻松对打/落点练习",
    "environmentProposal": "风；气温；湿度；光照；球场材质",
    "bodyProposal": "敏捷；耐力；反应；协调",
    "skillProposal": "网球；发球；击球",
    "equipmentProposal": "网球拍；网球；适用场地球鞋",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：网球入门，休闲对打可低门槛。",
    "seasonNote": "待核实（场馆营业与赛事时间变化）",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "官方酒店球场网页搜索摘要显示有网球场；正文连续两次读取超时，开放范围和当前状态需复核。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.quisisana.com/en/luxury-hotel-with-spa-capri/tennis",
      "https://en.wikipedia.org/wiki/Grand_Hotel_Quisisana"
    ],
    "coordinateSourceUrls": [
      "https://en.wikipedia.org/wiki/Grand_Hotel_Quisisana"
    ],
    "verificationNote": "酒店参考坐标，非球场坐标；球场官网目前抓取超时。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。 酒店官方网球页在本次网页阅读中两次超时，但搜索索引可见内容；不可声称已完整打开核验。"
  },
  {
    "id": "monte-carlo-country-club",
    "sheet": "地点清单",
    "row": 34,
    "category": "网球",
    "name": "Monte-Carlo Country Club 中央红土",
    "englishName": "Monte-Carlo Country Club Centre Court",
    "countryName": "法国Roquebrune-Cap-Martin（摩纳哥附近）",
    "countryCodes": [
      "FR"
    ],
    "originalCoordinates": {
      "lat": 43.751667,
      "lon": 7.440728,
      "scope": "venue_approx"
    },
    "geographicNote": "地中海与山之间的红土球场；滑步与多拍",
    "proposal": "地中海与山之间的红土球场；滑步与多拍",
    "environmentProposal": "风；气温；湿度；光照；球场材质",
    "bodyProposal": "敏捷；耐力；反应；协调",
    "skillProposal": "网球；发球；击球",
    "equipmentProposal": "网球拍；网球；适用场地球鞋",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：红土滑步与网球基础。",
    "seasonNote": "待核实（场馆营业与赛事时间变化）",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://montecarlotennismasters.com/en/tournament/tournament-info/",
      "https://www.atptour.com/en/news/atp-50-locations-longform",
      "https://en.wikipedia.org/wiki/Monte_Carlo_Country_Club"
    ],
    "coordinateSourceUrls": [
      "https://en.wikipedia.org/wiki/Monte_Carlo_Country_Club"
    ],
    "verificationNote": "俱乐部范围锚点，非中心球场角点；地点在法国。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "indian-wells-stadium-1",
    "sheet": "地点清单",
    "row": 35,
    "category": "网球",
    "name": "Indian Wells Tennis Garden Stadium 1",
    "englishName": "Indian Wells Tennis Garden Stadium 1",
    "countryName": "美国加州",
    "countryCodes": [
      "US"
    ],
    "originalCoordinates": {
      "lat": 33.7240889,
      "lon": -116.3056028,
      "scope": "venue_approx"
    },
    "geographicNote": "沙漠山景、硬地、日夜光照变化；热负荷与强风",
    "proposal": "沙漠山景、硬地、日夜光照变化；热负荷与强风",
    "environmentProposal": "风；气温；湿度；光照；球场材质",
    "bodyProposal": "敏捷；耐力；反应；协调",
    "skillProposal": "网球；发球；击球",
    "equipmentProposal": "网球拍；网球；适用场地球鞋",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：硬地网球与炎热环境耐力。",
    "seasonNote": "待核实（场馆营业与赛事时间变化）",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://bnpparibasopen.com/news/reigning-champion-iga-swiatek-arrives-in-tennis-paradise",
      "https://en.wikipedia.org/wiki/Indian_Wells_Tennis_Garden"
    ],
    "coordinateSourceUrls": [
      "https://en.wikipedia.org/wiki/Indian_Wells_Tennis_Garden"
    ],
    "verificationNote": "Indian Wells Tennis Garden场馆复合体地理锚点，不宣称Stadium 1中心。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "gstaad-open-centre-court",
    "sheet": "地点清单",
    "row": 36,
    "category": "网球",
    "name": "Gstaad 瑞士公开赛中央球场",
    "englishName": "Gstaad Swiss Open Centre Court",
    "countryName": "瑞士格施塔德",
    "countryCodes": [
      "CH"
    ],
    "originalCoordinates": null,
    "geographicNote": "阿尔卑斯山谷红土场；海拔/天气作为游戏变量",
    "proposal": "阿尔卑斯山谷红土场；海拔/天气作为游戏变量",
    "environmentProposal": "风；气温；湿度；光照；球场材质",
    "bodyProposal": "敏捷；耐力；反应；协调",
    "skillProposal": "网球；发球；击球",
    "equipmentProposal": "网球拍；网球；适用场地球鞋",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：红土网球基础，按对手难度分级。",
    "seasonNote": "待核实（场馆营业与赛事时间变化）",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "赛事方确认Gstaad网球赛事；具体场地公众开放范围未核实。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://swissopengstaad.ch/tournament/about-the-tournament/?lang=en",
      "https://www.atptour.com/En/Tournaments/Gstaad/314/Overview"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。 ATP页面403；赛事方介绍可读并确认Gstaad赛事，具体场馆几何及公众开放仍待核。"
  },
  {
    "id": "kitzbuhel-open-centre-court",
    "sheet": "地点清单",
    "row": 37,
    "category": "网球",
    "name": "Kitzbühel Generali Open中央球场",
    "englishName": "Kitzbuhel Generali Open Centre Court",
    "countryName": "奥地利基茨比厄尔",
    "countryCodes": [
      "AT"
    ],
    "originalCoordinates": {
      "lat": 47.44139,
      "lon": 12.40056,
      "scope": "venue_approx"
    },
    "geographicNote": "山地红土赛场；高地风/体力与连续多拍",
    "proposal": "山地红土赛场；高地风/体力与连续多拍",
    "environmentProposal": "风；气温；湿度；光照；球场材质",
    "bodyProposal": "敏捷；耐力；反应；协调",
    "skillProposal": "网球；发球；击球",
    "equipmentProposal": "网球拍；网球；适用场地球鞋",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：红土网球基础与山地环境适应。",
    "seasonNote": "待核实（场馆营业与赛事时间变化）",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.atptour.com/en/tournaments/kizb%C3%BChel/319/overview",
      "https://en.wikipedia.org/wiki/Tennis_Stadium_Kitzb%C3%BChel"
    ],
    "coordinateSourceUrls": [
      "https://en.wikipedia.org/wiki/Tennis_Stadium_Kitzb%C3%BChel"
    ],
    "verificationNote": "基茨比厄尔网球馆锚点，非球场画面内精确坐标。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "umag-stadium",
    "sheet": "地点清单",
    "row": 38,
    "category": "网球",
    "name": "Umag Goran Ivanišević Stadium",
    "englishName": "Umag Goran Ivanisevic Stadium",
    "countryName": "克罗地亚乌马格",
    "countryCodes": [
      "HR"
    ],
    "originalCoordinates": {
      "lat": 45.44799861,
      "lon": 13.51910591,
      "scope": "venue_provisional"
    },
    "geographicNote": "Stella Maris度假区红土网球；亚得里亚海度假氛围",
    "proposal": "Stella Maris度假区红土网球；亚得里亚海度假氛围",
    "environmentProposal": "风；气温；湿度；光照；球场材质",
    "bodyProposal": "敏捷；耐力；反应；协调",
    "skillProposal": "网球；发球；击球",
    "equipmentProposal": "网球拍；网球；适用场地球鞋",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：红土网球基础。",
    "seasonNote": "待核实（场馆营业与赛事时间变化）",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "现实准入、预约、资质与开放状态尚未逐条核验。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://umag-ed.atptour.com/en/tournament/courts",
      "https://learning-points.net/point/73"
    ],
    "coordinateSourceUrls": [
      "https://learning-points.net/point/73"
    ],
    "verificationNote": "场馆坐标来自地方介绍站，非授权地理测量；需复核。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。"
  },
  {
    "id": "kuda-huraa-tennis",
    "sheet": "地点清单",
    "row": 39,
    "category": "网球",
    "name": "Four Seasons Kuda Huraa 海边球场",
    "englishName": "Four Seasons Kuda Huraa Tennis Court",
    "countryName": "马尔代夫",
    "countryCodes": [
      "MV"
    ],
    "originalCoordinates": null,
    "geographicNote": "海岛度假村网球；海风/日光与休闲对打",
    "proposal": "海岛度假村网球；海风/日光与休闲对打",
    "environmentProposal": "风；气温；湿度；光照；球场材质",
    "bodyProposal": "敏捷；耐力；反应；协调",
    "skillProposal": "网球；发球；击球",
    "equipmentProposal": "网球拍；网球；适用场地球鞋",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：网球入门，海风动态增加挑战。",
    "seasonNote": "待核实（场馆营业与赛事时间变化）",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "四季度假村官方介绍网球场和付费/课程服务；访客使用权限及预约条件待核。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.fourseasons.com/maldiveskh/services-and-amenities/tennis/",
      "https://www.fourseasons.com/maldiveskh/services-and-amenities/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。"
  },
  {
    "id": "wimbledon-centre-court",
    "sheet": "地点清单",
    "row": 40,
    "category": "网球",
    "name": "Wimbledon Centre Court 中央球场",
    "englishName": "Wimbledon Centre Court",
    "countryName": "英国伦敦",
    "countryCodes": [
      "GB"
    ],
    "originalCoordinates": {
      "lat": 51.4337444,
      "lon": -0.2140639,
      "scope": "court_approx"
    },
    "geographicNote": "历史草地大赛场；草地弹跳与比赛仪式感",
    "proposal": "历史草地大赛场；草地弹跳与比赛仪式感",
    "environmentProposal": "风；气温；湿度；光照；球场材质",
    "bodyProposal": "敏捷；耐力；反应；协调",
    "skillProposal": "网球；发球；击球",
    "equipmentProposal": "网球拍；网球；适用场地球鞋",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：草地步伐与网球技术；可另设观赛模式。",
    "seasonNote": "待核实（场馆营业与赛事时间变化）",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "温网官网说明Centre Court作为展示球场用于锦标赛，非普通公众自由打球场。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.wimbledon.com/pdf/6.%20Media%20Fact%20Sheet%20-%20Grounds%202023.pdf",
      "https://www.wimbledon.com/en_GB/about/grass_courts",
      "https://en.wikipedia.org/wiki/Centre_Court"
    ],
    "coordinateSourceUrls": [
      "https://en.wikipedia.org/wiki/Centre_Court"
    ],
    "verificationNote": "温网中央球场百科参考点，入场与比赛权限另核。 数据用于地图概览，具体坐标、开放/许可和影像使用权上线前核实。 温网草地介绍HTML读取为空；已补充温网官方场地资料PDF，具体开放时间仍需当年复核。"
  },
  {
    "id": "rio-jockey-club-centre-court",
    "sheet": "地点清单",
    "row": 41,
    "category": "网球",
    "name": "Jockey Club Brasileiro 中央球场",
    "englishName": "Jockey Club Brasileiro Centre Court",
    "countryName": "巴西里约热内卢",
    "countryCodes": [
      "BR"
    ],
    "originalCoordinates": null,
    "geographicNote": "Rio Open红土场；都市热带景观和赛事氛围",
    "proposal": "Rio Open红土场；都市热带景观和赛事氛围",
    "environmentProposal": "风；气温；湿度；光照；球场材质",
    "bodyProposal": "敏捷；耐力；反应；协调",
    "skillProposal": "网球；发球；击球",
    "equipmentProposal": "网球拍；网球；适用场地球鞋",
    "unlockProposal": "【游戏设想，非现实资格规定】建议解锁：红土网球与湿热耐力。",
    "seasonNote": "待核实（场馆营业与赛事时间变化）",
    "difficultyNote": "待评估（游戏设计建议，非现实分级）",
    "realWorldAccess": "赛事方确认Jockey Club Brasileiro举办Rio Open；公众是否可预约球场未核实。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.rioopen.com/pt-br/-/",
      "https://www.atptour.com/en/tournaments/rio%20de%20janeiro/6932/overview"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "精确地图锚点未逐项核实，坐标置空；季节、具体开放、现实资格及素材授权须进一步核实。 ATP资料网页读取403；赛事方官网可读并明确Jockey Club Brasileiro。球场精确位置与公众开放未证实。"
  },
  {
    "id": "citywalk-paris-seine",
    "sheet": "地点清单",
    "row": 42,
    "category": "城市漫步",
    "name": "巴黎·塞纳河岸",
    "englishName": "Paris, Banks of the Seine",
    "countryName": "法国",
    "countryCodes": [
      "FR"
    ],
    "originalCoordinates": {
      "lat": 48.8655,
      "lon": 2.3211,
      "scope": "区域近似锚点，非具体路线起点"
    },
    "geographicNote": "河岸、桥梁与城市天际线",
    "proposal": "沿河散步，在桥上寻找不同光线的取景点",
    "environmentProposal": "日照、降雨、拥挤、河岸空间",
    "bodyProposal": "耐力；敏捷；负重基准；耐热（预留）",
    "skillProposal": "导航定向（预留）；摄影（预留）",
    "equipmentProposal": "轻便鞋；饮水；相机（游戏建议）",
    "unlockProposal": "游戏建议：基础步行即可；国家查看仍受护照机制影响",
    "seasonNote": "待按具体路线及历史天气核实",
    "difficultyNote": "休闲（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "city",
    "nearbyCatalogNote": "巴黎 · 塞纳河岸 (paris, 约2.1km, preview)",
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://whc.unesco.org/en/list/600/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实历史区域及地理文化；路线、玩法和锚点是研究构想，坐标需上线前核对。"
  },
  {
    "id": "citywalk-kyoto-heritage",
    "sheet": "地点清单",
    "row": 43,
    "category": "城市漫步",
    "name": "京都·古都寺社与街巷",
    "englishName": "Historic Kyoto",
    "countryName": "日本",
    "countryCodes": [
      "JP"
    ],
    "originalCoordinates": {
      "lat": 35.0116,
      "lon": 135.7681,
      "scope": "区域近似锚点，非具体路线起点"
    },
    "geographicNote": "古都寺社、庭园和传统街区",
    "proposal": "寻找庭园与街道的季节光影；设计区域内短步行",
    "environmentProposal": "季节、降雨、温度、人流",
    "bodyProposal": "耐力；敏捷；负重基准；耐热（预留）",
    "skillProposal": "导航定向（预留）；摄影（预留）",
    "equipmentProposal": "轻便鞋；饮水；相机（游戏建议）",
    "unlockProposal": "游戏建议：基础步行即可；国家查看仍受护照机制影响",
    "seasonNote": "待按具体路线及历史天气核实",
    "difficultyNote": "休闲（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "city",
    "nearbyCatalogNote": "京都 · 东山步道 (kyoto, 约0.0km, concept)",
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://whc.unesco.org/en/list/688/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实历史区域及地理文化；路线、玩法和锚点是研究构想，坐标需上线前核对。"
  },
  {
    "id": "citywalk-venice-lagoon",
    "sheet": "地点清单",
    "row": 44,
    "category": "城市漫步",
    "name": "威尼斯·潟湖古城",
    "englishName": "Venice and its Lagoon",
    "countryName": "意大利",
    "countryCodes": [
      "IT"
    ],
    "originalCoordinates": {
      "lat": 45.4343,
      "lon": 12.3389,
      "scope": "区域近似锚点，非具体路线起点"
    },
    "geographicNote": "水道、桥梁、广场与潟湖",
    "proposal": "穿过桥巷，寻找水面倒影和不同视角",
    "environmentProposal": "潮位、天气、光照、人流",
    "bodyProposal": "耐力；敏捷；负重基准；耐热（预留）",
    "skillProposal": "导航定向（预留）；摄影（预留）",
    "equipmentProposal": "轻便鞋；饮水；相机（游戏建议）",
    "unlockProposal": "游戏建议：基础步行即可；国家查看仍受护照机制影响",
    "seasonNote": "待按具体路线及历史天气核实",
    "difficultyNote": "休闲（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "city",
    "nearbyCatalogNote": "威尼斯 · 水巷桥梁 (venice, 约2.0km, concept)",
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://whc.unesco.org/en/list/394/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实历史区域及地理文化；路线、玩法和锚点是研究构想，坐标需上线前核对。"
  },
  {
    "id": "citywalk-prague-centre",
    "sheet": "地点清单",
    "row": 45,
    "category": "城市漫步",
    "name": "布拉格·历史中心",
    "englishName": "Historic Centre of Prague",
    "countryName": "捷克",
    "countryCodes": [
      "CZ"
    ],
    "originalCoordinates": {
      "lat": 50.0875,
      "lon": 14.4213,
      "scope": "区域近似锚点，非具体路线起点"
    },
    "geographicNote": "伏尔塔瓦河、桥梁与古城街区",
    "proposal": "沿河寻找跨桥视点与城市轮廓",
    "environmentProposal": "风、降雨、坡度、昼夜",
    "bodyProposal": "耐力；敏捷；负重基准；耐热（预留）",
    "skillProposal": "导航定向（预留）；摄影（预留）",
    "equipmentProposal": "轻便鞋；饮水；相机（游戏建议）",
    "unlockProposal": "游戏建议：基础步行即可；国家查看仍受护照机制影响",
    "seasonNote": "待按具体路线及历史天气核实",
    "difficultyNote": "休闲（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "city",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://whc.unesco.org/en/list/616/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实历史区域及地理文化；路线、玩法和锚点是研究构想，坐标需上线前核对。"
  },
  {
    "id": "citywalk-hoian-old-town",
    "sheet": "地点清单",
    "row": 46,
    "category": "城市漫步",
    "name": "会安·古镇",
    "englishName": "Hoi An Ancient Town",
    "countryName": "越南",
    "countryCodes": [
      "VN"
    ],
    "originalCoordinates": {
      "lat": 15.8833,
      "lon": 108.3333,
      "scope": "区域近似锚点，非具体路线起点"
    },
    "geographicNote": "沿河商港街巷与多文化建筑",
    "proposal": "在老街、河岸之间寻找光影与细节",
    "environmentProposal": "气温、降雨、水位、光照",
    "bodyProposal": "耐力；敏捷；负重基准；耐热（预留）",
    "skillProposal": "导航定向（预留）；摄影（预留）",
    "equipmentProposal": "轻便鞋；饮水；相机（游戏建议）",
    "unlockProposal": "游戏建议：基础步行即可；国家查看仍受护照机制影响",
    "seasonNote": "待按具体路线及历史天气核实",
    "difficultyNote": "休闲（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "city",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://whc.unesco.org/en/list/948/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实历史区域及地理文化；路线、玩法和锚点是研究构想，坐标需上线前核对。"
  },
  {
    "id": "citywalk-valparaiso-hills",
    "sheet": "地点清单",
    "row": 47,
    "category": "城市漫步",
    "name": "瓦尔帕莱索·港口山城",
    "englishName": "Historic Quarter of Valparaíso",
    "countryName": "智利",
    "countryCodes": [
      "CL"
    ],
    "originalCoordinates": {
      "lat": -33.0406,
      "lon": -71.628,
      "scope": "区域近似锚点，非具体路线起点"
    },
    "geographicNote": "山坡街巷、楼梯、观景点与港湾",
    "proposal": "上坡选路，登高俯瞰港口并取景",
    "environmentProposal": "坡度、台阶、海风、能见度",
    "bodyProposal": "耐力；敏捷；负重基准；耐热（预留）",
    "skillProposal": "导航定向（预留）；摄影（预留）",
    "equipmentProposal": "轻便鞋；饮水；相机（游戏建议）",
    "unlockProposal": "游戏建议：基础步行即可；国家查看仍受护照机制影响",
    "seasonNote": "待按具体路线及历史天气核实",
    "difficultyNote": "休闲（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "city",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://whc.unesco.org/en/list/959/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实历史区域及地理文化；路线、玩法和锚点是研究构想，坐标需上线前核对。"
  },
  {
    "id": "citywalk-istanbul-historic",
    "sheet": "地点清单",
    "row": 48,
    "category": "城市漫步",
    "name": "伊斯坦布尔·历史半岛",
    "englishName": "Historic Areas of Istanbul",
    "countryName": "土耳其",
    "countryCodes": [
      "TR"
    ],
    "originalCoordinates": {
      "lat": 41.0082,
      "lon": 28.9784,
      "scope": "区域近似锚点，非具体路线起点"
    },
    "geographicNote": "历史城区、海峡与城市层次",
    "proposal": "通过不同高点观察城市和水岸",
    "environmentProposal": "坡度、海风、人流、光照",
    "bodyProposal": "耐力；敏捷；负重基准；耐热（预留）",
    "skillProposal": "导航定向（预留）；摄影（预留）",
    "equipmentProposal": "轻便鞋；饮水；相机（游戏建议）",
    "unlockProposal": "游戏建议：基础步行即可；国家查看仍受护照机制影响",
    "seasonNote": "待按具体路线及历史天气核实",
    "difficultyNote": "休闲（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "city",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://whc.unesco.org/en/list/356/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实历史区域及地理文化；路线、玩法和锚点是研究构想，坐标需上线前核对。"
  },
  {
    "id": "citywalk-mexico-centro",
    "sheet": "地点清单",
    "row": 49,
    "category": "城市漫步",
    "name": "墨西哥城·历史中心",
    "englishName": "Historic Centre of Mexico City",
    "countryName": "墨西哥",
    "countryCodes": [
      "MX"
    ],
    "originalCoordinates": {
      "lat": 19.4326,
      "lon": -99.1332,
      "scope": "区域近似锚点，非具体路线起点"
    },
    "geographicNote": "广场、街区和多时期城市建筑",
    "proposal": "漫步历史中心，寻找城市广场与街区细节",
    "environmentProposal": "海拔、气温、降雨、人流",
    "bodyProposal": "耐力；敏捷；负重基准；耐热（预留）",
    "skillProposal": "导航定向（预留）；摄影（预留）",
    "equipmentProposal": "轻便鞋；饮水；相机（游戏建议）",
    "unlockProposal": "游戏建议：基础步行即可；国家查看仍受护照机制影响",
    "seasonNote": "待按具体路线及历史天气核实",
    "difficultyNote": "休闲（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "city",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://whc.unesco.org/en/list/412/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实历史区域及地理文化；路线、玩法和锚点是研究构想，坐标需上线前核对。"
  },
  {
    "id": "citywalk-zanzibar-stone-town",
    "sheet": "地点清单",
    "row": 50,
    "category": "城市漫步",
    "name": "桑给巴尔·石头城",
    "englishName": "Stone Town of Zanzibar",
    "countryName": "坦桑尼亚",
    "countryCodes": [
      "TZ"
    ],
    "originalCoordinates": {
      "lat": -6.16306,
      "lon": 39.18917,
      "scope": "区域近似锚点，非具体路线起点"
    },
    "geographicNote": "印度洋港城、街巷与历史建筑",
    "proposal": "穿行街巷，寻找港口与建筑细节",
    "environmentProposal": "温湿度、日照、降雨、潮汐",
    "bodyProposal": "耐力；敏捷；负重基准；耐热（预留）",
    "skillProposal": "导航定向（预留）；摄影（预留）",
    "equipmentProposal": "轻便鞋；饮水；相机（游戏建议）",
    "unlockProposal": "游戏建议：基础步行即可；国家查看仍受护照机制影响",
    "seasonNote": "待按具体路线及历史天气核实",
    "difficultyNote": "休闲（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "city",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://whc.unesco.org/en/list/173/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实历史区域及地理文化；路线、玩法和锚点是研究构想，坐标需上线前核对。"
  },
  {
    "id": "citywalk-beijing-central-axis",
    "sheet": "地点清单",
    "row": 51,
    "category": "城市漫步",
    "name": "北京·中轴线",
    "englishName": "Beijing Central Axis",
    "countryName": "中国",
    "countryCodes": [
      "CN"
    ],
    "originalCoordinates": {
      "lat": 39.90722,
      "lon": 116.39139,
      "scope": "区域近似锚点，非具体路线起点"
    },
    "geographicNote": "南北向历史城市轴线与古建筑群",
    "proposal": "沿城市轴线观察空间变化与不同时段的光影",
    "environmentProposal": "季节、温度、光照、人流",
    "bodyProposal": "耐力；敏捷；负重基准；耐热（预留）",
    "skillProposal": "导航定向（预留）；摄影（预留）",
    "equipmentProposal": "轻便鞋；饮水；相机（游戏建议）",
    "unlockProposal": "游戏建议：基础步行即可；国家查看仍受护照机制影响",
    "seasonNote": "待按具体路线及历史天气核实",
    "difficultyNote": "休闲（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "city",
    "nearbyCatalogNote": "北京 · 胡同与城墙 (beijing, 约1.4km, concept)",
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://whc.unesco.org/en/list/1714/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实历史区域及地理文化；路线、玩法和锚点是研究构想，坐标需上线前核对。"
  },
  {
    "id": "surf-ericeira",
    "sheet": "地点清单",
    "row": 52,
    "category": "冲浪",
    "name": "埃里塞拉冲浪保护区",
    "englishName": "Ericeira",
    "countryName": "葡萄牙",
    "countryCodes": [
      "PT"
    ],
    "originalCoordinates": {
      "lat": 38.96,
      "lon": -9.42,
      "scope": "海岸区域近似锚点，非具体浪点"
    },
    "geographicNote": "渔村海岸与多个浪点",
    "proposal": "观察浪组，选择合适时机划水与起乘",
    "environmentProposal": "浪高与周期；浪向；潮位；风；水流（待建立环境模型）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐冷（预留）",
    "skillProposal": "游泳（预留）；冲浪起乘与控板（新增待设计）",
    "equipmentProposal": "冲浪板；脚绳；防寒衣（游戏建议）",
    "unlockProposal": "游戏建议：先完成基础游泳和小浪训练，再开放复杂浪况",
    "seasonNote": "待按浪点、季节和潮汐核实",
    "difficultyNote": "随浪况变化（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.savethewaves.org/ericeira/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实世界冲浪保护区；具体浪点、海况阈值、难度、游戏资格及坐标需逐项核实。"
  },
  {
    "id": "surf-gold-coast",
    "sheet": "地点清单",
    "row": 53,
    "category": "冲浪",
    "name": "黄金海岸冲浪保护区",
    "englishName": "Gold Coast",
    "countryName": "澳大利亚",
    "countryCodes": [
      "AU"
    ],
    "originalCoordinates": {
      "lat": -28.16,
      "lon": 153.54,
      "scope": "海岸区域近似锚点，非具体浪点"
    },
    "geographicNote": "海岬浪点与漫长海岸",
    "proposal": "判断来浪方向，练习转向与沿浪滑行",
    "environmentProposal": "浪高与周期；浪向；潮位；风；水流（待建立环境模型）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐冷（预留）",
    "skillProposal": "游泳（预留）；冲浪起乘与控板（新增待设计）",
    "equipmentProposal": "冲浪板；脚绳；防寒衣（游戏建议）",
    "unlockProposal": "游戏建议：先完成基础游泳和小浪训练，再开放复杂浪况",
    "seasonNote": "待按浪点、季节和潮汐核实",
    "difficultyNote": "随浪况变化（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.savethewaves.org/gold-coast/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实世界冲浪保护区；具体浪点、海况阈值、难度、游戏资格及坐标需逐项核实。"
  },
  {
    "id": "surf-guarda-do-embau",
    "sheet": "地点清单",
    "row": 54,
    "category": "冲浪",
    "name": "瓜尔达杜恩巴乌",
    "englishName": "Guarda do Embaú",
    "countryName": "巴西",
    "countryCodes": [
      "BR"
    ],
    "originalCoordinates": {
      "lat": -27.9,
      "lon": -48.59,
      "scope": "海岸区域近似锚点，非具体浪点"
    },
    "geographicNote": "河口、海岸与冲浪社区",
    "proposal": "观察河口与浪况，选入水窗口",
    "environmentProposal": "浪高与周期；浪向；潮位；风；水流（待建立环境模型）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐冷（预留）",
    "skillProposal": "游泳（预留）；冲浪起乘与控板（新增待设计）",
    "equipmentProposal": "冲浪板；脚绳；防寒衣（游戏建议）",
    "unlockProposal": "游戏建议：先完成基础游泳和小浪训练，再开放复杂浪况",
    "seasonNote": "待按浪点、季节和潮汐核实",
    "difficultyNote": "随浪况变化（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.savethewaves.org/guarda-do-embau/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实世界冲浪保护区；具体浪点、海况阈值、难度、游戏资格及坐标需逐项核实。"
  },
  {
    "id": "surf-huanchaco",
    "sheet": "地点清单",
    "row": 55,
    "category": "冲浪",
    "name": "万查科",
    "englishName": "Huanchaco",
    "countryName": "秘鲁",
    "countryCodes": [
      "PE"
    ],
    "originalCoordinates": {
      "lat": -8.08,
      "lon": -79.12,
      "scope": "海岸区域近似锚点，非具体浪点"
    },
    "geographicNote": "太平洋沿岸与当地冲浪文化",
    "proposal": "观察浪线，练习划水、起乘与控板",
    "environmentProposal": "浪高与周期；浪向；潮位；风；水流（待建立环境模型）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐冷（预留）",
    "skillProposal": "游泳（预留）；冲浪起乘与控板（新增待设计）",
    "equipmentProposal": "冲浪板；脚绳；防寒衣（游戏建议）",
    "unlockProposal": "游戏建议：先完成基础游泳和小浪训练，再开放复杂浪况",
    "seasonNote": "待按浪点、季节和潮汐核实",
    "difficultyNote": "随浪况变化（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.savethewaves.org/huanchaco/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实世界冲浪保护区；具体浪点、海况阈值、难度、游戏资格及坐标需逐项核实。"
  },
  {
    "id": "surf-malibu",
    "sheet": "地点清单",
    "row": 56,
    "category": "冲浪",
    "name": "马里布冲浪保护区",
    "englishName": "Malibu",
    "countryName": "美国",
    "countryCodes": [
      "US"
    ],
    "originalCoordinates": {
      "lat": 34.03,
      "lon": -118.68,
      "scope": "海岸区域近似锚点，非具体浪点"
    },
    "geographicNote": "加州海岬与标志性冲浪海滩",
    "proposal": "在来浪间隙选择起乘并沿浪推进",
    "environmentProposal": "浪高与周期；浪向；潮位；风；水流（待建立环境模型）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐冷（预留）",
    "skillProposal": "游泳（预留）；冲浪起乘与控板（新增待设计）",
    "equipmentProposal": "冲浪板；脚绳；防寒衣（游戏建议）",
    "unlockProposal": "游戏建议：先完成基础游泳和小浪训练，再开放复杂浪况",
    "seasonNote": "待按浪点、季节和潮汐核实",
    "difficultyNote": "随浪况变化（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.savethewaves.org/malibu/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实世界冲浪保护区；具体浪点、海况阈值、难度、游戏资格及坐标需逐项核实。"
  },
  {
    "id": "surf-noosa",
    "sheet": "地点清单",
    "row": 57,
    "category": "冲浪",
    "name": "努沙冲浪保护区",
    "englishName": "Noosa",
    "countryName": "澳大利亚",
    "countryCodes": [
      "AU"
    ],
    "originalCoordinates": {
      "lat": -26.39,
      "lon": 153.09,
      "scope": "海岸区域近似锚点，非具体浪点"
    },
    "geographicNote": "海岬、海湾与多个浪点",
    "proposal": "在海湾选择可达浪线，练习转向",
    "environmentProposal": "浪高与周期；浪向；潮位；风；水流（待建立环境模型）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐冷（预留）",
    "skillProposal": "游泳（预留）；冲浪起乘与控板（新增待设计）",
    "equipmentProposal": "冲浪板；脚绳；防寒衣（游戏建议）",
    "unlockProposal": "游戏建议：先完成基础游泳和小浪训练，再开放复杂浪况",
    "seasonNote": "待按浪点、季节和潮汐核实",
    "difficultyNote": "随浪况变化（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.savethewaves.org/noosa/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实世界冲浪保护区；具体浪点、海况阈值、难度、游戏资格及坐标需逐项核实。"
  },
  {
    "id": "surf-north-devon",
    "sheet": "地点清单",
    "row": 58,
    "category": "冲浪",
    "name": "北德文海岸",
    "englishName": "North Devon",
    "countryName": "英国",
    "countryCodes": [
      "GB"
    ],
    "originalCoordinates": {
      "lat": 51.13,
      "lon": -4.24,
      "scope": "海岸区域近似锚点，非具体浪点"
    },
    "geographicNote": "英国大西洋海岸与沙滩",
    "proposal": "根据潮位与来浪变化选择练习窗口",
    "environmentProposal": "浪高与周期；浪向；潮位；风；水流（待建立环境模型）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐冷（预留）",
    "skillProposal": "游泳（预留）；冲浪起乘与控板（新增待设计）",
    "equipmentProposal": "冲浪板；脚绳；防寒衣（游戏建议）",
    "unlockProposal": "游戏建议：先完成基础游泳和小浪训练，再开放复杂浪况",
    "seasonNote": "待按浪点、季节和潮汐核实",
    "difficultyNote": "随浪况变化（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.savethewaves.org/north-devon/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实世界冲浪保护区；具体浪点、海况阈值、难度、游戏资格及坐标需逐项核实。"
  },
  {
    "id": "surf-playa-hermosa",
    "sheet": "地点清单",
    "row": 59,
    "category": "冲浪",
    "name": "埃尔莫萨海滩冲浪保护区",
    "englishName": "Playa Hermosa",
    "countryName": "哥斯达黎加",
    "countryCodes": [
      "CR"
    ],
    "originalCoordinates": {
      "lat": 9.58,
      "lon": -84.61,
      "scope": "海岸区域近似锚点，非具体浪点"
    },
    "geographicNote": "太平洋海岸冲浪海滩",
    "proposal": "观察浪组，寻找起乘与返回海岸的间隙",
    "environmentProposal": "浪高与周期；浪向；潮位；风；水流（待建立环境模型）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐冷（预留）",
    "skillProposal": "游泳（预留）；冲浪起乘与控板（新增待设计）",
    "equipmentProposal": "冲浪板；脚绳；防寒衣（游戏建议）",
    "unlockProposal": "游戏建议：先完成基础游泳和小浪训练，再开放复杂浪况",
    "seasonNote": "待按浪点、季节和潮汐核实",
    "difficultyNote": "随浪况变化（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.savethewaves.org/playa-hermosa/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实世界冲浪保护区；具体浪点、海况阈值、难度、游戏资格及坐标需逐项核实。"
  },
  {
    "id": "surf-punta-de-lobos",
    "sheet": "地点清单",
    "row": 60,
    "category": "冲浪",
    "name": "洛沃斯角",
    "englishName": "Punta de Lobos",
    "countryName": "智利",
    "countryCodes": [
      "CL"
    ],
    "originalCoordinates": {
      "lat": -34.44,
      "lon": -72.04,
      "scope": "海岸区域近似锚点，非具体浪点"
    },
    "geographicNote": "智利海岬与太平洋浪区",
    "proposal": "识别浪组与潮位，控制起乘及撤离时机",
    "environmentProposal": "浪高与周期；浪向；潮位；风；水流（待建立环境模型）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐冷（预留）",
    "skillProposal": "游泳（预留）；冲浪起乘与控板（新增待设计）",
    "equipmentProposal": "冲浪板；脚绳；防寒衣（游戏建议）",
    "unlockProposal": "游戏建议：先完成基础游泳和小浪训练，再开放复杂浪况",
    "seasonNote": "待按浪点、季节和潮汐核实",
    "difficultyNote": "随浪况变化（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.savethewaves.org/punta-de-lobos/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实世界冲浪保护区；具体浪点、海况阈值、难度、游戏资格及坐标需逐项核实。"
  },
  {
    "id": "surf-santa-cruz",
    "sheet": "地点清单",
    "row": 61,
    "category": "冲浪",
    "name": "圣克鲁兹冲浪保护区",
    "englishName": "Santa Cruz",
    "countryName": "美国",
    "countryCodes": [
      "US"
    ],
    "originalCoordinates": {
      "lat": 36.95,
      "lon": -122.03,
      "scope": "海岸区域近似锚点，非具体浪点"
    },
    "geographicNote": "加州海岸与冲浪文化",
    "proposal": "观察浪点，练习读浪、起乘和转向",
    "environmentProposal": "浪高与周期；浪向；潮位；风；水流（待建立环境模型）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐冷（预留）",
    "skillProposal": "游泳（预留）；冲浪起乘与控板（新增待设计）",
    "equipmentProposal": "冲浪板；脚绳；防寒衣（游戏建议）",
    "unlockProposal": "游戏建议：先完成基础游泳和小浪训练，再开放复杂浪况",
    "seasonNote": "待按浪点、季节和潮汐核实",
    "difficultyNote": "随浪况变化（设计建议）",
    "realWorldAccess": "现实开放、预约、准入及安全信息尚未逐条核验。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.savethewaves.org/santa-cruz/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实世界冲浪保护区；具体浪点、海况阈值、难度、游戏资格及坐标需逐项核实。"
  },
  {
    "id": "ski-streif",
    "sheet": "地点清单",
    "row": 62,
    "category": "滑雪雪道",
    "name": "施特莱夫赛道",
    "englishName": "Streif",
    "countryName": "奥地利",
    "countryCodes": [
      "AT"
    ],
    "originalCoordinates": {
      "lat": 47.446,
      "lon": 12.371,
      "scope": "雪场区域近似锚点，非雪道起终点"
    },
    "geographicNote": "赛事雪道；著名的哈嫩卡姆速降赛道，含陡坡与赛道转折",
    "proposal": "看清入弯和陡坡落点，提前选择速度与线路",
    "environmentProposal": "坡度；雪面状态；降雪；风；能见度；气温（建议建模）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐寒（预留）",
    "skillProposal": "滑雪（预留）；地形判断（待设计）",
    "equipmentProposal": "雪板；雪鞋；头盔；护目镜；保暖层（游戏建议）",
    "unlockProposal": "游戏建议：基础雪道训练 → 累积滑行经历 → 复杂雪况和陡坡挑战；不代表现实资格",
    "seasonNote": "待按当地雪季和具体开放条件核实",
    "difficultyNote": "随路线、雪况变化，待评估",
    "realWorldAccess": "赛事赛道及极限地形可能不开放或受限制；实际开放、门票、准入和安全信息待核实。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.kitzski.at/media/blaetterkataloge/winterinfoplan-2025-26-en.pdf"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实雪道或环线；地图锚点为雪场区域估计，非实测；开放、雪况及游戏玩法需核实。"
  },
  {
    "id": "ski-lauberhorn",
    "sheet": "地点清单",
    "row": 63,
    "category": "滑雪雪道",
    "name": "劳伯霍恩赛道",
    "englishName": "Lauberhorn race track",
    "countryName": "瑞士",
    "countryCodes": [
      "CH"
    ],
    "originalCoordinates": {
      "lat": 46.606,
      "lon": 7.956,
      "scope": "雪场区域近似锚点，非雪道起终点"
    },
    "geographicNote": "赛事雪道；文根的经典高山滑雪速降路线",
    "proposal": "长距离连续转弯，平衡速度和体力",
    "environmentProposal": "坡度；雪面状态；降雪；风；能见度；气温（建议建模）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐寒（预留）",
    "skillProposal": "滑雪（预留）；地形判断（待设计）",
    "equipmentProposal": "雪板；雪鞋；头盔；护目镜；保暖层（游戏建议）",
    "unlockProposal": "游戏建议：基础雪道训练 → 累积滑行经历 → 复杂雪况和陡坡挑战；不代表现实资格",
    "seasonNote": "待按当地雪季和具体开放条件核实",
    "difficultyNote": "随路线、雪况变化，待评估",
    "realWorldAccess": "赛事赛道及极限地形可能不开放或受限制；实际开放、门票、准入和安全信息待核实。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.jungfrau.ch/en-gb/jungfrau-ski-region/grindelwald-wengen/lauberhorn-race-track/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实雪道或环线；地图锚点为雪场区域估计，非实测；开放、雪况及游戏玩法需核实。"
  },
  {
    "id": "ski-bellevarde",
    "sheet": "地点清单",
    "row": 64,
    "category": "滑雪雪道",
    "name": "贝勒瓦德之面",
    "englishName": "Face de Bellevarde",
    "countryName": "法国",
    "countryCodes": [
      "FR"
    ],
    "originalCoordinates": {
      "lat": 45.45,
      "lon": 6.98,
      "scope": "雪场区域近似锚点，非雪道起终点"
    },
    "geographicNote": "雪道 / 奥运赛事赛道；瓦勒迪泽尔著名奥运雪道",
    "proposal": "面对连续坡面变化，选择稳妥或更快的弯线",
    "environmentProposal": "坡度；雪面状态；降雪；风；能见度；气温（建议建模）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐寒（预留）",
    "skillProposal": "滑雪（预留）；地形判断（待设计）",
    "equipmentProposal": "雪板；雪鞋；头盔；护目镜；保暖层（游戏建议）",
    "unlockProposal": "游戏建议：基础雪道训练 → 累积滑行经历 → 复杂雪况和陡坡挑战；不代表现实资格",
    "seasonNote": "待按当地雪季和具体开放条件核实",
    "difficultyNote": "随路线、雪况变化，待评估",
    "realWorldAccess": "赛事赛道及极限地形可能不开放或受限制；实际开放、门票、准入和安全信息待核实。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://reservation.valdisere.com/ouverture-de-la-face.html"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实雪道或环线；地图锚点为雪场区域估计，非实测；开放、雪况及游戏玩法需核实。"
  },
  {
    "id": "ski-peak-to-creek",
    "sheet": "地点清单",
    "row": 65,
    "category": "滑雪雪道",
    "name": "山顶至溪谷",
    "englishName": "Peak to Creek",
    "countryName": "加拿大",
    "countryCodes": [
      "CA"
    ],
    "originalCoordinates": {
      "lat": 50.08,
      "lon": -122.96,
      "scope": "雪场区域近似锚点，非雪道起终点"
    },
    "geographicNote": "雪道；惠斯勒从高处通往溪谷的长距离雪道",
    "proposal": "从开阔高处一路滑向谷底，体会长滑行与换雪况",
    "environmentProposal": "坡度；雪面状态；降雪；风；能见度；气温（建议建模）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐寒（预留）",
    "skillProposal": "滑雪（预留）；地形判断（待设计）",
    "equipmentProposal": "雪板；雪鞋；头盔；护目镜；保暖层（游戏建议）",
    "unlockProposal": "游戏建议：基础雪道训练 → 累积滑行经历 → 复杂雪况和陡坡挑战；不代表现实资格",
    "seasonNote": "待按当地雪季和具体开放条件核实",
    "difficultyNote": "随路线、雪况变化，待评估",
    "realWorldAccess": "赛事赛道及极限地形可能不开放或受限制；实际开放、门票、准入和安全信息待核实。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.whistlerblackcomb.com/explore-the-resort/discover/wonder-routes.aspx"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实雪道或环线；地图锚点为雪场区域估计，非实测；开放、雪况及游戏玩法需核实。"
  },
  {
    "id": "ski-corbets",
    "sheet": "地点清单",
    "row": 66,
    "category": "滑雪雪道",
    "name": "科贝特雪槽",
    "englishName": "Corbet’s Couloir",
    "countryName": "美国",
    "countryCodes": [
      "US"
    ],
    "originalCoordinates": {
      "lat": 43.59,
      "lon": -110.83,
      "scope": "雪场区域近似锚点，非雪道起终点"
    },
    "geographicNote": "陡峭雪槽 / 极限滑行地形；杰克逊霍尔标志性陡峭雪槽，入口具高度挑战",
    "proposal": "先观察入口和落地区域；决定进入或放弃，落地后迅速控制转弯",
    "environmentProposal": "坡度；雪面状态；降雪；风；能见度；气温（建议建模）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐寒（预留）",
    "skillProposal": "滑雪（预留）；地形判断（待设计）",
    "equipmentProposal": "雪板；雪鞋；头盔；护目镜；保暖层（游戏建议）",
    "unlockProposal": "游戏建议：基础雪道训练 → 累积滑行经历 → 复杂雪况和陡坡挑战；不代表现实资格",
    "seasonNote": "待按当地雪季和具体开放条件核实",
    "difficultyNote": "随路线、雪况变化，待评估",
    "realWorldAccess": "赛事赛道及极限地形可能不开放或受限制；实际开放、门票、准入和安全信息待核实。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.jacksonhole.com/corbets-couloir"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实雪道或环线；地图锚点为雪场区域估计，非实测；开放、雪况及游戏玩法需核实。"
  },
  {
    "id": "ski-hirafu-super",
    "sheet": "地点清单",
    "row": 67,
    "category": "滑雪雪道",
    "name": "二世古超级雪道",
    "englishName": "Grand Hirafu Super Course",
    "countryName": "日本",
    "countryCodes": [
      "JP"
    ],
    "originalCoordinates": {
      "lat": 42.86,
      "lon": 140.7,
      "scope": "雪场区域近似锚点，非雪道起终点"
    },
    "geographicNote": "雪道；二世古 Grand Hirafu 的 Super Course",
    "proposal": "在风雪和不同雪面下控制转弯节奏",
    "environmentProposal": "坡度；雪面状态；降雪；风；能见度；气温（建议建模）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐寒（预留）",
    "skillProposal": "滑雪（预留）；地形判断（待设计）",
    "equipmentProposal": "雪板；雪鞋；头盔；护目镜；保暖层（游戏建议）",
    "unlockProposal": "游戏建议：基础雪道训练 → 累积滑行经历 → 复杂雪况和陡坡挑战；不代表现实资格",
    "seasonNote": "待按当地雪季和具体开放条件核实",
    "difficultyNote": "随路线、雪况变化，待评估",
    "realWorldAccess": "赛事赛道及极限地形可能不开放或受限制；实际开放、门票、准入和安全信息待核实。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.niseko.ne.jp/ja/map/grand-hirafu/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实雪道或环线；地图锚点为雪场区域估计，非实测；开放、雪况及游戏玩法需核实。"
  },
  {
    "id": "ski-hirafu-family",
    "sheet": "地点清单",
    "row": 68,
    "category": "滑雪雪道",
    "name": "二世古家庭雪道",
    "englishName": "Grand Hirafu Family Course",
    "countryName": "日本",
    "countryCodes": [
      "JP"
    ],
    "originalCoordinates": {
      "lat": 42.86,
      "lon": 140.7,
      "scope": "雪场区域近似锚点，非雪道起终点"
    },
    "geographicNote": "雪道；同一雪场的 Family Course，可作为入门体验对照",
    "proposal": "在缓坡练习起滑、减速、转弯与停下",
    "environmentProposal": "坡度；雪面状态；降雪；风；能见度；气温（建议建模）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐寒（预留）",
    "skillProposal": "滑雪（预留）；地形判断（待设计）",
    "equipmentProposal": "雪板；雪鞋；头盔；护目镜；保暖层（游戏建议）",
    "unlockProposal": "游戏建议：基础雪道训练 → 累积滑行经历 → 复杂雪况和陡坡挑战；不代表现实资格",
    "seasonNote": "待按当地雪季和具体开放条件核实",
    "difficultyNote": "随路线、雪况变化，待评估",
    "realWorldAccess": "赛事赛道及极限地形可能不开放或受限制；实际开放、门票、准入和安全信息待核实。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.niseko.ne.jp/ja/map/grand-hirafu/"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实雪道或环线；地图锚点为雪场区域估计，非实测；开放、雪况及游戏玩法需核实。"
  },
  {
    "id": "ski-white-ring",
    "sheet": "地点清单",
    "row": 69,
    "category": "滑雪雪道",
    "name": "阿尔贝格白环",
    "englishName": "Der Weisse Ring",
    "countryName": "奥地利",
    "countryCodes": [
      "AT"
    ],
    "originalCoordinates": {
      "lat": 47.21,
      "lon": 10.14,
      "scope": "雪场区域近似锚点，非雪道起终点"
    },
    "geographicNote": "多雪道环线（含缆车）；连接 Lech、Zürs、Zug、Oberlech 的滑雪环线",
    "proposal": "连续雪道之间选择节奏，兼顾体力与观景",
    "environmentProposal": "坡度；雪面状态；降雪；风；能见度；气温（建议建模）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐寒（预留）",
    "skillProposal": "滑雪（预留）；地形判断（待设计）",
    "equipmentProposal": "雪板；雪鞋；头盔；护目镜；保暖层（游戏建议）",
    "unlockProposal": "游戏建议：基础雪道训练 → 累积滑行经历 → 复杂雪况和陡坡挑战；不代表现实资格",
    "seasonNote": "待按当地雪季和具体开放条件核实",
    "difficultyNote": "随路线、雪况变化，待评估",
    "realWorldAccess": "赛事赛道及极限地形可能不开放或受限制；实际开放、门票、准入和安全信息待核实。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.skiarlberg.at/en/lech-zuers/winter/highlights-in-the-ski-resort/the-white-ring"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实雪道或环线；地图锚点为雪场区域估计，非实测；开放、雪况及游戏玩法需核实。"
  },
  {
    "id": "ski-yanqing-rock",
    "sheet": "地点清单",
    "row": 70,
    "category": "滑雪雪道",
    "name": "延庆 Rock 赛道",
    "englishName": "Yanqing Rock course",
    "countryName": "中国",
    "countryCodes": [
      "CN"
    ],
    "originalCoordinates": {
      "lat": 40.53,
      "lon": 115.79,
      "scope": "雪场区域近似锚点，非雪道起终点"
    },
    "geographicNote": "赛事雪道；延庆国家高山滑雪中心的 Rock 赛事赛道",
    "proposal": "模拟计时滑降，在速度和转弯控制之间权衡",
    "environmentProposal": "坡度；雪面状态；降雪；风；能见度；气温（建议建模）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐寒（预留）",
    "skillProposal": "滑雪（预留）；地形判断（待设计）",
    "equipmentProposal": "雪板；雪鞋；头盔；护目镜；保暖层（游戏建议）",
    "unlockProposal": "游戏建议：基础雪道训练 → 累积滑行经历 → 复杂雪况和陡坡挑战；不代表现实资格",
    "seasonNote": "待按当地雪季和具体开放条件核实",
    "difficultyNote": "随路线、雪况变化，待评估",
    "realWorldAccess": "赛事赛道及极限地形可能不开放或受限制；实际开放、门票、准入和安全信息待核实。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://medias3.fis-ski.com/pdf/2022/AL/2421/2022AL2421RLR0.pdf"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实雪道或环线；地图锚点为雪场区域估计，非实测；开放、雪况及游戏玩法需核实。"
  },
  {
    "id": "ski-dave-murray",
    "sheet": "地点清单",
    "row": 71,
    "category": "滑雪雪道",
    "name": "戴夫·默里速降道",
    "englishName": "Dave Murray Downhill",
    "countryName": "加拿大",
    "countryCodes": [
      "CA"
    ],
    "originalCoordinates": {
      "lat": 50.08,
      "lon": -122.96,
      "scope": "雪场区域近似锚点，非雪道起终点"
    },
    "geographicNote": "雪道 / 赛事赛道；惠斯勒通往 Creekside 一带的速降雪道",
    "proposal": "沿赛道滑降，提前规划连续转弯和速度控制",
    "environmentProposal": "坡度；雪面状态；降雪；风；能见度；气温（建议建模）",
    "bodyProposal": "耐力；力量；平衡；敏捷；耐寒（预留）",
    "skillProposal": "滑雪（预留）；地形判断（待设计）",
    "equipmentProposal": "雪板；雪鞋；头盔；护目镜；保暖层（游戏建议）",
    "unlockProposal": "游戏建议：基础雪道训练 → 累积滑行经历 → 复杂雪况和陡坡挑战；不代表现实资格",
    "seasonNote": "待按当地雪季和具体开放条件核实",
    "difficultyNote": "随路线、雪况变化，待评估",
    "realWorldAccess": "赛事赛道及极限地形可能不开放或受限制；实际开放、门票、准入和安全信息待核实。",
    "suggestedKind": "暂无专门分类",
    "nearbyCatalogNote": null,
    "sourceStatus": "调研候选，尚未作为新内容接入 Demo",
    "sourceUrls": [
      "https://www.whistlerblackcomb.com/explore-the-resort/discover/wonder-routes.aspx"
    ],
    "coordinateSourceUrls": [],
    "verificationNote": "来源证实雪道或环线；地图锚点为雪场区域估计，非实测；开放、雪况及游戏玩法需核实。"
  }
]);
export const DESTINATION_IMPORTS=deepFreeze([
  {
    "candidateId": "everest-southeast-ridge",
    "placeId": "everest",
    "decision": "existing-poi",
    "note": "复用珠峰峰顶；南坡方案不新增第二个峰顶，也不改变已制作旅程。"
  },
  {
    "candidateId": "kilimanjaro-machame",
    "placeId": "kilimanjaro",
    "decision": "existing-poi",
    "note": "原表缺坐标；复用目录内乞力马扎罗山地参考点，仅关联Machame研究方案，不声明为Machame入口。"
  },
  {
    "candidateId": "aconcagua-normal",
    "placeId": "aconcagua-normal",
    "decision": "workbook-reference",
    "note": "使用UIAA所列Horcones入口，不是阿空加瓜峰顶。",
    "place": {
      "id": "aconcagua-normal",
      "name": "霍尔科内斯 · 阿空加瓜入口",
      "shortName": "霍尔科内斯",
      "lat": -32.81111,
      "lon": -69.94222,
      "kind": "mountain",
      "country": "AR",
      "countryName": "阿根廷",
      "region": "南美洲 · 阿根廷",
      "continent": "south-america",
      "continentName": "南美洲",
      "regionCode": "south-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从入口位置认识山谷与山体的关系。",
      "teaser": "从入口位置认识山谷与山体的关系。",
      "challengeTitle": "霍尔科内斯 · 地点预览",
      "experienceType": "mountaineering",
      "experienceLabel": "登山",
      "activityType": "mountaineering",
      "previewProfile": {
        "activity": "mountaineering",
        "focus": {
          "label": "霍尔科内斯",
          "lat": -32.81111,
          "lon": -69.94222,
          "scope": "trailhead",
          "sourceUrl": "https://www.theuiaa.org/mountain-medicine/aconcagua/"
        },
        "keyPoints": [
          {
            "id": "aconcagua-normal-reference",
            "label": "霍尔科内斯",
            "lat": -32.81111,
            "lon": -69.94222,
            "scope": "trailhead",
            "sourceUrl": "https://www.theuiaa.org/mountain-medicine/aconcagua/"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.theuiaa.org/mountain-medicine/aconcagua/"
        ],
        "coverage": "geographic-reference",
        "limitations": "使用UIAA所列Horcones入口，不是阿空加瓜峰顶。"
      },
      "description": "从入口位置认识山谷与山体的关系。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "trailhead",
      "coordinateType": "WGS84 入口参考点；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://www.theuiaa.org/mountain-medicine/aconcagua/",
      "researchCategory": "登山"
    }
  },
  {
    "candidateId": "denali-west-buttress",
    "placeId": "denali-west-buttress",
    "decision": "workbook-reference",
    "note": "峰顶近似参考点，不是West Buttress路线起点。",
    "place": {
      "id": "denali-west-buttress",
      "name": "德纳利峰",
      "shortName": "德纳利",
      "lat": 63.06917,
      "lon": -151.00639,
      "kind": "mountain",
      "country": "US",
      "countryName": "美国阿拉斯加",
      "region": "北美洲 · 美国阿拉斯加",
      "continent": "north-america",
      "continentName": "北美洲",
      "regionCode": "north-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "转动视角，观察峰体与相邻山脊的高差。",
      "teaser": "转动视角，观察峰体与相邻山脊的高差。",
      "challengeTitle": "德纳利 · 地点预览",
      "experienceType": "mountaineering",
      "experienceLabel": "登山",
      "activityType": "mountaineering",
      "previewProfile": {
        "activity": "mountaineering",
        "focus": {
          "label": "德纳利",
          "lat": 63.06917,
          "lon": -151.00639,
          "scope": "summit",
          "sourceUrl": "https://en.wikipedia.org/wiki/List_of_extreme_points_of_the_United_States"
        },
        "keyPoints": [
          {
            "id": "denali-west-buttress-reference",
            "label": "德纳利",
            "lat": 63.06917,
            "lon": -151.00639,
            "scope": "summit",
            "sourceUrl": "https://en.wikipedia.org/wiki/List_of_extreme_points_of_the_United_States"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/List_of_extreme_points_of_the_United_States",
          "https://home.nps.gov/dena/planyourvisit/expeditionplanning.htm"
        ],
        "coverage": "geographic-reference",
        "limitations": "峰顶近似参考点，不是West Buttress路线起点。"
      },
      "description": "转动视角，观察峰体与相邻山脊的高差。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "summit",
      "coordinateType": "WGS84 峰顶近似参考点；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/List_of_extreme_points_of_the_United_States",
      "researchCategory": "登山"
    }
  },
  {
    "candidateId": "mont-blanc-gouter",
    "placeId": "mont-blanc-gouter",
    "decision": "workbook-reference",
    "note": "峰顶近似参考点；Goûter路线法国侧，跨境峰顶不等于路线已制作。",
    "place": {
      "id": "mont-blanc-gouter",
      "name": "勃朗峰",
      "shortName": "勃朗峰",
      "lat": 45.83278,
      "lon": 6.865,
      "kind": "mountain",
      "country": "FR",
      "countryName": "法国/意大利（路线法国侧）",
      "region": "欧洲 · 法国/意大利（路线法国侧）",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "转动视角，观察峰体与相邻山脊的高差。",
      "teaser": "转动视角，观察峰体与相邻山脊的高差。",
      "challengeTitle": "勃朗峰 · 地点预览",
      "experienceType": "mountaineering",
      "experienceLabel": "登山",
      "activityType": "mountaineering",
      "previewProfile": {
        "activity": "mountaineering",
        "focus": {
          "label": "勃朗峰",
          "lat": 45.83278,
          "lon": 6.865,
          "scope": "summit",
          "sourceUrl": "https://en.wikipedia.org/wiki/Mont_Blanc"
        },
        "keyPoints": [
          {
            "id": "mont-blanc-gouter-reference",
            "label": "勃朗峰",
            "lat": 45.83278,
            "lon": 6.865,
            "scope": "summit",
            "sourceUrl": "https://en.wikipedia.org/wiki/Mont_Blanc"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Mont_Blanc",
          "https://www.chamonix.com/activites/courses-d-alpinisme/ascension-du-mont-blanc"
        ],
        "coverage": "geographic-reference",
        "limitations": "峰顶近似参考点；Goûter路线法国侧，跨境峰顶不等于路线已制作。"
      },
      "description": "转动视角，观察峰体与相邻山脊的高差。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "summit",
      "coordinateType": "WGS84 峰顶近似参考点；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Mont_Blanc",
      "researchCategory": "登山"
    }
  },
  {
    "candidateId": "fuji-yoshida",
    "placeId": "fuji",
    "decision": "existing-poi",
    "note": "复用既有富士山峰顶锚点与id，不把峰顶改成吉田五合目。"
  },
  {
    "candidateId": "cotopaxi-north-normal",
    "placeId": "cotopaxi-north-normal",
    "decision": "workbook-reference",
    "note": "Smithsonian火山参考点，不是北坡线路入口。",
    "place": {
      "id": "cotopaxi-north-normal",
      "name": "科托帕希火山",
      "shortName": "科托帕希",
      "lat": -0.677,
      "lon": -78.436,
      "kind": "mountain",
      "country": "EC",
      "countryName": "厄瓜多尔",
      "region": "南美洲 · 厄瓜多尔",
      "continent": "south-america",
      "continentName": "南美洲",
      "regionCode": "south-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从火山锥体看向周围山地。",
      "teaser": "从火山锥体看向周围山地。",
      "challengeTitle": "科托帕希 · 地点预览",
      "experienceType": "mountaineering",
      "experienceLabel": "登山",
      "activityType": "mountaineering",
      "previewProfile": {
        "activity": "mountaineering",
        "focus": {
          "label": "科托帕希",
          "lat": -0.677,
          "lon": -78.436,
          "scope": "volcano",
          "sourceUrl": "https://volcano.si.edu/volcano.cfm?lang=en&vn=352050"
        },
        "keyPoints": [
          {
            "id": "cotopaxi-north-normal-reference",
            "label": "科托帕希",
            "lat": -0.677,
            "lon": -78.436,
            "scope": "volcano",
            "sourceUrl": "https://volcano.si.edu/volcano.cfm?lang=en&vn=352050"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://volcano.si.edu/volcano.cfm?lang=en&vn=352050",
          "https://www.andeshandbook.org/details/general/275"
        ],
        "coverage": "geographic-reference",
        "limitations": "Smithsonian火山参考点，不是北坡线路入口。"
      },
      "description": "从火山锥体看向周围山地。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "volcano",
      "coordinateType": "WGS84 火山近似参考点；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://volcano.si.edu/volcano.cfm?lang=en&vn=352050",
      "researchCategory": "登山"
    }
  },
  {
    "candidateId": "muztagh-ata-west",
    "placeId": "muztagh-ata-west",
    "decision": "coordinate-added",
    "note": "补入百科所列峰顶参考点，西坡路线尚未定位。",
    "place": {
      "id": "muztagh-ata-west",
      "name": "慕士塔格峰",
      "shortName": "慕士塔格",
      "lat": 38.27833,
      "lon": 75.11583,
      "kind": "mountain",
      "country": "CN",
      "countryName": "中国新疆",
      "region": "亚洲 · 中国新疆",
      "continent": "asia",
      "continentName": "亚洲",
      "regionCode": "asia",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "转动视角，观察峰体与相邻山脊的高差。",
      "teaser": "转动视角，观察峰体与相邻山脊的高差。",
      "challengeTitle": "慕士塔格 · 地点预览",
      "experienceType": "mountaineering",
      "experienceLabel": "登山",
      "activityType": "mountaineering",
      "previewProfile": {
        "activity": "mountaineering",
        "focus": {
          "label": "慕士塔格",
          "lat": 38.27833,
          "lon": 75.11583,
          "scope": "summit",
          "sourceUrl": "https://en.wikipedia.org/wiki/Muztagh_Ata"
        },
        "keyPoints": [
          {
            "id": "muztagh-ata-west-reference",
            "label": "慕士塔格",
            "lat": 38.27833,
            "lon": 75.11583,
            "scope": "summit",
            "sourceUrl": "https://en.wikipedia.org/wiki/Muztagh_Ata"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Muztagh_Ata",
          "https://www.chinamountaineering.org/peaks/muztagh-ata/history/",
          "https://www.cxma.org.cn/field-guides/muztagh-ata"
        ],
        "coverage": "geographic-reference",
        "limitations": "补入百科所列峰顶参考点，西坡路线尚未定位。"
      },
      "description": "转动视角，观察峰体与相邻山脊的高差。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "summit",
      "coordinateType": "WGS84 峰顶近似参考点；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Muztagh_Ata",
      "researchCategory": "登山"
    }
  },
  {
    "candidateId": "huayna-potosi-normal",
    "placeId": "huayna-potosi-normal",
    "decision": "coordinate-added",
    "note": "补入Huayna Potosí峰顶参考点，区别于玻利维亚另一座Wayna Potosí。",
    "place": {
      "id": "huayna-potosi-normal",
      "name": "瓦伊纳波托西峰",
      "shortName": "瓦伊纳波托西",
      "lat": -16.2625,
      "lon": -68.15375,
      "kind": "mountain",
      "country": "BO",
      "countryName": "玻利维亚",
      "region": "南美洲 · 玻利维亚",
      "continent": "south-america",
      "continentName": "南美洲",
      "regionCode": "south-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "转动视角，观察峰体与相邻山脊的高差。",
      "teaser": "转动视角，观察峰体与相邻山脊的高差。",
      "challengeTitle": "瓦伊纳波托西 · 地点预览",
      "experienceType": "mountaineering",
      "experienceLabel": "登山",
      "activityType": "mountaineering",
      "previewProfile": {
        "activity": "mountaineering",
        "focus": {
          "label": "瓦伊纳波托西",
          "lat": -16.2625,
          "lon": -68.15375,
          "scope": "summit",
          "sourceUrl": "https://en.wikipedia.org/wiki/Huayna_Potos%C3%AD"
        },
        "keyPoints": [
          {
            "id": "huayna-potosi-normal-reference",
            "label": "瓦伊纳波托西",
            "lat": -16.2625,
            "lon": -68.15375,
            "scope": "summit",
            "sourceUrl": "https://en.wikipedia.org/wiki/Huayna_Potos%C3%AD"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Huayna_Potos%C3%AD",
          "https://www.andeshandbook.org/montanismo/ruta/252/normal"
        ],
        "coverage": "geographic-reference",
        "limitations": "补入Huayna Potosí峰顶参考点，区别于玻利维亚另一座Wayna Potosí。"
      },
      "description": "转动视角，观察峰体与相邻山脊的高差。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "summit",
      "coordinateType": "WGS84 峰顶近似参考点；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Huayna_Potos%C3%AD",
      "researchCategory": "登山"
    }
  },
  {
    "candidateId": "ojos-del-salado-normal",
    "placeId": "ojos-del-salado-normal",
    "decision": "workbook-reference",
    "note": "Smithsonian火山参考点，不是智利侧线路入口。",
    "place": {
      "id": "ojos-del-salado-normal",
      "name": "奥霍斯德尔萨拉多火山",
      "shortName": "奥霍斯",
      "lat": -27.109,
      "lon": -68.541,
      "kind": "mountain",
      "country": "CL",
      "countryName": "阿根廷/智利（路线智利侧）",
      "region": "南美洲 · 阿根廷/智利（路线智利侧）",
      "continent": "south-america",
      "continentName": "南美洲",
      "regionCode": "south-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从火山锥体看向周围山地。",
      "teaser": "从火山锥体看向周围山地。",
      "challengeTitle": "奥霍斯 · 地点预览",
      "experienceType": "mountaineering",
      "experienceLabel": "登山",
      "activityType": "mountaineering",
      "previewProfile": {
        "activity": "mountaineering",
        "focus": {
          "label": "奥霍斯",
          "lat": -27.109,
          "lon": -68.541,
          "scope": "volcano",
          "sourceUrl": "https://volcano.si.edu/volcano.cfm?lang=en&vn=355130"
        },
        "keyPoints": [
          {
            "id": "ojos-del-salado-normal-reference",
            "label": "奥霍斯",
            "lat": -27.109,
            "lon": -68.541,
            "scope": "volcano",
            "sourceUrl": "https://volcano.si.edu/volcano.cfm?lang=en&vn=355130"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://volcano.si.edu/volcano.cfm?lang=en&vn=355130",
          "https://www.andeshandbook.org/details/general/8"
        ],
        "coverage": "geographic-reference",
        "limitations": "Smithsonian火山参考点，不是智利侧线路入口。"
      },
      "description": "从火山锥体看向周围山地。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "volcano",
      "coordinateType": "WGS84 火山近似参考点；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://volcano.si.edu/volcano.cfm?lang=en&vn=355130",
      "researchCategory": "登山"
    }
  },
  {
    "candidateId": "milford-track",
    "placeId": "milford-track",
    "decision": "workbook-reference",
    "note": "仅观察步道途中的麦金农山口，不将它称为整条步道或起点。",
    "place": {
      "id": "milford-track",
      "name": "麦金农山口 · 米尔福德步道",
      "shortName": "麦金农山口",
      "lat": -44.80194,
      "lon": 167.76611,
      "kind": "wilderness",
      "country": "NZ",
      "countryName": "新西兰",
      "region": "大洋洲 · 新西兰",
      "continent": "oceania",
      "continentName": "大洋洲",
      "regionCode": "oceania",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "在山口观察步道两侧的谷地。",
      "teaser": "在山口观察步道两侧的谷地。",
      "challengeTitle": "麦金农山口 · 地点预览",
      "experienceType": "hiking",
      "experienceLabel": "徒步",
      "activityType": "hiking",
      "previewProfile": {
        "activity": "hiking",
        "focus": {
          "label": "麦金农山口",
          "lat": -44.80194,
          "lon": 167.76611,
          "scope": "route-waypoint",
          "sourceUrl": "https://en.wikipedia.org/wiki/McKinnon_Pass"
        },
        "keyPoints": [
          {
            "id": "milford-track-reference",
            "label": "麦金农山口",
            "lat": -44.80194,
            "lon": 167.76611,
            "scope": "route-waypoint",
            "sourceUrl": "https://en.wikipedia.org/wiki/McKinnon_Pass"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/McKinnon_Pass",
          "https://www.doc.govt.nz/milfordtrack"
        ],
        "coverage": "geographic-reference",
        "limitations": "仅观察步道途中的麦金农山口，不将它称为整条步道或起点。"
      },
      "description": "在山口观察步道两侧的谷地。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "route-waypoint",
      "coordinateType": "WGS84 路线途中地理参考点；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/McKinnon_Pass",
      "researchCategory": "徒步"
    }
  },
  {
    "candidateId": "tongariro-crossing",
    "placeId": "tongariro-crossing",
    "decision": "coordinate-added",
    "note": "补入Mangatepopo Carpark参考点；保留原Tongariro山体点，两者不是同一POI。",
    "place": {
      "id": "tongariro-crossing",
      "name": "曼加特波波 · 穿越入口",
      "shortName": "曼加特波波",
      "lat": -39.144486,
      "lon": 175.58106,
      "kind": "wilderness",
      "country": "NZ",
      "countryName": "新西兰",
      "region": "大洋洲 · 新西兰",
      "continent": "oceania",
      "continentName": "大洋洲",
      "regionCode": "oceania",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从入口位置认识山谷与山体的关系。",
      "teaser": "从入口位置认识山谷与山体的关系。",
      "challengeTitle": "曼加特波波 · 地点预览",
      "experienceType": "hiking",
      "experienceLabel": "徒步",
      "activityType": "hiking",
      "previewProfile": {
        "activity": "hiking",
        "focus": {
          "label": "曼加特波波",
          "lat": -39.144486,
          "lon": 175.58106,
          "scope": "trailhead",
          "sourceUrl": "https://en.wikipedia.org/wiki/Tongariro_Alpine_Crossing"
        },
        "keyPoints": [
          {
            "id": "tongariro-crossing-reference",
            "label": "曼加特波波",
            "lat": -39.144486,
            "lon": 175.58106,
            "scope": "trailhead",
            "sourceUrl": "https://en.wikipedia.org/wiki/Tongariro_Alpine_Crossing"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Tongariro_Alpine_Crossing",
          "https://www.doc.govt.nz/parks-and-recreation/places-to-go/central-north-island/places/tongariro-national-park/things-to-do/tracks/tongariro-alpine-crossing/"
        ],
        "coverage": "geographic-reference",
        "limitations": "补入Mangatepopo Carpark参考点；保留原Tongariro山体点，两者不是同一POI。"
      },
      "description": "从入口位置认识山谷与山体的关系。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "trailhead",
      "coordinateType": "WGS84 入口参考点；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Tongariro_Alpine_Crossing",
      "researchCategory": "徒步"
    }
  },
  {
    "candidateId": "torres-del-paine-w",
    "placeId": "torres-del-paine-w",
    "decision": "coordinate-added",
    "note": "W线只关联Base Torres观景点，不用单点代表全线；市政资料与OSM位置略有差异，采用具名OSM观景点。",
    "place": {
      "id": "torres-del-paine-w",
      "name": "百内塔群 · 山麓观景点",
      "shortName": "百内塔群",
      "lat": -50.94267,
      "lon": -72.94966,
      "kind": "wilderness",
      "country": "CL",
      "countryName": "智利",
      "region": "南美洲 · 智利",
      "continent": "south-america",
      "continentName": "南美洲",
      "regionCode": "south-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从山麓观景点看向塔群与冰蚀山谷。",
      "teaser": "从山麓观景点看向塔群与冰蚀山谷。",
      "challengeTitle": "百内塔群 · 地点预览",
      "experienceType": "hiking",
      "experienceLabel": "徒步",
      "activityType": "hiking",
      "previewProfile": {
        "activity": "hiking",
        "focus": {
          "label": "百内塔群",
          "lat": -50.94267,
          "lon": -72.94966,
          "scope": "viewpoint",
          "sourceUrl": "https://mapcarta.com/es/N349097979"
        },
        "keyPoints": [
          {
            "id": "torres-del-paine-w-reference",
            "label": "百内塔群",
            "lat": -50.94267,
            "lon": -72.94966,
            "scope": "viewpoint",
            "sourceUrl": "https://mapcarta.com/es/N349097979"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://mapcarta.com/es/N349097979",
          "https://www.conaf.cl/parque_nacionales/parque-nacional-torres-del-paine/",
          "https://torresdelpaine.com/en/programs/trekking-programs/"
        ],
        "coverage": "geographic-reference",
        "limitations": "W线只关联Base Torres观景点，不用单点代表全线；市政资料与OSM位置略有差异，采用具名OSM观景点。"
      },
      "description": "从山麓观景点看向塔群与冰蚀山谷。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "viewpoint",
      "coordinateType": "WGS84 观景点参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://mapcarta.com/es/N349097979",
      "researchCategory": "徒步"
    }
  },
  {
    "candidateId": "inca-trail-intipunku",
    "placeId": "inca-trail-intipunku",
    "decision": "coordinate-added",
    "note": "补入Inti Punku遗址参考点，不复用马丘比丘遗址坐标。",
    "place": {
      "id": "inca-trail-intipunku",
      "name": "太阳门 · 印加古道",
      "shortName": "太阳门",
      "lat": -13.169759,
      "lon": -72.533949,
      "kind": "wilderness",
      "country": "PE",
      "countryName": "秘鲁",
      "region": "南美洲 · 秘鲁",
      "continent": "south-america",
      "continentName": "南美洲",
      "regionCode": "south-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "走近地标所在位置，环看街区与周边地形。",
      "teaser": "走近地标所在位置，环看街区与周边地形。",
      "challengeTitle": "太阳门 · 地点预览",
      "experienceType": "hiking",
      "experienceLabel": "徒步",
      "activityType": "hiking",
      "previewProfile": {
        "activity": "hiking",
        "focus": {
          "label": "太阳门",
          "lat": -13.169759,
          "lon": -72.533949,
          "scope": "landmark",
          "sourceUrl": "https://en.wikipedia.org/wiki/Inti_Punku"
        },
        "keyPoints": [
          {
            "id": "inca-trail-intipunku-reference",
            "label": "太阳门",
            "lat": -13.169759,
            "lon": -72.533949,
            "scope": "landmark",
            "sourceUrl": "https://en.wikipedia.org/wiki/Inti_Punku"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Inti_Punku",
          "https://www.peru.travel/es/inspirate/intipunku-la-entrada-principal-a-machupicchu-en-la-epoca-inca"
        ],
        "coverage": "geographic-reference",
        "limitations": "补入Inti Punku遗址参考点，不复用马丘比丘遗址坐标。"
      },
      "description": "走近地标所在位置，环看街区与周边地形。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "landmark",
      "coordinateType": "WGS84 地标参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Inti_Punku",
      "researchCategory": "徒步"
    }
  },
  {
    "candidateId": "tour-du-mont-blanc",
    "placeId": "tour-du-mont-blanc",
    "decision": "coordinate-added",
    "note": "使用公开行程所列莱苏什车站出发参考点，不声明唯一官方入口或170km整线覆盖。",
    "place": {
      "id": "tour-du-mont-blanc",
      "name": "莱苏什车站 · 环勃朗峰参照",
      "shortName": "莱苏什车站",
      "lat": 45.89385,
      "lon": 6.79788,
      "kind": "wilderness",
      "country": "FR",
      "countryName": "法国/意大利/瑞士",
      "region": "欧洲 · 法国/意大利/瑞士",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "在步道端点观察周围地形，认识路线所在环境。",
      "teaser": "在步道端点观察周围地形，认识路线所在环境。",
      "challengeTitle": "莱苏什车站 · 地点预览",
      "experienceType": "hiking",
      "experienceLabel": "徒步",
      "activityType": "hiking",
      "previewProfile": {
        "activity": "hiking",
        "focus": {
          "label": "莱苏什车站",
          "lat": 45.89385,
          "lon": 6.79788,
          "scope": "trailhead-reference",
          "sourceUrl": "https://www.cirkwi.com/fr/circuit/210938-tour-du-mont-blanc-autonomie-totale-etape-1"
        },
        "keyPoints": [
          {
            "id": "tour-du-mont-blanc-reference",
            "label": "莱苏什车站",
            "lat": 45.89385,
            "lon": 6.79788,
            "scope": "trailhead-reference",
            "sourceUrl": "https://www.cirkwi.com/fr/circuit/210938-tour-du-mont-blanc-autonomie-totale-etape-1"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.cirkwi.com/fr/circuit/210938-tour-du-mont-blanc-autonomie-totale-etape-1",
          "https://www2.montourdumontblanc.com/en/home"
        ],
        "coverage": "geographic-reference",
        "limitations": "使用公开行程所列莱苏什车站出发参考点，不声明唯一官方入口或170km整线覆盖。"
      },
      "description": "在步道端点观察周围地形，认识路线所在环境。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "trailhead-reference",
      "coordinateType": "WGS84 步道端点参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://www.cirkwi.com/fr/circuit/210938-tour-du-mont-blanc-autonomie-totale-etape-1",
      "researchCategory": "徒步"
    }
  },
  {
    "candidateId": "west-coast-trail",
    "placeId": "west-coast-trail",
    "decision": "workbook-reference",
    "note": "原表暂定Pachena Bay端点参考，非另一端Gordon River；精确入口仍待复核。",
    "place": {
      "id": "west-coast-trail",
      "name": "帕切纳湾 · 西海岸步道",
      "shortName": "帕切纳湾",
      "lat": 48.792879,
      "lon": -125.115281,
      "kind": "wilderness",
      "country": "CA",
      "countryName": "加拿大",
      "region": "北美洲 · 加拿大",
      "continent": "north-america",
      "continentName": "北美洲",
      "regionCode": "north-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "在步道端点观察周围地形，认识路线所在环境。",
      "teaser": "在步道端点观察周围地形，认识路线所在环境。",
      "challengeTitle": "帕切纳湾 · 地点预览",
      "experienceType": "hiking",
      "experienceLabel": "徒步",
      "activityType": "hiking",
      "previewProfile": {
        "activity": "hiking",
        "focus": {
          "label": "帕切纳湾",
          "lat": 48.792879,
          "lon": -125.115281,
          "scope": "trailhead-reference",
          "sourceUrl": "https://www.outdoorvancouver.ca/west-coast-trail-hike/"
        },
        "keyPoints": [
          {
            "id": "west-coast-trail-reference",
            "label": "帕切纳湾",
            "lat": 48.792879,
            "lon": -125.115281,
            "scope": "trailhead-reference",
            "sourceUrl": "https://www.outdoorvancouver.ca/west-coast-trail-hike/"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.outdoorvancouver.ca/west-coast-trail-hike/",
          "https://www.parks.canada.ca/pn-np/bc/pacificrim/activ/sco-wct"
        ],
        "coverage": "geographic-reference",
        "limitations": "原表暂定Pachena Bay端点参考，非另一端Gordon River；精确入口仍待复核。"
      },
      "description": "在步道端点观察周围地形，认识路线所在环境。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "trailhead-reference",
      "coordinateType": "WGS84 步道端点参考位置；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://www.outdoorvancouver.ca/west-coast-trail-hike/",
      "researchCategory": "徒步"
    }
  },
  {
    "candidateId": "angels-landing",
    "placeId": "angels-landing",
    "decision": "coordinate-added",
    "note": "补入山脊终点参考位置；不是Grotto步道入口。",
    "place": {
      "id": "angels-landing",
      "name": "天使降临 · 山脊",
      "shortName": "天使降临",
      "lat": 37.26944,
      "lon": -112.94806,
      "kind": "wilderness",
      "country": "US",
      "countryName": "美国犹他州",
      "region": "北美洲 · 美国犹他州",
      "continent": "north-america",
      "continentName": "北美洲",
      "regionCode": "north-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "转动视角，观察峰体与相邻山脊的高差。",
      "teaser": "转动视角，观察峰体与相邻山脊的高差。",
      "challengeTitle": "天使降临 · 地点预览",
      "experienceType": "hiking",
      "experienceLabel": "徒步",
      "activityType": "hiking",
      "previewProfile": {
        "activity": "hiking",
        "focus": {
          "label": "天使降临",
          "lat": 37.26944,
          "lon": -112.94806,
          "scope": "summit",
          "sourceUrl": "https://en.wikipedia.org/wiki/Angels_Landing"
        },
        "keyPoints": [
          {
            "id": "angels-landing-reference",
            "label": "天使降临",
            "lat": 37.26944,
            "lon": -112.94806,
            "scope": "summit",
            "sourceUrl": "https://en.wikipedia.org/wiki/Angels_Landing"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Angels_Landing",
          "https://www.nps.gov/thingstodo/hike-angels-landing.htm"
        ],
        "coverage": "geographic-reference",
        "limitations": "补入山脊终点参考位置；不是Grotto步道入口。"
      },
      "description": "转动视角，观察峰体与相邻山脊的高差。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "summit",
      "coordinateType": "WGS84 峰顶近似参考点；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Angels_Landing",
      "researchCategory": "徒步"
    }
  },
  {
    "candidateId": "laugavegur",
    "placeId": "laugavegur",
    "decision": "workbook-reference",
    "note": "原表Landmannalaugar端参考位置，不是整条Laugavegur线路。",
    "place": {
      "id": "laugavegur",
      "name": "兰德曼纳劳卡 · 步道参照",
      "shortName": "兰德曼纳劳卡",
      "lat": 63.9909,
      "lon": -19.0612,
      "kind": "wilderness",
      "country": "IS",
      "countryName": "冰岛",
      "region": "欧洲 · 冰岛",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "在步道端点观察周围地形，认识路线所在环境。",
      "teaser": "在步道端点观察周围地形，认识路线所在环境。",
      "challengeTitle": "兰德曼纳劳卡 · 地点预览",
      "experienceType": "hiking",
      "experienceLabel": "徒步",
      "activityType": "hiking",
      "previewProfile": {
        "activity": "hiking",
        "focus": {
          "label": "兰德曼纳劳卡",
          "lat": 63.9909,
          "lon": -19.0612,
          "scope": "trailhead-reference",
          "sourceUrl": "https://www.laugavegshlaup.is/en/gps-track"
        },
        "keyPoints": [
          {
            "id": "laugavegur-reference",
            "label": "兰德曼纳劳卡",
            "lat": 63.9909,
            "lon": -19.0612,
            "scope": "trailhead-reference",
            "sourceUrl": "https://www.laugavegshlaup.is/en/gps-track"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.laugavegshlaup.is/en/gps-track",
          "https://www.fi.is/en/hiking-trails/trails/laugavegur"
        ],
        "coverage": "geographic-reference",
        "limitations": "原表Landmannalaugar端参考位置，不是整条Laugavegur线路。"
      },
      "description": "在步道端点观察周围地形，认识路线所在环境。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "trailhead-reference",
      "coordinateType": "WGS84 步道端点参考位置；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://www.laugavegshlaup.is/en/gps-track",
      "researchCategory": "徒步"
    }
  },
  {
    "candidateId": "tasmania-overland",
    "placeId": "tasmania-overland",
    "decision": "coordinate-added",
    "note": "补入Ronny Creek Registration Booth参考位置，不以邻近民居代替步道入口。",
    "place": {
      "id": "tasmania-overland",
      "name": "罗尼溪登记亭 · 陆上步道",
      "shortName": "罗尼溪",
      "lat": -41.6358,
      "lon": 145.9492,
      "kind": "wilderness",
      "country": "AU",
      "countryName": "澳大利亚塔斯马尼亚",
      "region": "大洋洲 · 澳大利亚塔斯马尼亚",
      "continent": "oceania",
      "continentName": "大洋洲",
      "regionCode": "oceania",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "在步道端点观察周围地形，认识路线所在环境。",
      "teaser": "在步道端点观察周围地形，认识路线所在环境。",
      "challengeTitle": "罗尼溪 · 地点预览",
      "experienceType": "hiking",
      "experienceLabel": "徒步",
      "activityType": "hiking",
      "previewProfile": {
        "activity": "hiking",
        "focus": {
          "label": "罗尼溪",
          "lat": -41.6358,
          "lon": 145.9492,
          "scope": "trailhead-reference",
          "sourceUrl": "https://mapcarta.com/N647771445"
        },
        "keyPoints": [
          {
            "id": "tasmania-overland-reference",
            "label": "罗尼溪",
            "lat": -41.6358,
            "lon": 145.9492,
            "scope": "trailhead-reference",
            "sourceUrl": "https://mapcarta.com/N647771445"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://mapcarta.com/N647771445",
          "https://parks.tas.gov.au/explore-our-parks/cradle-mountain/overland-track/overland-track-plan-your-trip",
          "https://parks.tas.gov.au/explore-our-parks/cradle-mountain/overland-track"
        ],
        "coverage": "geographic-reference",
        "limitations": "补入Ronny Creek Registration Booth参考位置，不以邻近民居代替步道入口。"
      },
      "description": "在步道端点观察周围地形，认识路线所在环境。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "trailhead-reference",
      "coordinateType": "WGS84 步道端点参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://mapcarta.com/N647771445",
      "researchCategory": "徒步"
    }
  },
  {
    "candidateId": "west-highland-way",
    "placeId": "west-highland-way",
    "decision": "coordinate-added",
    "note": "公开指南N55°56.503′ W04°19.069′换算的起点石碑参考；不是车站或城镇中心。",
    "place": {
      "id": "west-highland-way",
      "name": "米尔盖维 · 起点石碑",
      "shortName": "米尔盖维石碑",
      "lat": 55.941717,
      "lon": -4.317817,
      "kind": "wilderness",
      "country": "GB",
      "countryName": "英国苏格兰",
      "region": "欧洲 · 英国苏格兰",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "在步道端点观察周围地形，认识路线所在环境。",
      "teaser": "在步道端点观察周围地形，认识路线所在环境。",
      "challengeTitle": "米尔盖维石碑 · 地点预览",
      "experienceType": "hiking",
      "experienceLabel": "徒步",
      "activityType": "hiking",
      "previewProfile": {
        "activity": "hiking",
        "focus": {
          "label": "米尔盖维石碑",
          "lat": 55.941717,
          "lon": -4.317817,
          "scope": "trailhead-reference",
          "sourceUrl": "https://trailblazer-guides.com/pdf/15-excerpt-west-highland-way-20221124151410.pdf"
        },
        "keyPoints": [
          {
            "id": "west-highland-way-reference",
            "label": "米尔盖维石碑",
            "lat": 55.941717,
            "lon": -4.317817,
            "scope": "trailhead-reference",
            "sourceUrl": "https://trailblazer-guides.com/pdf/15-excerpt-west-highland-way-20221124151410.pdf"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://trailblazer-guides.com/pdf/15-excerpt-west-highland-way-20221124151410.pdf",
          "https://www.westhighlandway.org/the-route/"
        ],
        "coverage": "geographic-reference",
        "limitations": "公开指南N55°56.503′ W04°19.069′换算的起点石碑参考；不是车站或城镇中心。"
      },
      "description": "在步道端点观察周围地形，认识路线所在环境。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "trailhead-reference",
      "coordinateType": "WGS84 步道端点参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://trailblazer-guides.com/pdf/15-excerpt-west-highland-way-20221124151410.pdf",
      "researchCategory": "徒步"
    }
  },
  {
    "candidateId": "belize-great-blue-hole",
    "placeId": "belize-great-blue-hole",
    "decision": "workbook-reference",
    "note": "蓝洞地理参考，不表示下潜入口、深度模型或水下实景。",
    "place": {
      "id": "belize-great-blue-hole",
      "name": "伯利兹大蓝洞",
      "shortName": "大蓝洞",
      "lat": 17.31528,
      "lon": -87.53444,
      "kind": "diving",
      "country": "BZ",
      "countryName": "伯利兹 Lighthouse Reef",
      "region": "北美洲 · 伯利兹 Lighthouse Reef",
      "continent": "north-america",
      "continentName": "北美洲",
      "regionCode": "north-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从海面或湖面认识潜点与岸线、岛礁的关系。",
      "teaser": "从海面或湖面认识潜点与岸线、岛礁的关系。",
      "challengeTitle": "大蓝洞 · 地点预览",
      "experienceType": "diving",
      "experienceLabel": "潜水",
      "activityType": "diving",
      "previewProfile": {
        "activity": "diving",
        "focus": {
          "label": "大蓝洞",
          "lat": 17.31528,
          "lon": -87.53444,
          "scope": "dive-site",
          "sourceUrl": "https://en.wikipedia.org/wiki/Great_Blue_Hole"
        },
        "keyPoints": [
          {
            "id": "belize-great-blue-hole-reference",
            "label": "大蓝洞",
            "lat": 17.31528,
            "lon": -87.53444,
            "scope": "dive-site",
            "sourceUrl": "https://en.wikipedia.org/wiki/Great_Blue_Hole"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Great_Blue_Hole",
          "https://www.padi.com/dive-site/belize/the-great-blue-hole/"
        ],
        "coverage": "geographic-reference",
        "limitations": "蓝洞地理参考，不表示下潜入口、深度模型或水下实景。"
      },
      "description": "从海面或湖面认识潜点与岸线、岛礁的关系。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "dive-site",
      "coordinateType": "WGS84 潜点近似参考位置；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Great_Blue_Hole",
      "researchCategory": "潜水"
    }
  },
  {
    "candidateId": "palau-blue-corner",
    "placeId": "palau-blue-corner",
    "decision": "workbook-reference",
    "note": "保留原表暂定潜点参考；非船舶系泊或现实下水点。",
    "place": {
      "id": "palau-blue-corner",
      "name": "蓝角 · 帕劳",
      "shortName": "蓝角",
      "lat": 7.13361,
      "lon": 134.22028,
      "kind": "diving",
      "country": "PW",
      "countryName": "帕劳 Ngemelis附近",
      "region": "大洋洲 · 帕劳 Ngemelis附近",
      "continent": "oceania",
      "continentName": "大洋洲",
      "regionCode": "oceania",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从海面或湖面认识潜点与岸线、岛礁的关系。",
      "teaser": "从海面或湖面认识潜点与岸线、岛礁的关系。",
      "challengeTitle": "蓝角 · 地点预览",
      "experienceType": "diving",
      "experienceLabel": "潜水",
      "activityType": "diving",
      "previewProfile": {
        "activity": "diving",
        "focus": {
          "label": "蓝角",
          "lat": 7.13361,
          "lon": 134.22028,
          "scope": "dive-site",
          "sourceUrl": "https://en.wikipedia.org/wiki/Blue_Corner"
        },
        "keyPoints": [
          {
            "id": "palau-blue-corner-reference",
            "label": "蓝角",
            "lat": 7.13361,
            "lon": 134.22028,
            "scope": "dive-site",
            "sourceUrl": "https://en.wikipedia.org/wiki/Blue_Corner"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Blue_Corner",
          "https://blog.padi.com/best-dive-sites-palau/"
        ],
        "coverage": "geographic-reference",
        "limitations": "保留原表暂定潜点参考；非船舶系泊或现实下水点。"
      },
      "description": "从海面或湖面认识潜点与岸线、岛礁的关系。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "dive-site",
      "coordinateType": "WGS84 潜点近似参考位置；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Blue_Corner",
      "researchCategory": "潜水"
    }
  },
  {
    "candidateId": "richelieu-rock",
    "placeId": "richelieu-rock",
    "decision": "workbook-reference",
    "note": "原表中文“石龙岗”与Richelieu Rock不对应，按英文实体展示黎塞留岩礁；保留原名作研究别名。",
    "place": {
      "id": "richelieu-rock",
      "name": "黎塞留岩礁",
      "shortName": "黎塞留岩礁",
      "lat": 9.36333,
      "lon": 98.02194,
      "kind": "diving",
      "country": "TH",
      "countryName": "泰国安达曼海",
      "region": "亚洲 · 泰国安达曼海",
      "continent": "asia",
      "continentName": "亚洲",
      "regionCode": "asia",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从海面或湖面认识潜点与岸线、岛礁的关系。",
      "teaser": "从海面或湖面认识潜点与岸线、岛礁的关系。",
      "challengeTitle": "黎塞留岩礁 · 地点预览",
      "experienceType": "diving",
      "experienceLabel": "潜水",
      "activityType": "diving",
      "previewProfile": {
        "activity": "diving",
        "focus": {
          "label": "黎塞留岩礁",
          "lat": 9.36333,
          "lon": 98.02194,
          "scope": "dive-site",
          "sourceUrl": "https://en.wikipedia.org/wiki/Surin_Islands"
        },
        "keyPoints": [
          {
            "id": "richelieu-rock-reference",
            "label": "黎塞留岩礁",
            "lat": 9.36333,
            "lon": 98.02194,
            "scope": "dive-site",
            "sourceUrl": "https://en.wikipedia.org/wiki/Surin_Islands"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Surin_Islands",
          "https://www.padi.com/dive-site/thailand/richelieu-rock-2/"
        ],
        "coverage": "geographic-reference",
        "limitations": "原表中文“石龙岗”与Richelieu Rock不对应，按英文实体展示黎塞留岩礁；保留原名作研究别名。"
      },
      "description": "从海面或湖面认识潜点与岸线、岛礁的关系。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "dive-site",
      "coordinateType": "WGS84 潜点近似参考位置；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Surin_Islands",
      "researchCategory": "潜水"
    }
  },
  {
    "candidateId": "nusa-penida-manta-point",
    "placeId": "nusa-penida-manta-point",
    "decision": "workbook-reference",
    "note": "保留原表暂定Manta Point位置，不用佩尼达岛中心代替潜点。",
    "place": {
      "id": "nusa-penida-manta-point",
      "name": "曼塔角 · 佩尼达岛",
      "shortName": "曼塔角",
      "lat": -8.7986,
      "lon": 115.5275,
      "kind": "diving",
      "country": "ID",
      "countryName": "印度尼西亚佩尼达岛",
      "region": "亚洲 · 印度尼西亚佩尼达岛",
      "continent": "asia",
      "continentName": "亚洲",
      "regionCode": "asia",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从海面或湖面认识潜点与岸线、岛礁的关系。",
      "teaser": "从海面或湖面认识潜点与岸线、岛礁的关系。",
      "challengeTitle": "曼塔角 · 地点预览",
      "experienceType": "diving",
      "experienceLabel": "潜水",
      "activityType": "diving",
      "previewProfile": {
        "activity": "diving",
        "focus": {
          "label": "曼塔角",
          "lat": -8.7986,
          "lon": 115.5275,
          "scope": "dive-site",
          "sourceUrl": "https://indive.io/sites/nusa-penida-lembongan/manta-point"
        },
        "keyPoints": [
          {
            "id": "nusa-penida-manta-point-reference",
            "label": "曼塔角",
            "lat": -8.7986,
            "lon": 115.5275,
            "scope": "dive-site",
            "sourceUrl": "https://indive.io/sites/nusa-penida-lembongan/manta-point"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://indive.io/sites/nusa-penida-lembongan/manta-point",
          "https://www.padi.com/diving-in/indonesia/nusa-penida/"
        ],
        "coverage": "geographic-reference",
        "limitations": "保留原表暂定Manta Point位置，不用佩尼达岛中心代替潜点。"
      },
      "description": "从海面或湖面认识潜点与岸线、岛礁的关系。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "dive-site",
      "coordinateType": "WGS84 潜点近似参考位置；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://indive.io/sites/nusa-penida-lembongan/manta-point",
      "researchCategory": "潜水"
    }
  },
  {
    "candidateId": "silfra",
    "placeId": "silfra",
    "decision": "coordinate-added",
    "note": "补入PADI潜点地图参考；裂隙范围与现实下水位置另核。",
    "place": {
      "id": "silfra",
      "name": "锡尔弗拉裂隙",
      "shortName": "锡尔弗拉",
      "lat": 64.25525,
      "lon": -21.11688,
      "kind": "diving",
      "country": "IS",
      "countryName": "冰岛辛格韦德利",
      "region": "欧洲 · 冰岛辛格韦德利",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从海面或湖面认识潜点与岸线、岛礁的关系。",
      "teaser": "从海面或湖面认识潜点与岸线、岛礁的关系。",
      "challengeTitle": "锡尔弗拉 · 地点预览",
      "experienceType": "diving",
      "experienceLabel": "潜水",
      "activityType": "diving",
      "previewProfile": {
        "activity": "diving",
        "focus": {
          "label": "锡尔弗拉",
          "lat": 64.25525,
          "lon": -21.11688,
          "scope": "dive-site",
          "sourceUrl": "https://www.padi.com/dive-site/iceland/silfra/"
        },
        "keyPoints": [
          {
            "id": "silfra-reference",
            "label": "锡尔弗拉",
            "lat": 64.25525,
            "lon": -21.11688,
            "scope": "dive-site",
            "sourceUrl": "https://www.padi.com/dive-site/iceland/silfra/"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.padi.com/dive-site/iceland/silfra/",
          "https://www.dive.is/dive-sites/silfra"
        ],
        "coverage": "geographic-reference",
        "limitations": "补入PADI潜点地图参考；裂隙范围与现实下水位置另核。"
      },
      "description": "从海面或湖面认识潜点与岸线、岛礁的关系。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "dive-site",
      "coordinateType": "WGS84 潜点近似参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://www.padi.com/dive-site/iceland/silfra/",
      "researchCategory": "潜水"
    }
  },
  {
    "candidateId": "ss-yongala",
    "placeId": "ss-yongala",
    "decision": "workbook-reference",
    "note": "沉船地理参考；地图只预览海面与周围地形，没有水下模型。",
    "place": {
      "id": "ss-yongala",
      "name": "勇加拉号沉船",
      "shortName": "勇加拉号",
      "lat": -19.30444,
      "lon": 147.62528,
      "kind": "diving",
      "country": "AU",
      "countryName": "澳大利亚昆士兰",
      "region": "大洋洲 · 澳大利亚昆士兰",
      "continent": "oceania",
      "continentName": "大洋洲",
      "regionCode": "oceania",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "在海面定位沉船水域，观察周围海岸与岛礁。",
      "teaser": "在海面定位沉船水域，观察周围海岸与岛礁。",
      "challengeTitle": "勇加拉号 · 地点预览",
      "experienceType": "diving",
      "experienceLabel": "潜水",
      "activityType": "diving",
      "previewProfile": {
        "activity": "diving",
        "focus": {
          "label": "勇加拉号",
          "lat": -19.30444,
          "lon": 147.62528,
          "scope": "wreck",
          "sourceUrl": "https://en.wikipedia.org/wiki/SS_Yongala"
        },
        "keyPoints": [
          {
            "id": "ss-yongala-reference",
            "label": "勇加拉号",
            "lat": -19.30444,
            "lon": 147.62528,
            "scope": "wreck",
            "sourceUrl": "https://en.wikipedia.org/wiki/SS_Yongala"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/SS_Yongala",
          "https://www.yongaladive.com.au/ss-yongala",
          "https://www.padi.com/dive-center/australia/yongala-dive/"
        ],
        "coverage": "geographic-reference",
        "limitations": "沉船地理参考；地图只预览海面与周围地形，没有水下模型。"
      },
      "description": "在海面定位沉船水域，观察周围海岸与岛礁。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "wreck",
      "coordinateType": "WGS84 沉船近似参考位置；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/SS_Yongala",
      "researchCategory": "潜水"
    }
  },
  {
    "candidateId": "ss-thistlegorm",
    "placeId": "ss-thistlegorm",
    "decision": "coordinate-added",
    "note": "补入PADI沉船潜点地图参考；没有水下模型。",
    "place": {
      "id": "ss-thistlegorm",
      "name": "蒂斯特戈姆号沉船",
      "shortName": "蒂斯特戈姆号",
      "lat": 27.8085,
      "lon": 33.91866,
      "kind": "diving",
      "country": "EG",
      "countryName": "埃及红海",
      "region": "非洲 · 埃及红海",
      "continent": "africa",
      "continentName": "非洲",
      "regionCode": "africa",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "在海面定位沉船水域，观察周围海岸与岛礁。",
      "teaser": "在海面定位沉船水域，观察周围海岸与岛礁。",
      "challengeTitle": "蒂斯特戈姆号 · 地点预览",
      "experienceType": "diving",
      "experienceLabel": "潜水",
      "activityType": "diving",
      "previewProfile": {
        "activity": "diving",
        "focus": {
          "label": "蒂斯特戈姆号",
          "lat": 27.8085,
          "lon": 33.91866,
          "scope": "wreck",
          "sourceUrl": "https://www.padi.com/dive-site/egypt/thistlegorm-wreck/"
        },
        "keyPoints": [
          {
            "id": "ss-thistlegorm-reference",
            "label": "蒂斯特戈姆号",
            "lat": 27.8085,
            "lon": 33.91866,
            "scope": "wreck",
            "sourceUrl": "https://www.padi.com/dive-site/egypt/thistlegorm-wreck/"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.padi.com/dive-site/egypt/thistlegorm-wreck/"
        ],
        "coverage": "geographic-reference",
        "limitations": "补入PADI沉船潜点地图参考；没有水下模型。"
      },
      "description": "在海面定位沉船水域，观察周围海岸与岛礁。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "wreck",
      "coordinateType": "WGS84 沉船近似参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://www.padi.com/dive-site/egypt/thistlegorm-wreck/",
      "researchCategory": "潜水"
    }
  },
  {
    "candidateId": "gordon-rocks",
    "placeId": "gordon-rocks",
    "decision": "coordinate-added",
    "note": "PADI地图标注(-0.55480,-90.07141)与具名岩礁OSM点相差约8km。采用OSM岩礁地理参考；潜水入口仍待核，禁止作为导航。",
    "place": {
      "id": "gordon-rocks",
      "name": "戈登岩礁 · 加拉帕戈斯",
      "shortName": "戈登岩礁",
      "lat": -0.56733,
      "lon": -90.14257,
      "kind": "diving",
      "country": "EC",
      "countryName": "厄瓜多尔加拉帕戈斯",
      "region": "南美洲 · 厄瓜多尔加拉帕戈斯",
      "continent": "south-america",
      "continentName": "南美洲",
      "regionCode": "south-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从海面观察岩礁与岛屿的空间关系。",
      "teaser": "从海面观察岩礁与岛屿的空间关系。",
      "challengeTitle": "戈登岩礁 · 地点预览",
      "experienceType": "diving",
      "experienceLabel": "潜水",
      "activityType": "diving",
      "previewProfile": {
        "activity": "diving",
        "focus": {
          "label": "戈登岩礁",
          "lat": -0.56733,
          "lon": -90.14257,
          "scope": "rock-outcrop",
          "sourceUrl": "https://mapcarta.com/N13123255819"
        },
        "keyPoints": [
          {
            "id": "gordon-rocks-reference",
            "label": "戈登岩礁",
            "lat": -0.56733,
            "lon": -90.14257,
            "scope": "rock-outcrop",
            "sourceUrl": "https://mapcarta.com/N13123255819"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://mapcarta.com/N13123255819",
          "https://travel.padi.com/dive-trip/galapagos/gordon-s-rocksroyi-ilil-daibing-yeohaeng-12522/"
        ],
        "coverage": "geographic-reference",
        "limitations": "PADI地图标注(-0.55480,-90.07141)与具名岩礁OSM点相差约8km。采用OSM岩礁地理参考；潜水入口仍待核，禁止作为导航。"
      },
      "description": "从海面观察岩礁与岛屿的空间关系。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "rock-outcrop",
      "coordinateType": "WGS84 具名岩礁参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://mapcarta.com/N13123255819",
      "researchCategory": "潜水"
    }
  },
  {
    "candidateId": "sipadan-barracuda-point",
    "placeId": "sipadan-barracuda-point",
    "decision": "workbook-reference",
    "note": "保留原表暂定潜点位置；不据名称生成水下鱼群、海况或潜水资格。",
    "place": {
      "id": "sipadan-barracuda-point",
      "name": "梭鱼角 · 诗巴丹",
      "shortName": "梭鱼角",
      "lat": 4.12239981,
      "lon": 118.6309967,
      "kind": "diving",
      "country": "MY",
      "countryName": "马来西亚诗巴丹",
      "region": "亚洲 · 马来西亚诗巴丹",
      "continent": "asia",
      "continentName": "亚洲",
      "regionCode": "asia",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从海面或湖面认识潜点与岸线、岛礁的关系。",
      "teaser": "从海面或湖面认识潜点与岸线、岛礁的关系。",
      "challengeTitle": "梭鱼角 · 地点预览",
      "experienceType": "diving",
      "experienceLabel": "潜水",
      "activityType": "diving",
      "previewProfile": {
        "activity": "diving",
        "focus": {
          "label": "梭鱼角",
          "lat": 4.12239981,
          "lon": 118.6309967,
          "scope": "dive-site",
          "sourceUrl": "https://www.scubaspotadvisor.com/en/diving-spots/malaysia/maritime-zone/barracuda-point-sipadan-4891"
        },
        "keyPoints": [
          {
            "id": "sipadan-barracuda-point-reference",
            "label": "梭鱼角",
            "lat": 4.12239981,
            "lon": 118.6309967,
            "scope": "dive-site",
            "sourceUrl": "https://www.scubaspotadvisor.com/en/diving-spots/malaysia/maritime-zone/barracuda-point-sipadan-4891"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.scubaspotadvisor.com/en/diving-spots/malaysia/maritime-zone/barracuda-point-sipadan-4891",
          "https://blog.padi.com/world-class-dive-sites-in-sipadan-malaysia/"
        ],
        "coverage": "geographic-reference",
        "limitations": "保留原表暂定潜点位置；不据名称生成水下鱼群、海况或潜水资格。"
      },
      "description": "从海面或湖面认识潜点与岸线、岛礁的关系。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "dive-site",
      "coordinateType": "WGS84 潜点近似参考位置；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://www.scubaspotadvisor.com/en/diving-spots/malaysia/maritime-zone/barracuda-point-sipadan-4891",
      "researchCategory": "潜水"
    }
  },
  {
    "candidateId": "maaya-thila",
    "placeId": "maaya-thila",
    "decision": "coordinate-added",
    "note": "补入PADI潜点地图参考；不是已制作的海底模型或下水点。",
    "place": {
      "id": "maaya-thila",
      "name": "玛雅提拉礁丘",
      "shortName": "玛雅提拉",
      "lat": 4.09125,
      "lon": 72.8621,
      "kind": "diving",
      "country": "MV",
      "countryName": "马尔代夫北阿里环礁",
      "region": "亚洲 · 马尔代夫北阿里环礁",
      "continent": "asia",
      "continentName": "亚洲",
      "regionCode": "asia",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从海面或湖面认识潜点与岸线、岛礁的关系。",
      "teaser": "从海面或湖面认识潜点与岸线、岛礁的关系。",
      "challengeTitle": "玛雅提拉 · 地点预览",
      "experienceType": "diving",
      "experienceLabel": "潜水",
      "activityType": "diving",
      "previewProfile": {
        "activity": "diving",
        "focus": {
          "label": "玛雅提拉",
          "lat": 4.09125,
          "lon": 72.8621,
          "scope": "dive-site",
          "sourceUrl": "https://www.padi.com/dive-site/maldives/maaya-thila/"
        },
        "keyPoints": [
          {
            "id": "maaya-thila-reference",
            "label": "玛雅提拉",
            "lat": 4.09125,
            "lon": 72.8621,
            "scope": "dive-site",
            "sourceUrl": "https://www.padi.com/dive-site/maldives/maaya-thila/"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.padi.com/dive-site/maldives/maaya-thila/"
        ],
        "coverage": "geographic-reference",
        "limitations": "补入PADI潜点地图参考；不是已制作的海底模型或下水点。"
      },
      "description": "从海面或湖面认识潜点与岸线、岛礁的关系。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "dive-site",
      "coordinateType": "WGS84 潜点近似参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://www.padi.com/dive-site/maldives/maaya-thila/",
      "researchCategory": "潜水"
    }
  },
  {
    "candidateId": "positano-il-san-pietro-court",
    "placeId": "positano-il-san-pietro-court",
    "decision": "workbook-reference",
    "note": "原表坐标是酒店参考而非已核准球场中心；只预览周边海岸。",
    "place": {
      "id": "positano-il-san-pietro-court",
      "name": "圣彼得酒店 · 球场周边",
      "shortName": "圣彼得酒店",
      "lat": 40.6234,
      "lon": 14.5039,
      "kind": "city",
      "country": "IT",
      "countryName": "意大利波西塔诺",
      "region": "欧洲 · 意大利波西塔诺",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "观察场馆周边的山海、街区与场地环境。",
      "teaser": "观察场馆周边的山海、街区与场地环境。",
      "challengeTitle": "圣彼得酒店 · 地点预览",
      "experienceType": "tennis",
      "experienceLabel": "网球",
      "activityType": "tennis",
      "previewProfile": {
        "activity": "tennis",
        "focus": {
          "label": "圣彼得酒店",
          "lat": 40.6234,
          "lon": 14.5039,
          "scope": "venue-reference",
          "sourceUrl": "https://www.relaischateaux.com/details/il-san-pietro-di-positano/"
        },
        "keyPoints": [
          {
            "id": "positano-il-san-pietro-court-reference",
            "label": "圣彼得酒店",
            "lat": 40.6234,
            "lon": 14.5039,
            "scope": "venue-reference",
            "sourceUrl": "https://www.relaischateaux.com/details/il-san-pietro-di-positano/"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.relaischateaux.com/details/il-san-pietro-di-positano/",
          "https://www.ilsanpietro.com/facilities/"
        ],
        "coverage": "surroundings-reference",
        "limitations": "原表坐标是酒店参考而非已核准球场中心；只预览周边海岸。"
      },
      "description": "观察场馆周边的山海、街区与场地环境。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "venue-reference",
      "coordinateType": "WGS84 场馆周边参考位置，非球场中心；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://www.relaischateaux.com/details/il-san-pietro-di-positano/",
      "researchCategory": "网球"
    }
  },
  {
    "candidateId": "capri-quisisana-court",
    "placeId": "capri-quisisana-court",
    "decision": "workbook-reference",
    "note": "原表坐标是酒店参考，网球场精确位置待核。",
    "place": {
      "id": "capri-quisisana-court",
      "name": "奎西萨纳酒店 · 球场周边",
      "shortName": "奎西萨纳酒店",
      "lat": 40.54944,
      "lon": 14.24417,
      "kind": "city",
      "country": "IT",
      "countryName": "意大利卡普里岛",
      "region": "欧洲 · 意大利卡普里岛",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "观察场馆周边的山海、街区与场地环境。",
      "teaser": "观察场馆周边的山海、街区与场地环境。",
      "challengeTitle": "奎西萨纳酒店 · 地点预览",
      "experienceType": "tennis",
      "experienceLabel": "网球",
      "activityType": "tennis",
      "previewProfile": {
        "activity": "tennis",
        "focus": {
          "label": "奎西萨纳酒店",
          "lat": 40.54944,
          "lon": 14.24417,
          "scope": "venue-reference",
          "sourceUrl": "https://en.wikipedia.org/wiki/Grand_Hotel_Quisisana"
        },
        "keyPoints": [
          {
            "id": "capri-quisisana-court-reference",
            "label": "奎西萨纳酒店",
            "lat": 40.54944,
            "lon": 14.24417,
            "scope": "venue-reference",
            "sourceUrl": "https://en.wikipedia.org/wiki/Grand_Hotel_Quisisana"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Grand_Hotel_Quisisana",
          "https://www.quisisana.com/en/luxury-hotel-with-spa-capri/tennis"
        ],
        "coverage": "surroundings-reference",
        "limitations": "原表坐标是酒店参考，网球场精确位置待核。"
      },
      "description": "观察场馆周边的山海、街区与场地环境。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "venue-reference",
      "coordinateType": "WGS84 场馆周边参考位置，非球场中心；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Grand_Hotel_Quisisana",
      "researchCategory": "网球"
    }
  },
  {
    "candidateId": "monte-carlo-country-club",
    "placeId": "monte-carlo-country-club",
    "decision": "workbook-reference",
    "note": "场馆位于法国Roquebrune-Cap-Martin，不因名称归入摩纳哥；中央球场中心未单独测绘。",
    "place": {
      "id": "monte-carlo-country-club",
      "name": "蒙特卡洛乡村俱乐部",
      "shortName": "蒙特卡洛球场",
      "lat": 43.751667,
      "lon": 7.440728,
      "kind": "city",
      "country": "FR",
      "countryName": "法国Roquebrune-Cap-Martin（摩纳哥附近）",
      "region": "欧洲 · 法国Roquebrune-Cap-Martin（摩纳哥附近）",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "观察场馆周边的山海、街区与场地环境。",
      "teaser": "观察场馆周边的山海、街区与场地环境。",
      "challengeTitle": "蒙特卡洛球场 · 地点预览",
      "experienceType": "tennis",
      "experienceLabel": "网球",
      "activityType": "tennis",
      "previewProfile": {
        "activity": "tennis",
        "focus": {
          "label": "蒙特卡洛球场",
          "lat": 43.751667,
          "lon": 7.440728,
          "scope": "venue-reference",
          "sourceUrl": "https://en.wikipedia.org/wiki/Monte_Carlo_Country_Club"
        },
        "keyPoints": [
          {
            "id": "monte-carlo-country-club-reference",
            "label": "蒙特卡洛球场",
            "lat": 43.751667,
            "lon": 7.440728,
            "scope": "venue-reference",
            "sourceUrl": "https://en.wikipedia.org/wiki/Monte_Carlo_Country_Club"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Monte_Carlo_Country_Club",
          "https://montecarlotennismasters.com/en/tournament/tournament-info/",
          "https://www.atptour.com/en/news/atp-50-locations-longform"
        ],
        "coverage": "surroundings-reference",
        "limitations": "场馆位于法国Roquebrune-Cap-Martin，不因名称归入摩纳哥；中央球场中心未单独测绘。"
      },
      "description": "观察场馆周边的山海、街区与场地环境。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "venue-reference",
      "coordinateType": "WGS84 场馆周边参考位置，非球场中心；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Monte_Carlo_Country_Club",
      "researchCategory": "网球"
    }
  },
  {
    "candidateId": "indian-wells-stadium-1",
    "placeId": "indian-wells-stadium-1",
    "decision": "workbook-reference",
    "note": "网球花园场馆参考，不将其称为Stadium 1精确中心。",
    "place": {
      "id": "indian-wells-stadium-1",
      "name": "印第安维尔斯网球花园",
      "shortName": "印第安维尔斯",
      "lat": 33.7240889,
      "lon": -116.3056028,
      "kind": "city",
      "country": "US",
      "countryName": "美国加州",
      "region": "北美洲 · 美国加州",
      "continent": "north-america",
      "continentName": "北美洲",
      "regionCode": "north-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "观察场馆周边的山海、街区与场地环境。",
      "teaser": "观察场馆周边的山海、街区与场地环境。",
      "challengeTitle": "印第安维尔斯 · 地点预览",
      "experienceType": "tennis",
      "experienceLabel": "网球",
      "activityType": "tennis",
      "previewProfile": {
        "activity": "tennis",
        "focus": {
          "label": "印第安维尔斯",
          "lat": 33.7240889,
          "lon": -116.3056028,
          "scope": "venue-reference",
          "sourceUrl": "https://en.wikipedia.org/wiki/Indian_Wells_Tennis_Garden"
        },
        "keyPoints": [
          {
            "id": "indian-wells-stadium-1-reference",
            "label": "印第安维尔斯",
            "lat": 33.7240889,
            "lon": -116.3056028,
            "scope": "venue-reference",
            "sourceUrl": "https://en.wikipedia.org/wiki/Indian_Wells_Tennis_Garden"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Indian_Wells_Tennis_Garden",
          "https://bnpparibasopen.com/news/reigning-champion-iga-swiatek-arrives-in-tennis-paradise"
        ],
        "coverage": "surroundings-reference",
        "limitations": "网球花园场馆参考，不将其称为Stadium 1精确中心。"
      },
      "description": "观察场馆周边的山海、街区与场地环境。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "venue-reference",
      "coordinateType": "WGS84 场馆周边参考位置，非球场中心；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Indian_Wells_Tennis_Garden",
      "researchCategory": "网球"
    }
  },
  {
    "candidateId": "gstaad-open-centre-court",
    "placeId": "gstaad-open-centre-court",
    "decision": "coordinate-added",
    "note": "补入瑞士公开赛具名场馆参考；不是格施塔德城镇中心。",
    "place": {
      "id": "gstaad-open-centre-court",
      "name": "罗伊·埃默森球场",
      "shortName": "埃默森球场",
      "lat": 46.476128,
      "lon": 7.284858,
      "kind": "city",
      "country": "CH",
      "countryName": "瑞士格施塔德",
      "region": "欧洲 · 瑞士格施塔德",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "观察场馆周边的山海、街区与场地环境。",
      "teaser": "观察场馆周边的山海、街区与场地环境。",
      "challengeTitle": "埃默森球场 · 地点预览",
      "experienceType": "tennis",
      "experienceLabel": "网球",
      "activityType": "tennis",
      "previewProfile": {
        "activity": "tennis",
        "focus": {
          "label": "埃默森球场",
          "lat": 46.476128,
          "lon": 7.284858,
          "scope": "venue-reference",
          "sourceUrl": "https://en.wikipedia.org/wiki/Roy_Emerson_Arena"
        },
        "keyPoints": [
          {
            "id": "gstaad-open-centre-court-reference",
            "label": "埃默森球场",
            "lat": 46.476128,
            "lon": 7.284858,
            "scope": "venue-reference",
            "sourceUrl": "https://en.wikipedia.org/wiki/Roy_Emerson_Arena"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Roy_Emerson_Arena",
          "https://swissopengstaad.ch/tournament/about-the-tournament/?lang=en",
          "https://www.atptour.com/En/Tournaments/Gstaad/314/Overview"
        ],
        "coverage": "surroundings-reference",
        "limitations": "补入瑞士公开赛具名场馆参考；不是格施塔德城镇中心。"
      },
      "description": "观察场馆周边的山海、街区与场地环境。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "venue-reference",
      "coordinateType": "WGS84 场馆周边参考位置，非球场中心；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Roy_Emerson_Arena",
      "researchCategory": "网球"
    }
  },
  {
    "candidateId": "kitzbuhel-open-centre-court",
    "placeId": "kitzbuhel-open-centre-court",
    "decision": "workbook-reference",
    "note": "具名网球场馆近似参考；与邻近施特莱夫雪道分别保留。",
    "place": {
      "id": "kitzbuhel-open-centre-court",
      "name": "基茨比厄尔网球场",
      "shortName": "基茨比厄尔球场",
      "lat": 47.44139,
      "lon": 12.40056,
      "kind": "city",
      "country": "AT",
      "countryName": "奥地利基茨比厄尔",
      "region": "欧洲 · 奥地利基茨比厄尔",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "观察场馆周边的山海、街区与场地环境。",
      "teaser": "观察场馆周边的山海、街区与场地环境。",
      "challengeTitle": "基茨比厄尔球场 · 地点预览",
      "experienceType": "tennis",
      "experienceLabel": "网球",
      "activityType": "tennis",
      "previewProfile": {
        "activity": "tennis",
        "focus": {
          "label": "基茨比厄尔球场",
          "lat": 47.44139,
          "lon": 12.40056,
          "scope": "venue-reference",
          "sourceUrl": "https://en.wikipedia.org/wiki/Tennis_Stadium_Kitzb%C3%BChel"
        },
        "keyPoints": [
          {
            "id": "kitzbuhel-open-centre-court-reference",
            "label": "基茨比厄尔球场",
            "lat": 47.44139,
            "lon": 12.40056,
            "scope": "venue-reference",
            "sourceUrl": "https://en.wikipedia.org/wiki/Tennis_Stadium_Kitzb%C3%BChel"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Tennis_Stadium_Kitzb%C3%BChel",
          "https://www.atptour.com/en/tournaments/kizb%C3%BChel/319/overview"
        ],
        "coverage": "surroundings-reference",
        "limitations": "具名网球场馆近似参考；与邻近施特莱夫雪道分别保留。"
      },
      "description": "观察场馆周边的山海、街区与场地环境。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "venue-reference",
      "coordinateType": "WGS84 场馆周边参考位置，非球场中心；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Tennis_Stadium_Kitzb%C3%BChel",
      "researchCategory": "网球"
    }
  },
  {
    "candidateId": "umag-stadium",
    "placeId": "umag-stadium",
    "decision": "workbook-reference",
    "note": "原表暂定具名场馆参考，中央场地边界与入口待核。",
    "place": {
      "id": "umag-stadium",
      "name": "戈兰·伊万尼塞维奇球场",
      "shortName": "乌马格球场",
      "lat": 45.44799861,
      "lon": 13.51910591,
      "kind": "city",
      "country": "HR",
      "countryName": "克罗地亚乌马格",
      "region": "欧洲 · 克罗地亚乌马格",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "观察场馆周边的山海、街区与场地环境。",
      "teaser": "观察场馆周边的山海、街区与场地环境。",
      "challengeTitle": "乌马格球场 · 地点预览",
      "experienceType": "tennis",
      "experienceLabel": "网球",
      "activityType": "tennis",
      "previewProfile": {
        "activity": "tennis",
        "focus": {
          "label": "乌马格球场",
          "lat": 45.44799861,
          "lon": 13.51910591,
          "scope": "venue-reference",
          "sourceUrl": "https://learning-points.net/point/73"
        },
        "keyPoints": [
          {
            "id": "umag-stadium-reference",
            "label": "乌马格球场",
            "lat": 45.44799861,
            "lon": 13.51910591,
            "scope": "venue-reference",
            "sourceUrl": "https://learning-points.net/point/73"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://learning-points.net/point/73",
          "https://umag-ed.atptour.com/en/tournament/courts"
        ],
        "coverage": "surroundings-reference",
        "limitations": "原表暂定具名场馆参考，中央场地边界与入口待核。"
      },
      "description": "观察场馆周边的山海、街区与场地环境。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "venue-reference",
      "coordinateType": "WGS84 场馆周边参考位置，非球场中心；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://learning-points.net/point/73",
      "researchCategory": "网球"
    }
  },
  {
    "candidateId": "kuda-huraa-tennis",
    "placeId": "kuda-huraa-tennis",
    "decision": "coordinate-added",
    "note": "政府测量PSM-5119控制点换算，只作度假村位置参照；球场可能在邻近小岛，精确球场坐标待核，不能称为球场中心。",
    "place": {
      "id": "kuda-huraa-tennis",
      "name": "库达呼拉度假村 · 球场周边",
      "shortName": "库达呼拉",
      "lat": 4.328597,
      "lon": 73.597859,
      "kind": "city",
      "country": "MV",
      "countryName": "马尔代夫",
      "region": "亚洲 · 马尔代夫",
      "continent": "asia",
      "continentName": "亚洲",
      "regionCode": "asia",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "观察场馆周边的山海、街区与场地环境。",
      "teaser": "观察场馆周边的山海、街区与场地环境。",
      "challengeTitle": "库达呼拉 · 地点预览",
      "experienceType": "tennis",
      "experienceLabel": "网球",
      "activityType": "tennis",
      "previewProfile": {
        "activity": "tennis",
        "focus": {
          "label": "库达呼拉",
          "lat": 4.328597,
          "lon": 73.597859,
          "scope": "venue-reference",
          "sourceUrl": "https://www.geomatics.gov.mv/psm/K%20Kudahuraa.pdf"
        },
        "keyPoints": [
          {
            "id": "kuda-huraa-tennis-reference",
            "label": "库达呼拉",
            "lat": 4.328597,
            "lon": 73.597859,
            "scope": "venue-reference",
            "sourceUrl": "https://www.geomatics.gov.mv/psm/K%20Kudahuraa.pdf"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.geomatics.gov.mv/psm/K%20Kudahuraa.pdf",
          "https://www.fourseasons.com/maldiveskh/services-and-amenities/tennis/",
          "https://www.fourseasons.com/maldiveskh/services-and-amenities/"
        ],
        "coverage": "surroundings-reference",
        "limitations": "政府测量PSM-5119控制点换算，只作度假村位置参照；球场可能在邻近小岛，精确球场坐标待核，不能称为球场中心。"
      },
      "description": "观察场馆周边的山海、街区与场地环境。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "venue-reference",
      "coordinateType": "WGS84 场馆周边参考位置，非球场中心；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://www.geomatics.gov.mv/psm/K%20Kudahuraa.pdf",
      "researchCategory": "网球"
    }
  },
  {
    "candidateId": "wimbledon-centre-court",
    "placeId": "wimbledon-centre-court",
    "decision": "workbook-reference",
    "note": "中央球场近似参考；不生成球员、球场模型或赛事。",
    "place": {
      "id": "wimbledon-centre-court",
      "name": "温布尔登中央球场",
      "shortName": "温布尔登",
      "lat": 51.4337444,
      "lon": -0.2140639,
      "kind": "city",
      "country": "GB",
      "countryName": "英国伦敦",
      "region": "欧洲 · 英国伦敦",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "靠近球场位置，观察场馆与城市的关系。",
      "teaser": "靠近球场位置，观察场馆与城市的关系。",
      "challengeTitle": "温布尔登 · 地点预览",
      "experienceType": "tennis",
      "experienceLabel": "网球",
      "activityType": "tennis",
      "previewProfile": {
        "activity": "tennis",
        "focus": {
          "label": "温布尔登",
          "lat": 51.4337444,
          "lon": -0.2140639,
          "scope": "court-reference",
          "sourceUrl": "https://en.wikipedia.org/wiki/Centre_Court"
        },
        "keyPoints": [
          {
            "id": "wimbledon-centre-court-reference",
            "label": "温布尔登",
            "lat": 51.4337444,
            "lon": -0.2140639,
            "scope": "court-reference",
            "sourceUrl": "https://en.wikipedia.org/wiki/Centre_Court"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Centre_Court",
          "https://www.wimbledon.com/pdf/6.%20Media%20Fact%20Sheet%20-%20Grounds%202023.pdf",
          "https://www.wimbledon.com/en_GB/about/grass_courts"
        ],
        "coverage": "geographic-reference",
        "limitations": "中央球场近似参考；不生成球员、球场模型或赛事。"
      },
      "description": "靠近球场位置，观察场馆与城市的关系。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "court-reference",
      "coordinateType": "WGS84 球场近似参考位置；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Centre_Court",
      "researchCategory": "网球"
    }
  },
  {
    "candidateId": "rio-jockey-club-centre-court",
    "placeId": "rio-jockey-club-centre-court",
    "decision": "coordinate-added",
    "note": "补入Jockey Club Brasileiro场馆地理参照，不是Guga Kuerten中央球场中心。官方已公告2027赛场扩建，具体场地布局仍待核。",
    "place": {
      "id": "rio-jockey-club-centre-court",
      "name": "巴西赛马会 · 赛场周边",
      "shortName": "里约网球赛场",
      "lat": -22.97209,
      "lon": -43.22183,
      "kind": "city",
      "country": "BR",
      "countryName": "巴西里约热内卢",
      "region": "南美洲 · 巴西里约热内卢",
      "continent": "south-america",
      "continentName": "南美洲",
      "regionCode": "south-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "观察场馆周边的山海、街区与场地环境。",
      "teaser": "观察场馆周边的山海、街区与场地环境。",
      "challengeTitle": "里约网球赛场 · 地点预览",
      "experienceType": "tennis",
      "experienceLabel": "网球",
      "activityType": "tennis",
      "previewProfile": {
        "activity": "tennis",
        "focus": {
          "label": "里约网球赛场",
          "lat": -22.97209,
          "lon": -43.22183,
          "scope": "venue-reference",
          "sourceUrl": "https://mapcarta.com/pt/W15018420"
        },
        "keyPoints": [
          {
            "id": "rio-jockey-club-centre-court-reference",
            "label": "里约网球赛场",
            "lat": -22.97209,
            "lon": -43.22183,
            "scope": "venue-reference",
            "sourceUrl": "https://mapcarta.com/pt/W15018420"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://mapcarta.com/pt/W15018420",
          "https://www.rioopen.com/pt-br/-/",
          "https://www.atptour.com/en/tournaments/rio%20de%20janeiro/6932/overview"
        ],
        "coverage": "surroundings-reference",
        "limitations": "补入Jockey Club Brasileiro场馆地理参照，不是Guga Kuerten中央球场中心。官方已公告2027赛场扩建，具体场地布局仍待核。"
      },
      "description": "观察场馆周边的山海、街区与场地环境。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "venue-reference",
      "coordinateType": "WGS84 场馆周边参考位置，非球场中心；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://mapcarta.com/pt/W15018420",
      "researchCategory": "网球"
    }
  },
  {
    "candidateId": "citywalk-paris-seine",
    "placeId": "citywalk-paris-seine",
    "decision": "specific-poi",
    "note": "塞纳河岸区域候选落到具名桥梁，不替换既有比尔哈凯姆桥。",
    "place": {
      "id": "citywalk-paris-seine",
      "name": "亚历山大三世桥 · 巴黎",
      "shortName": "亚历山大三世桥",
      "lat": 48.8636,
      "lon": 2.3136,
      "kind": "city",
      "country": "FR",
      "countryName": "法国",
      "region": "欧洲 · 法国",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "走近地标所在位置，环看街区与周边地形。",
      "teaser": "走近地标所在位置，环看街区与周边地形。",
      "challengeTitle": "亚历山大三世桥 · 地点预览",
      "experienceType": "citywalk",
      "experienceLabel": "城市漫步",
      "activityType": "citywalk",
      "previewProfile": {
        "activity": "citywalk",
        "focus": {
          "label": "亚历山大三世桥",
          "lat": 48.8636,
          "lon": 2.3136,
          "scope": "landmark",
          "sourceUrl": "https://en.wikipedia.org/wiki/Pont_Alexandre_III"
        },
        "keyPoints": [
          {
            "id": "citywalk-paris-seine-reference",
            "label": "亚历山大三世桥",
            "lat": 48.8636,
            "lon": 2.3136,
            "scope": "landmark",
            "sourceUrl": "https://en.wikipedia.org/wiki/Pont_Alexandre_III"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Pont_Alexandre_III",
          "https://whc.unesco.org/en/list/600/"
        ],
        "coverage": "geographic-reference",
        "limitations": "塞纳河岸区域候选落到具名桥梁，不替换既有比尔哈凯姆桥。"
      },
      "description": "走近地标所在位置，环看街区与周边地形。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "landmark",
      "coordinateType": "WGS84 地标参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Pont_Alexandre_III",
      "researchCategory": "城市漫步",
      "parentCity": "巴黎"
    }
  },
  {
    "candidateId": "citywalk-kyoto-heritage",
    "placeId": "citywalk-kyoto-heritage",
    "decision": "specific-poi",
    "note": "古都京都遗产区域落到二条城参考点，保留既有清水寺。",
    "place": {
      "id": "citywalk-kyoto-heritage",
      "name": "二条城 · 京都",
      "shortName": "二条城",
      "lat": 35.01417,
      "lon": 135.7475,
      "kind": "city",
      "country": "JP",
      "countryName": "日本",
      "region": "亚洲 · 日本",
      "continent": "asia",
      "continentName": "亚洲",
      "regionCode": "asia",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "走近地标所在位置，环看街区与周边地形。",
      "teaser": "走近地标所在位置，环看街区与周边地形。",
      "challengeTitle": "二条城 · 地点预览",
      "experienceType": "citywalk",
      "experienceLabel": "城市漫步",
      "activityType": "citywalk",
      "previewProfile": {
        "activity": "citywalk",
        "focus": {
          "label": "二条城",
          "lat": 35.01417,
          "lon": 135.7475,
          "scope": "landmark",
          "sourceUrl": "https://en.wikipedia.org/wiki/Nij%C5%8D_Castle"
        },
        "keyPoints": [
          {
            "id": "citywalk-kyoto-heritage-reference",
            "label": "二条城",
            "lat": 35.01417,
            "lon": 135.7475,
            "scope": "landmark",
            "sourceUrl": "https://en.wikipedia.org/wiki/Nij%C5%8D_Castle"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Nij%C5%8D_Castle",
          "https://whc.unesco.org/en/list/688/"
        ],
        "coverage": "geographic-reference",
        "limitations": "古都京都遗产区域落到二条城参考点，保留既有清水寺。"
      },
      "description": "走近地标所在位置，环看街区与周边地形。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "landmark",
      "coordinateType": "WGS84 地标参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Nij%C5%8D_Castle",
      "researchCategory": "城市漫步",
      "parentCity": "京都"
    }
  },
  {
    "candidateId": "citywalk-venice-lagoon",
    "placeId": "citywalk-venice-lagoon",
    "decision": "specific-poi",
    "note": "潟湖古城区域落到具名广场，保留既有里亚托桥。",
    "place": {
      "id": "citywalk-venice-lagoon",
      "name": "圣马可广场 · 威尼斯",
      "shortName": "圣马可广场",
      "lat": 45.43389,
      "lon": 12.33806,
      "kind": "city",
      "country": "IT",
      "countryName": "意大利",
      "region": "欧洲 · 意大利",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "走近地标所在位置，环看街区与周边地形。",
      "teaser": "走近地标所在位置，环看街区与周边地形。",
      "challengeTitle": "圣马可广场 · 地点预览",
      "experienceType": "citywalk",
      "experienceLabel": "城市漫步",
      "activityType": "citywalk",
      "previewProfile": {
        "activity": "citywalk",
        "focus": {
          "label": "圣马可广场",
          "lat": 45.43389,
          "lon": 12.33806,
          "scope": "landmark",
          "sourceUrl": "https://en.wikipedia.org/wiki/Piazza_San_Marco"
        },
        "keyPoints": [
          {
            "id": "citywalk-venice-lagoon-reference",
            "label": "圣马可广场",
            "lat": 45.43389,
            "lon": 12.33806,
            "scope": "landmark",
            "sourceUrl": "https://en.wikipedia.org/wiki/Piazza_San_Marco"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Piazza_San_Marco",
          "https://whc.unesco.org/en/list/394/"
        ],
        "coverage": "geographic-reference",
        "limitations": "潟湖古城区域落到具名广场，保留既有里亚托桥。"
      },
      "description": "走近地标所在位置，环看街区与周边地形。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "landmark",
      "coordinateType": "WGS84 地标参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Piazza_San_Marco",
      "researchCategory": "城市漫步",
      "parentCity": "威尼斯"
    }
  },
  {
    "candidateId": "citywalk-prague-centre",
    "placeId": "citywalk-prague-centre",
    "decision": "specific-poi",
    "note": "历史中心区域落到具名广场，不以城市中心作景点。",
    "place": {
      "id": "citywalk-prague-centre",
      "name": "老城广场 · 布拉格",
      "shortName": "老城广场",
      "lat": 50.087558,
      "lon": 14.420896,
      "kind": "city",
      "country": "CZ",
      "countryName": "捷克",
      "region": "欧洲 · 捷克",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "走近地标所在位置，环看街区与周边地形。",
      "teaser": "走近地标所在位置，环看街区与周边地形。",
      "challengeTitle": "老城广场 · 地点预览",
      "experienceType": "citywalk",
      "experienceLabel": "城市漫步",
      "activityType": "citywalk",
      "previewProfile": {
        "activity": "citywalk",
        "focus": {
          "label": "老城广场",
          "lat": 50.087558,
          "lon": 14.420896,
          "scope": "landmark",
          "sourceUrl": "https://www.oldtown-prague.com/sights/"
        },
        "keyPoints": [
          {
            "id": "citywalk-prague-centre-reference",
            "label": "老城广场",
            "lat": 50.087558,
            "lon": 14.420896,
            "scope": "landmark",
            "sourceUrl": "https://www.oldtown-prague.com/sights/"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.oldtown-prague.com/sights/",
          "https://whc.unesco.org/en/list/616/"
        ],
        "coverage": "geographic-reference",
        "limitations": "历史中心区域落到具名广场，不以城市中心作景点。"
      },
      "description": "走近地标所在位置，环看街区与周边地形。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "landmark",
      "coordinateType": "WGS84 地标参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://www.oldtown-prague.com/sights/",
      "researchCategory": "城市漫步",
      "parentCity": "布拉格"
    }
  },
  {
    "candidateId": "citywalk-hoian-old-town",
    "placeId": "citywalk-hoian-old-town",
    "decision": "specific-poi",
    "note": "会安古镇区域落到来远桥参考位置。",
    "place": {
      "id": "citywalk-hoian-old-town",
      "name": "来远桥 · 会安",
      "shortName": "来远桥",
      "lat": 15.87707,
      "lon": 108.32601,
      "kind": "city",
      "country": "VN",
      "countryName": "越南",
      "region": "亚洲 · 越南",
      "continent": "asia",
      "continentName": "亚洲",
      "regionCode": "asia",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "走近地标所在位置，环看街区与周边地形。",
      "teaser": "走近地标所在位置，环看街区与周边地形。",
      "challengeTitle": "来远桥 · 地点预览",
      "experienceType": "citywalk",
      "experienceLabel": "城市漫步",
      "activityType": "citywalk",
      "previewProfile": {
        "activity": "citywalk",
        "focus": {
          "label": "来远桥",
          "lat": 15.87707,
          "lon": 108.32601,
          "scope": "landmark",
          "sourceUrl": "https://en.wikipedia.org/wiki/Japanese_Bridge"
        },
        "keyPoints": [
          {
            "id": "citywalk-hoian-old-town-reference",
            "label": "来远桥",
            "lat": 15.87707,
            "lon": 108.32601,
            "scope": "landmark",
            "sourceUrl": "https://en.wikipedia.org/wiki/Japanese_Bridge"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Japanese_Bridge",
          "https://whc.unesco.org/en/list/948/"
        ],
        "coverage": "geographic-reference",
        "limitations": "会安古镇区域落到来远桥参考位置。"
      },
      "description": "走近地标所在位置，环看街区与周边地形。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "landmark",
      "coordinateType": "WGS84 地标参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Japanese_Bridge",
      "researchCategory": "城市漫步",
      "parentCity": "会安"
    }
  },
  {
    "candidateId": "citywalk-valparaiso-hills",
    "placeId": "citywalk-valparaiso-hills",
    "decision": "specific-poi",
    "note": "港口山城区域落到Ascensor Artillería参考点；不声明现实开放。",
    "place": {
      "id": "citywalk-valparaiso-hills",
      "name": "炮台山升降机 · 瓦尔帕莱索",
      "shortName": "炮台山升降机",
      "lat": -33.033333,
      "lon": -71.630278,
      "kind": "city",
      "country": "CL",
      "countryName": "智利",
      "region": "南美洲 · 智利",
      "continent": "south-america",
      "continentName": "南美洲",
      "regionCode": "south-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "走近地标所在位置，环看街区与周边地形。",
      "teaser": "走近地标所在位置，环看街区与周边地形。",
      "challengeTitle": "炮台山升降机 · 地点预览",
      "experienceType": "citywalk",
      "experienceLabel": "城市漫步",
      "activityType": "citywalk",
      "previewProfile": {
        "activity": "citywalk",
        "focus": {
          "label": "炮台山升降机",
          "lat": -33.033333,
          "lon": -71.630278,
          "scope": "landmark",
          "sourceUrl": "https://es.wikipedia.org/wiki/Ascensor_Artiller%C3%ADa"
        },
        "keyPoints": [
          {
            "id": "citywalk-valparaiso-hills-reference",
            "label": "炮台山升降机",
            "lat": -33.033333,
            "lon": -71.630278,
            "scope": "landmark",
            "sourceUrl": "https://es.wikipedia.org/wiki/Ascensor_Artiller%C3%ADa"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://es.wikipedia.org/wiki/Ascensor_Artiller%C3%ADa",
          "https://whc.unesco.org/en/list/959/"
        ],
        "coverage": "geographic-reference",
        "limitations": "港口山城区域落到Ascensor Artillería参考点；不声明现实开放。"
      },
      "description": "走近地标所在位置，环看街区与周边地形。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "landmark",
      "coordinateType": "WGS84 地标参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://es.wikipedia.org/wiki/Ascensor_Artiller%C3%ADa",
      "researchCategory": "城市漫步",
      "parentCity": "瓦尔帕莱索"
    }
  },
  {
    "candidateId": "citywalk-istanbul-historic",
    "placeId": "citywalk-istanbul-historic",
    "decision": "specific-poi",
    "note": "历史半岛区域落到具名建筑参考点，不代替整个历史城区。",
    "place": {
      "id": "citywalk-istanbul-historic",
      "name": "圣索菲亚 · 伊斯坦布尔",
      "shortName": "圣索菲亚",
      "lat": 41.00833,
      "lon": 28.98,
      "kind": "city",
      "country": "TR",
      "countryName": "土耳其",
      "region": "欧洲 · 土耳其",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "走近地标所在位置，环看街区与周边地形。",
      "teaser": "走近地标所在位置，环看街区与周边地形。",
      "challengeTitle": "圣索菲亚 · 地点预览",
      "experienceType": "citywalk",
      "experienceLabel": "城市漫步",
      "activityType": "citywalk",
      "previewProfile": {
        "activity": "citywalk",
        "focus": {
          "label": "圣索菲亚",
          "lat": 41.00833,
          "lon": 28.98,
          "scope": "landmark",
          "sourceUrl": "https://en.wikipedia.org/wiki/Hagia_Sophia"
        },
        "keyPoints": [
          {
            "id": "citywalk-istanbul-historic-reference",
            "label": "圣索菲亚",
            "lat": 41.00833,
            "lon": 28.98,
            "scope": "landmark",
            "sourceUrl": "https://en.wikipedia.org/wiki/Hagia_Sophia"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Hagia_Sophia",
          "https://whc.unesco.org/en/list/356/"
        ],
        "coverage": "geographic-reference",
        "limitations": "历史半岛区域落到具名建筑参考点，不代替整个历史城区。"
      },
      "description": "走近地标所在位置，环看街区与周边地形。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "landmark",
      "coordinateType": "WGS84 地标参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Hagia_Sophia",
      "researchCategory": "城市漫步",
      "parentCity": "伊斯坦布尔"
    }
  },
  {
    "candidateId": "citywalk-mexico-centro",
    "placeId": "citywalk-mexico-centro",
    "decision": "specific-poi",
    "note": "历史中心区域落到Zócalo具名广场。",
    "place": {
      "id": "citywalk-mexico-centro",
      "name": "宪法广场 · 墨西哥城",
      "shortName": "宪法广场",
      "lat": 19.43278,
      "lon": -99.13306,
      "kind": "city",
      "country": "MX",
      "countryName": "墨西哥",
      "region": "北美洲 · 墨西哥",
      "continent": "north-america",
      "continentName": "北美洲",
      "regionCode": "north-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "走近地标所在位置，环看街区与周边地形。",
      "teaser": "走近地标所在位置，环看街区与周边地形。",
      "challengeTitle": "宪法广场 · 地点预览",
      "experienceType": "citywalk",
      "experienceLabel": "城市漫步",
      "activityType": "citywalk",
      "previewProfile": {
        "activity": "citywalk",
        "focus": {
          "label": "宪法广场",
          "lat": 19.43278,
          "lon": -99.13306,
          "scope": "landmark",
          "sourceUrl": "https://en.wikipedia.org/wiki/Z%C3%B3calo"
        },
        "keyPoints": [
          {
            "id": "citywalk-mexico-centro-reference",
            "label": "宪法广场",
            "lat": 19.43278,
            "lon": -99.13306,
            "scope": "landmark",
            "sourceUrl": "https://en.wikipedia.org/wiki/Z%C3%B3calo"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Z%C3%B3calo",
          "https://whc.unesco.org/en/list/412/"
        ],
        "coverage": "geographic-reference",
        "limitations": "历史中心区域落到Zócalo具名广场。"
      },
      "description": "走近地标所在位置，环看街区与周边地形。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "landmark",
      "coordinateType": "WGS84 地标参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Z%C3%B3calo",
      "researchCategory": "城市漫步",
      "parentCity": "墨西哥城"
    }
  },
  {
    "candidateId": "citywalk-zanzibar-stone-town",
    "placeId": "citywalk-zanzibar-stone-town",
    "decision": "specific-poi",
    "note": "石头城区域落到古堡参考点；百科与Wikidata锚点略有差异，不声明测绘精度。",
    "place": {
      "id": "citywalk-zanzibar-stone-town",
      "name": "古堡 · 桑给巴尔石头城",
      "shortName": "石头城古堡",
      "lat": -6.16139,
      "lon": 39.18917,
      "kind": "city",
      "country": "TZ",
      "countryName": "坦桑尼亚",
      "region": "非洲 · 坦桑尼亚",
      "continent": "africa",
      "continentName": "非洲",
      "regionCode": "africa",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "走近地标所在位置，环看街区与周边地形。",
      "teaser": "走近地标所在位置，环看街区与周边地形。",
      "challengeTitle": "石头城古堡 · 地点预览",
      "experienceType": "citywalk",
      "experienceLabel": "城市漫步",
      "activityType": "citywalk",
      "previewProfile": {
        "activity": "citywalk",
        "focus": {
          "label": "石头城古堡",
          "lat": -6.16139,
          "lon": 39.18917,
          "scope": "landmark",
          "sourceUrl": "https://en.wikipedia.org/wiki/Old_Fort_of_Zanzibar"
        },
        "keyPoints": [
          {
            "id": "citywalk-zanzibar-stone-town-reference",
            "label": "石头城古堡",
            "lat": -6.16139,
            "lon": 39.18917,
            "scope": "landmark",
            "sourceUrl": "https://en.wikipedia.org/wiki/Old_Fort_of_Zanzibar"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Old_Fort_of_Zanzibar",
          "https://whc.unesco.org/en/list/173/"
        ],
        "coverage": "geographic-reference",
        "limitations": "石头城区域落到古堡参考点；百科与Wikidata锚点略有差异，不声明测绘精度。"
      },
      "description": "走近地标所在位置，环看街区与周边地形。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "landmark",
      "coordinateType": "WGS84 地标参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Old_Fort_of_Zanzibar",
      "researchCategory": "城市漫步",
      "parentCity": "桑给巴尔"
    }
  },
  {
    "candidateId": "citywalk-beijing-central-axis",
    "placeId": "citywalk-beijing-central-axis",
    "decision": "specific-poi",
    "note": "中轴线区域落到天安门城楼参考点，保留既有天坛；不以一个点代表完整中轴线。",
    "place": {
      "id": "citywalk-beijing-central-axis",
      "name": "天安门 · 北京中轴线",
      "shortName": "天安门",
      "lat": 39.907333,
      "lon": 116.391083,
      "kind": "city",
      "country": "CN",
      "countryName": "中国",
      "region": "亚洲 · 中国",
      "continent": "asia",
      "continentName": "亚洲",
      "regionCode": "asia",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "走近地标所在位置，环看街区与周边地形。",
      "teaser": "走近地标所在位置，环看街区与周边地形。",
      "challengeTitle": "天安门 · 地点预览",
      "experienceType": "citywalk",
      "experienceLabel": "城市漫步",
      "activityType": "citywalk",
      "previewProfile": {
        "activity": "citywalk",
        "focus": {
          "label": "天安门",
          "lat": 39.907333,
          "lon": 116.391083,
          "scope": "landmark",
          "sourceUrl": "https://en.wikipedia.org/wiki/Tiananmen"
        },
        "keyPoints": [
          {
            "id": "citywalk-beijing-central-axis-reference",
            "label": "天安门",
            "lat": 39.907333,
            "lon": 116.391083,
            "scope": "landmark",
            "sourceUrl": "https://en.wikipedia.org/wiki/Tiananmen"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Tiananmen",
          "https://whc.unesco.org/en/list/1714/"
        ],
        "coverage": "geographic-reference",
        "limitations": "中轴线区域落到天安门城楼参考点，保留既有天坛；不以一个点代表完整中轴线。"
      },
      "description": "走近地标所在位置，环看街区与周边地形。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "landmark",
      "coordinateType": "WGS84 地标参考位置；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Tiananmen",
      "researchCategory": "城市漫步",
      "parentCity": "北京"
    }
  },
  {
    "candidateId": "surf-ericeira",
    "placeId": "surf-ericeira",
    "decision": "specific-poi",
    "note": "埃里塞拉保护区落到具名海滩；不是浪峰或现实起乘点。",
    "place": {
      "id": "surf-ericeira",
      "name": "里贝拉迪利亚斯海滩",
      "shortName": "里贝拉海滩",
      "lat": 38.987779,
      "lon": -9.419281,
      "kind": "island",
      "country": "PT",
      "countryName": "葡萄牙",
      "region": "欧洲 · 葡萄牙",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "沿岸线转动视角，观察海湾、沙滩与海岬。",
      "teaser": "沿岸线转动视角，观察海湾、沙滩与海岬。",
      "challengeTitle": "里贝拉海滩 · 地点预览",
      "experienceType": "surfing",
      "experienceLabel": "冲浪",
      "activityType": "surfing",
      "previewProfile": {
        "activity": "surfing",
        "focus": {
          "label": "里贝拉海滩",
          "lat": 38.987779,
          "lon": -9.419281,
          "scope": "beach-reference",
          "sourceUrl": "https://euroveloportugal.com/pt/poi/praia-de-ribeira-dilhas"
        },
        "keyPoints": [
          {
            "id": "surf-ericeira-reference",
            "label": "里贝拉海滩",
            "lat": 38.987779,
            "lon": -9.419281,
            "scope": "beach-reference",
            "sourceUrl": "https://euroveloportugal.com/pt/poi/praia-de-ribeira-dilhas"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://euroveloportugal.com/pt/poi/praia-de-ribeira-dilhas",
          "https://www.savethewaves.org/ericeira/"
        ],
        "coverage": "geographic-reference",
        "limitations": "埃里塞拉保护区落到具名海滩；不是浪峰或现实起乘点。"
      },
      "description": "沿岸线转动视角，观察海湾、沙滩与海岬。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "beach-reference",
      "coordinateType": "WGS84 具名海滩参考位置，非浪峰；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://euroveloportugal.com/pt/poi/praia-de-ribeira-dilhas",
      "researchCategory": "冲浪"
    }
  },
  {
    "candidateId": "surf-gold-coast",
    "placeId": "surf-gold-coast",
    "decision": "specific-poi",
    "note": "黄金海岸保护区落到具名岩角；非浪峰位置。",
    "place": {
      "id": "surf-gold-coast",
      "name": "斯纳珀岩 · 黄金海岸",
      "shortName": "斯纳珀岩",
      "lat": -28.1636,
      "lon": 153.5485,
      "kind": "island",
      "country": "AU",
      "countryName": "澳大利亚",
      "region": "大洋洲 · 澳大利亚",
      "continent": "oceania",
      "continentName": "大洋洲",
      "regionCode": "oceania",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从海岸地标看向海面与邻近岸线。",
      "teaser": "从海岸地标看向海面与邻近岸线。",
      "challengeTitle": "斯纳珀岩 · 地点预览",
      "experienceType": "surfing",
      "experienceLabel": "冲浪",
      "activityType": "surfing",
      "previewProfile": {
        "activity": "surfing",
        "focus": {
          "label": "斯纳珀岩",
          "lat": -28.1636,
          "lon": 153.5485,
          "scope": "coastal-landmark",
          "sourceUrl": "https://getfished.fish/qld/snapper-rocks/"
        },
        "keyPoints": [
          {
            "id": "surf-gold-coast-reference",
            "label": "斯纳珀岩",
            "lat": -28.1636,
            "lon": 153.5485,
            "scope": "coastal-landmark",
            "sourceUrl": "https://getfished.fish/qld/snapper-rocks/"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://getfished.fish/qld/snapper-rocks/",
          "https://www.savethewaves.org/gold-coast/"
        ],
        "coverage": "geographic-reference",
        "limitations": "黄金海岸保护区落到具名岩角；非浪峰位置。"
      },
      "description": "从海岸地标看向海面与邻近岸线。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "coastal-landmark",
      "coordinateType": "WGS84 具名海岸地标参考位置，非浪峰；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://getfished.fish/qld/snapper-rocks/",
      "researchCategory": "冲浪"
    }
  },
  {
    "candidateId": "surf-guarda-do-embau",
    "placeId": "surf-guarda-do-embau",
    "decision": "specific-poi",
    "note": "使用地方旅游页面具名海滩参考，不用聚落中心代替海滩。",
    "place": {
      "id": "surf-guarda-do-embau",
      "name": "瓜尔达杜恩巴乌海滩",
      "shortName": "瓜尔达海滩",
      "lat": -27.90428,
      "lon": -48.5917,
      "kind": "island",
      "country": "BR",
      "countryName": "巴西",
      "region": "南美洲 · 巴西",
      "continent": "south-america",
      "continentName": "南美洲",
      "regionCode": "south-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "沿岸线转动视角，观察海湾、沙滩与海岬。",
      "teaser": "沿岸线转动视角，观察海湾、沙滩与海岬。",
      "challengeTitle": "瓜尔达海滩 · 地点预览",
      "experienceType": "surfing",
      "experienceLabel": "冲浪",
      "activityType": "surfing",
      "previewProfile": {
        "activity": "surfing",
        "focus": {
          "label": "瓜尔达海滩",
          "lat": -27.90428,
          "lon": -48.5917,
          "scope": "beach-reference",
          "sourceUrl": "https://visitepaulolopes.com.br/en/o-que-ver/praia-da-guarda-do-embau/"
        },
        "keyPoints": [
          {
            "id": "surf-guarda-do-embau-reference",
            "label": "瓜尔达海滩",
            "lat": -27.90428,
            "lon": -48.5917,
            "scope": "beach-reference",
            "sourceUrl": "https://visitepaulolopes.com.br/en/o-que-ver/praia-da-guarda-do-embau/"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://visitepaulolopes.com.br/en/o-que-ver/praia-da-guarda-do-embau/",
          "https://www.savethewaves.org/guarda-do-embau/"
        ],
        "coverage": "geographic-reference",
        "limitations": "使用地方旅游页面具名海滩参考，不用聚落中心代替海滩。"
      },
      "description": "沿岸线转动视角，观察海湾、沙滩与海岬。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "beach-reference",
      "coordinateType": "WGS84 具名海滩参考位置，非浪峰；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://visitepaulolopes.com.br/en/o-que-ver/praia-da-guarda-do-embau/",
      "researchCategory": "冲浪"
    }
  },
  {
    "candidateId": "surf-huanchaco",
    "placeId": "surf-huanchaco",
    "decision": "specific-poi",
    "note": "万查科区域落到秘鲁旅游部所列码头，不以城镇或错误同名坐标替代海岸；不声明码头开放。",
    "place": {
      "id": "surf-huanchaco",
      "name": "万查科码头 · 海岸",
      "shortName": "万查科码头",
      "lat": -8.0783475,
      "lon": -79.121645,
      "kind": "island",
      "country": "PE",
      "countryName": "秘鲁",
      "region": "南美洲 · 秘鲁",
      "continent": "south-america",
      "continentName": "南美洲",
      "regionCode": "south-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从海岸地标看向海面与邻近岸线。",
      "teaser": "从海岸地标看向海面与邻近岸线。",
      "challengeTitle": "万查科码头 · 地点预览",
      "experienceType": "surfing",
      "experienceLabel": "冲浪",
      "activityType": "surfing",
      "previewProfile": {
        "activity": "surfing",
        "focus": {
          "label": "万查科码头",
          "lat": -8.0783475,
          "lon": -79.121645,
          "scope": "coastal-landmark",
          "sourceUrl": "https://transparencia.mincetur.gob.pe/documentos/newweb/portals/0/transparencia/pmi/Anexo_4-CPS-CB-ZonaDesarrolloTuristico-14102025.pdf"
        },
        "keyPoints": [
          {
            "id": "surf-huanchaco-reference",
            "label": "万查科码头",
            "lat": -8.0783475,
            "lon": -79.121645,
            "scope": "coastal-landmark",
            "sourceUrl": "https://transparencia.mincetur.gob.pe/documentos/newweb/portals/0/transparencia/pmi/Anexo_4-CPS-CB-ZonaDesarrolloTuristico-14102025.pdf"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://transparencia.mincetur.gob.pe/documentos/newweb/portals/0/transparencia/pmi/Anexo_4-CPS-CB-ZonaDesarrolloTuristico-14102025.pdf",
          "https://www.savethewaves.org/huanchaco/"
        ],
        "coverage": "geographic-reference",
        "limitations": "万查科区域落到秘鲁旅游部所列码头，不以城镇或错误同名坐标替代海岸；不声明码头开放。"
      },
      "description": "从海岸地标看向海面与邻近岸线。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "coastal-landmark",
      "coordinateType": "WGS84 具名海岸地标参考位置，非浪峰；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://transparencia.mincetur.gob.pe/documentos/newweb/portals/0/transparencia/pmi/Anexo_4-CPS-CB-ZonaDesarrolloTuristico-14102025.pdf",
      "researchCategory": "冲浪"
    }
  },
  {
    "candidateId": "surf-malibu",
    "placeId": "surf-malibu",
    "decision": "specific-poi",
    "note": "马里布保护区落到Surfrider Beach具名海滩参考，非现实起乘点。",
    "place": {
      "id": "surf-malibu",
      "name": "冲浪者海滩 · 马里布",
      "shortName": "冲浪者海滩",
      "lat": 34.03333,
      "lon": -118.67917,
      "kind": "island",
      "country": "US",
      "countryName": "美国",
      "region": "北美洲 · 美国",
      "continent": "north-america",
      "continentName": "北美洲",
      "regionCode": "north-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "沿岸线转动视角，观察海湾、沙滩与海岬。",
      "teaser": "沿岸线转动视角，观察海湾、沙滩与海岬。",
      "challengeTitle": "冲浪者海滩 · 地点预览",
      "experienceType": "surfing",
      "experienceLabel": "冲浪",
      "activityType": "surfing",
      "previewProfile": {
        "activity": "surfing",
        "focus": {
          "label": "冲浪者海滩",
          "lat": 34.03333,
          "lon": -118.67917,
          "scope": "beach-reference",
          "sourceUrl": "https://en.wikipedia.org/wiki/Malibu_Lagoon_State_Beach"
        },
        "keyPoints": [
          {
            "id": "surf-malibu-reference",
            "label": "冲浪者海滩",
            "lat": 34.03333,
            "lon": -118.67917,
            "scope": "beach-reference",
            "sourceUrl": "https://en.wikipedia.org/wiki/Malibu_Lagoon_State_Beach"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://en.wikipedia.org/wiki/Malibu_Lagoon_State_Beach",
          "https://www.savethewaves.org/malibu/"
        ],
        "coverage": "geographic-reference",
        "limitations": "马里布保护区落到Surfrider Beach具名海滩参考，非现实起乘点。"
      },
      "description": "沿岸线转动视角，观察海湾、沙滩与海岬。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "beach-reference",
      "coordinateType": "WGS84 具名海滩参考位置，非浪峰；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://en.wikipedia.org/wiki/Malibu_Lagoon_State_Beach",
      "researchCategory": "冲浪"
    }
  },
  {
    "candidateId": "surf-noosa",
    "placeId": "surf-noosa",
    "decision": "specific-poi",
    "note": "公开冲浪目录26°23.069′S 153°5.634′E换算；原来源标明Approximate，非精确起乘点。",
    "place": {
      "id": "surf-noosa",
      "name": "第一岬角 · 努沙海岸",
      "shortName": "努沙第一岬角",
      "lat": -26.384483,
      "lon": 153.0939,
      "kind": "island",
      "country": "AU",
      "countryName": "澳大利亚",
      "region": "大洋洲 · 澳大利亚",
      "continent": "oceania",
      "continentName": "大洋洲",
      "regionCode": "oceania",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从海岸地标看向海面与邻近岸线。",
      "teaser": "从海岸地标看向海面与邻近岸线。",
      "challengeTitle": "努沙第一岬角 · 地点预览",
      "experienceType": "surfing",
      "experienceLabel": "冲浪",
      "activityType": "surfing",
      "previewProfile": {
        "activity": "surfing",
        "focus": {
          "label": "努沙第一岬角",
          "lat": -26.384483,
          "lon": 153.0939,
          "scope": "coastal-landmark",
          "sourceUrl": "https://wannasurf.com/spot/Australia_Pacific/Australia/QLD/Sunshine_Coast/noosa_first_point/"
        },
        "keyPoints": [
          {
            "id": "surf-noosa-reference",
            "label": "努沙第一岬角",
            "lat": -26.384483,
            "lon": 153.0939,
            "scope": "coastal-landmark",
            "sourceUrl": "https://wannasurf.com/spot/Australia_Pacific/Australia/QLD/Sunshine_Coast/noosa_first_point/"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://wannasurf.com/spot/Australia_Pacific/Australia/QLD/Sunshine_Coast/noosa_first_point/",
          "https://www.savethewaves.org/noosa/"
        ],
        "coverage": "geographic-reference",
        "limitations": "公开冲浪目录26°23.069′S 153°5.634′E换算；原来源标明Approximate，非精确起乘点。"
      },
      "description": "从海岸地标看向海面与邻近岸线。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "coastal-landmark",
      "coordinateType": "WGS84 具名海岸地标参考位置，非浪峰；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://wannasurf.com/spot/Australia_Pacific/Australia/QLD/Sunshine_Coast/noosa_first_point/",
      "researchCategory": "冲浪"
    }
  },
  {
    "candidateId": "surf-north-devon",
    "placeId": "surf-north-devon",
    "decision": "specific-poi",
    "note": "北德文海岸区域落到具名海滩，不代表整个海岸保护区。",
    "place": {
      "id": "surf-north-devon",
      "name": "克罗伊德海滩 · 北德文",
      "shortName": "克罗伊德海滩",
      "lat": 51.13048,
      "lon": -4.24079,
      "kind": "island",
      "country": "GB",
      "countryName": "英国",
      "region": "欧洲 · 英国",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "沿岸线转动视角，观察海湾、沙滩与海岬。",
      "teaser": "沿岸线转动视角，观察海湾、沙滩与海岬。",
      "challengeTitle": "克罗伊德海滩 · 地点预览",
      "experienceType": "surfing",
      "experienceLabel": "冲浪",
      "activityType": "surfing",
      "previewProfile": {
        "activity": "surfing",
        "focus": {
          "label": "克罗伊德海滩",
          "lat": 51.13048,
          "lon": -4.24079,
          "scope": "beach-reference",
          "sourceUrl": "https://mapcarta.com/W428800947"
        },
        "keyPoints": [
          {
            "id": "surf-north-devon-reference",
            "label": "克罗伊德海滩",
            "lat": 51.13048,
            "lon": -4.24079,
            "scope": "beach-reference",
            "sourceUrl": "https://mapcarta.com/W428800947"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://mapcarta.com/W428800947",
          "https://www.savethewaves.org/north-devon/"
        ],
        "coverage": "geographic-reference",
        "limitations": "北德文海岸区域落到具名海滩，不代表整个海岸保护区。"
      },
      "description": "沿岸线转动视角，观察海湾、沙滩与海岬。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "beach-reference",
      "coordinateType": "WGS84 具名海滩参考位置，非浪峰；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://mapcarta.com/W428800947",
      "researchCategory": "冲浪"
    }
  },
  {
    "candidateId": "surf-playa-hermosa",
    "placeId": "surf-playa-hermosa",
    "decision": "specific-poi",
    "note": "采用Garabito的Playa Hermosa海滩参考，区别于哥斯达黎加其他同名海滩。",
    "place": {
      "id": "surf-playa-hermosa",
      "name": "埃尔莫萨海滩 · 加拉维托",
      "shortName": "埃尔莫萨海滩",
      "lat": 9.576397,
      "lon": -84.606346,
      "kind": "island",
      "country": "CR",
      "countryName": "哥斯达黎加",
      "region": "北美洲 · 哥斯达黎加",
      "continent": "north-america",
      "continentName": "北美洲",
      "regionCode": "north-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "沿岸线转动视角，观察海湾、沙滩与海岬。",
      "teaser": "沿岸线转动视角，观察海湾、沙滩与海岬。",
      "challengeTitle": "埃尔莫萨海滩 · 地点预览",
      "experienceType": "surfing",
      "experienceLabel": "冲浪",
      "activityType": "surfing",
      "previewProfile": {
        "activity": "surfing",
        "focus": {
          "label": "埃尔莫萨海滩",
          "lat": 9.576397,
          "lon": -84.606346,
          "scope": "beach-reference",
          "sourceUrl": "https://costaricainfolink.com/es/playa-hermosa-en-puntarenas-costa-rica/"
        },
        "keyPoints": [
          {
            "id": "surf-playa-hermosa-reference",
            "label": "埃尔莫萨海滩",
            "lat": 9.576397,
            "lon": -84.606346,
            "scope": "beach-reference",
            "sourceUrl": "https://costaricainfolink.com/es/playa-hermosa-en-puntarenas-costa-rica/"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://costaricainfolink.com/es/playa-hermosa-en-puntarenas-costa-rica/",
          "https://www.savethewaves.org/playa-hermosa/"
        ],
        "coverage": "geographic-reference",
        "limitations": "采用Garabito的Playa Hermosa海滩参考，区别于哥斯达黎加其他同名海滩。"
      },
      "description": "沿岸线转动视角，观察海湾、沙滩与海岬。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "beach-reference",
      "coordinateType": "WGS84 具名海滩参考位置，非浪峰；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://costaricainfolink.com/es/playa-hermosa-en-puntarenas-costa-rica/",
      "researchCategory": "冲浪"
    }
  },
  {
    "candidateId": "surf-punta-de-lobos",
    "placeId": "surf-punta-de-lobos",
    "decision": "specific-poi",
    "note": "采用智利Pichilemu海岬，区别于阿根廷、秘鲁、墨西哥同名地点。",
    "place": {
      "id": "surf-punta-de-lobos",
      "name": "洛沃斯角 · 皮奇莱穆",
      "shortName": "洛沃斯角",
      "lat": -34.42545,
      "lon": -72.04893,
      "kind": "island",
      "country": "CL",
      "countryName": "智利",
      "region": "南美洲 · 智利",
      "continent": "south-america",
      "continentName": "南美洲",
      "regionCode": "south-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从海岸地标看向海面与邻近岸线。",
      "teaser": "从海岸地标看向海面与邻近岸线。",
      "challengeTitle": "洛沃斯角 · 地点预览",
      "experienceType": "surfing",
      "experienceLabel": "冲浪",
      "activityType": "surfing",
      "previewProfile": {
        "activity": "surfing",
        "focus": {
          "label": "洛沃斯角",
          "lat": -34.42545,
          "lon": -72.04893,
          "scope": "coastal-landmark",
          "sourceUrl": "https://mapcarta.com/es/20111194"
        },
        "keyPoints": [
          {
            "id": "surf-punta-de-lobos-reference",
            "label": "洛沃斯角",
            "lat": -34.42545,
            "lon": -72.04893,
            "scope": "coastal-landmark",
            "sourceUrl": "https://mapcarta.com/es/20111194"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://mapcarta.com/es/20111194",
          "https://www.savethewaves.org/punta-de-lobos/"
        ],
        "coverage": "geographic-reference",
        "limitations": "采用智利Pichilemu海岬，区别于阿根廷、秘鲁、墨西哥同名地点。"
      },
      "description": "从海岸地标看向海面与邻近岸线。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "coastal-landmark",
      "coordinateType": "WGS84 具名海岸地标参考位置，非浪峰；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://mapcarta.com/es/20111194",
      "researchCategory": "冲浪"
    }
  },
  {
    "candidateId": "surf-santa-cruz",
    "placeId": "surf-santa-cruz",
    "decision": "specific-poi",
    "note": "圣克鲁兹保护区落到具名海岸地理参照；不声明精确浪峰或适宜海况。",
    "place": {
      "id": "surf-santa-cruz",
      "name": "斯蒂默巷 · 圣克鲁兹海岸",
      "shortName": "斯蒂默巷",
      "lat": 36.95384,
      "lon": -122.02413,
      "kind": "island",
      "country": "US",
      "countryName": "美国",
      "region": "北美洲 · 美国",
      "continent": "north-america",
      "continentName": "北美洲",
      "regionCode": "north-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从海岸地标看向海面与邻近岸线。",
      "teaser": "从海岸地标看向海面与邻近岸线。",
      "challengeTitle": "斯蒂默巷 · 地点预览",
      "experienceType": "surfing",
      "experienceLabel": "冲浪",
      "activityType": "surfing",
      "previewProfile": {
        "activity": "surfing",
        "focus": {
          "label": "斯蒂默巷",
          "lat": 36.95384,
          "lon": -122.02413,
          "scope": "coastal-landmark",
          "sourceUrl": "https://mapcarta.com/23143216"
        },
        "keyPoints": [
          {
            "id": "surf-santa-cruz-reference",
            "label": "斯蒂默巷",
            "lat": 36.95384,
            "lon": -122.02413,
            "scope": "coastal-landmark",
            "sourceUrl": "https://mapcarta.com/23143216"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://mapcarta.com/23143216",
          "https://www.savethewaves.org/santa-cruz/"
        ],
        "coverage": "geographic-reference",
        "limitations": "圣克鲁兹保护区落到具名海岸地理参照；不声明精确浪峰或适宜海况。"
      },
      "description": "从海岸地标看向海面与邻近岸线。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "coastal-landmark",
      "coordinateType": "WGS84 具名海岸地标参考位置，非浪峰；不是现实导航或完整路线",
      "coordinateStatus": "source-reference",
      "geoSourceUrl": "https://mapcarta.com/23143216",
      "researchCategory": "冲浪"
    }
  },
  {
    "candidateId": "ski-streif",
    "placeId": "ski-streif",
    "decision": "workbook-reference",
    "note": "原表雪场区域近似锚点；雪道起终点与赛事布局尚未核准。",
    "place": {
      "id": "ski-streif",
      "name": "施特莱夫 · 哈嫩卡姆山域",
      "shortName": "施特莱夫",
      "lat": 47.446,
      "lon": 12.371,
      "kind": "polar",
      "country": "AT",
      "countryName": "奥地利",
      "region": "欧洲 · 奥地利",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从雪场所在山域观察山脊、坡面与溪谷。",
      "teaser": "从雪场所在山域观察山脊、坡面与溪谷。",
      "challengeTitle": "施特莱夫 · 地点预览",
      "experienceType": "skiing",
      "experienceLabel": "滑雪雪道",
      "activityType": "skiing",
      "previewProfile": {
        "activity": "skiing",
        "focus": {
          "label": "施特莱夫",
          "lat": 47.446,
          "lon": 12.371,
          "scope": "ski-area",
          "sourceUrl": "https://www.kitzski.at/media/blaetterkataloge/winterinfoplan-2025-26-en.pdf"
        },
        "keyPoints": [
          {
            "id": "ski-streif-reference",
            "label": "施特莱夫",
            "lat": 47.446,
            "lon": 12.371,
            "scope": "ski-area",
            "sourceUrl": "https://www.kitzski.at/media/blaetterkataloge/winterinfoplan-2025-26-en.pdf"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.kitzski.at/media/blaetterkataloge/winterinfoplan-2025-26-en.pdf"
        ],
        "coverage": "surroundings-reference",
        "limitations": "原表雪场区域近似锚点；雪道起终点与赛事布局尚未核准。"
      },
      "description": "从雪场所在山域观察山脊、坡面与溪谷。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "ski-area",
      "coordinateType": "WGS84 雪场区域近似参考，非雪道起终点；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://www.kitzski.at/media/blaetterkataloge/winterinfoplan-2025-26-en.pdf",
      "researchCategory": "滑雪雪道"
    }
  },
  {
    "candidateId": "ski-lauberhorn",
    "placeId": "ski-lauberhorn",
    "decision": "workbook-reference",
    "note": "原表山域近似锚点；没有制作或核准速降线路。",
    "place": {
      "id": "ski-lauberhorn",
      "name": "劳伯霍恩 · 山域预览",
      "shortName": "劳伯霍恩",
      "lat": 46.606,
      "lon": 7.956,
      "kind": "polar",
      "country": "CH",
      "countryName": "瑞士",
      "region": "欧洲 · 瑞士",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从雪场所在山域观察山脊、坡面与溪谷。",
      "teaser": "从雪场所在山域观察山脊、坡面与溪谷。",
      "challengeTitle": "劳伯霍恩 · 地点预览",
      "experienceType": "skiing",
      "experienceLabel": "滑雪雪道",
      "activityType": "skiing",
      "previewProfile": {
        "activity": "skiing",
        "focus": {
          "label": "劳伯霍恩",
          "lat": 46.606,
          "lon": 7.956,
          "scope": "ski-area",
          "sourceUrl": "https://www.jungfrau.ch/en-gb/jungfrau-ski-region/grindelwald-wengen/lauberhorn-race-track/"
        },
        "keyPoints": [
          {
            "id": "ski-lauberhorn-reference",
            "label": "劳伯霍恩",
            "lat": 46.606,
            "lon": 7.956,
            "scope": "ski-area",
            "sourceUrl": "https://www.jungfrau.ch/en-gb/jungfrau-ski-region/grindelwald-wengen/lauberhorn-race-track/"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.jungfrau.ch/en-gb/jungfrau-ski-region/grindelwald-wengen/lauberhorn-race-track/"
        ],
        "coverage": "surroundings-reference",
        "limitations": "原表山域近似锚点；没有制作或核准速降线路。"
      },
      "description": "从雪场所在山域观察山脊、坡面与溪谷。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "ski-area",
      "coordinateType": "WGS84 雪场区域近似参考，非雪道起终点；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://www.jungfrau.ch/en-gb/jungfrau-ski-region/grindelwald-wengen/lauberhorn-race-track/",
      "researchCategory": "滑雪雪道"
    }
  },
  {
    "candidateId": "ski-bellevarde",
    "placeId": "ski-bellevarde",
    "decision": "workbook-reference",
    "note": "原表雪场区域参考；不将瓦勒迪泽尔区域点称为整条Face雪道。",
    "place": {
      "id": "ski-bellevarde",
      "name": "贝勒瓦德 · 山域预览",
      "shortName": "贝勒瓦德",
      "lat": 45.45,
      "lon": 6.98,
      "kind": "polar",
      "country": "FR",
      "countryName": "法国",
      "region": "欧洲 · 法国",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从雪场所在山域观察山脊、坡面与溪谷。",
      "teaser": "从雪场所在山域观察山脊、坡面与溪谷。",
      "challengeTitle": "贝勒瓦德 · 地点预览",
      "experienceType": "skiing",
      "experienceLabel": "滑雪雪道",
      "activityType": "skiing",
      "previewProfile": {
        "activity": "skiing",
        "focus": {
          "label": "贝勒瓦德",
          "lat": 45.45,
          "lon": 6.98,
          "scope": "ski-area",
          "sourceUrl": "https://reservation.valdisere.com/ouverture-de-la-face.html"
        },
        "keyPoints": [
          {
            "id": "ski-bellevarde-reference",
            "label": "贝勒瓦德",
            "lat": 45.45,
            "lon": 6.98,
            "scope": "ski-area",
            "sourceUrl": "https://reservation.valdisere.com/ouverture-de-la-face.html"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://reservation.valdisere.com/ouverture-de-la-face.html"
        ],
        "coverage": "surroundings-reference",
        "limitations": "原表雪场区域参考；不将瓦勒迪泽尔区域点称为整条Face雪道。"
      },
      "description": "从雪场所在山域观察山脊、坡面与溪谷。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "ski-area",
      "coordinateType": "WGS84 雪场区域近似参考，非雪道起终点；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://reservation.valdisere.com/ouverture-de-la-face.html",
      "researchCategory": "滑雪雪道"
    }
  },
  {
    "candidateId": "ski-peak-to-creek",
    "placeId": "whistler-creekside-ski-area",
    "decision": "workbook-reference",
    "note": "Peak to Creek与Dave Murray原表共用雪场锚点，合为一处雪场预览；保留两个研究候选，精确雪道尚待定位。",
    "place": {
      "id": "whistler-creekside-ski-area",
      "name": "惠斯勒山 · 溪谷雪场",
      "shortName": "惠斯勒雪场",
      "lat": 50.08,
      "lon": -122.96,
      "kind": "polar",
      "country": "CA",
      "countryName": "加拿大",
      "region": "北美洲 · 加拿大",
      "continent": "north-america",
      "continentName": "北美洲",
      "regionCode": "north-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从雪场所在山域观察山脊、坡面与溪谷。",
      "teaser": "从雪场所在山域观察山脊、坡面与溪谷。",
      "challengeTitle": "惠斯勒雪场 · 地点预览",
      "experienceType": "skiing",
      "experienceLabel": "滑雪雪道",
      "activityType": "skiing",
      "previewProfile": {
        "activity": "skiing",
        "focus": {
          "label": "惠斯勒雪场",
          "lat": 50.08,
          "lon": -122.96,
          "scope": "ski-area",
          "sourceUrl": "https://www.whistlerblackcomb.com/explore-the-resort/discover/wonder-routes.aspx"
        },
        "keyPoints": [
          {
            "id": "whistler-creekside-ski-area-reference",
            "label": "惠斯勒雪场",
            "lat": 50.08,
            "lon": -122.96,
            "scope": "ski-area",
            "sourceUrl": "https://www.whistlerblackcomb.com/explore-the-resort/discover/wonder-routes.aspx"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.whistlerblackcomb.com/explore-the-resort/discover/wonder-routes.aspx"
        ],
        "coverage": "surroundings-reference",
        "limitations": "Peak to Creek与Dave Murray原表共用雪场锚点，合为一处雪场预览；保留两个研究候选，精确雪道尚待定位。"
      },
      "description": "从雪场所在山域观察山脊、坡面与溪谷。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "ski-area",
      "coordinateType": "WGS84 雪场区域近似参考，非雪道起终点；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://www.whistlerblackcomb.com/explore-the-resort/discover/wonder-routes.aspx",
      "researchCategory": "滑雪雪道"
    }
  },
  {
    "candidateId": "ski-corbets",
    "placeId": "ski-corbets",
    "decision": "workbook-reference",
    "note": "原表杰克逊霍尔雪场区域参考；不是已核准雪槽入口。",
    "place": {
      "id": "ski-corbets",
      "name": "科贝特雪槽 · 杰克逊霍尔",
      "shortName": "科贝特雪槽",
      "lat": 43.59,
      "lon": -110.83,
      "kind": "polar",
      "country": "US",
      "countryName": "美国",
      "region": "北美洲 · 美国",
      "continent": "north-america",
      "continentName": "北美洲",
      "regionCode": "north-america",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从雪场所在山域观察山脊、坡面与溪谷。",
      "teaser": "从雪场所在山域观察山脊、坡面与溪谷。",
      "challengeTitle": "科贝特雪槽 · 地点预览",
      "experienceType": "skiing",
      "experienceLabel": "滑雪雪道",
      "activityType": "skiing",
      "previewProfile": {
        "activity": "skiing",
        "focus": {
          "label": "科贝特雪槽",
          "lat": 43.59,
          "lon": -110.83,
          "scope": "ski-area",
          "sourceUrl": "https://www.jacksonhole.com/corbets-couloir"
        },
        "keyPoints": [
          {
            "id": "ski-corbets-reference",
            "label": "科贝特雪槽",
            "lat": 43.59,
            "lon": -110.83,
            "scope": "ski-area",
            "sourceUrl": "https://www.jacksonhole.com/corbets-couloir"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.jacksonhole.com/corbets-couloir"
        ],
        "coverage": "surroundings-reference",
        "limitations": "原表杰克逊霍尔雪场区域参考；不是已核准雪槽入口。"
      },
      "description": "从雪场所在山域观察山脊、坡面与溪谷。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "ski-area",
      "coordinateType": "WGS84 雪场区域近似参考，非雪道起终点；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://www.jacksonhole.com/corbets-couloir",
      "researchCategory": "滑雪雪道"
    }
  },
  {
    "candidateId": "ski-hirafu-super",
    "placeId": "niseko-hirafu-ski-area",
    "decision": "workbook-reference",
    "note": "Super与Family原表共用雪场锚点，合为一处预览；不抖动坐标伪造两条雪道位置。",
    "place": {
      "id": "niseko-hirafu-ski-area",
      "name": "二世古比罗夫 · 雪场",
      "shortName": "比罗夫雪场",
      "lat": 42.86,
      "lon": 140.7,
      "kind": "polar",
      "country": "JP",
      "countryName": "日本",
      "region": "亚洲 · 日本",
      "continent": "asia",
      "continentName": "亚洲",
      "regionCode": "asia",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从雪场所在山域观察山脊、坡面与溪谷。",
      "teaser": "从雪场所在山域观察山脊、坡面与溪谷。",
      "challengeTitle": "比罗夫雪场 · 地点预览",
      "experienceType": "skiing",
      "experienceLabel": "滑雪雪道",
      "activityType": "skiing",
      "previewProfile": {
        "activity": "skiing",
        "focus": {
          "label": "比罗夫雪场",
          "lat": 42.86,
          "lon": 140.7,
          "scope": "ski-area",
          "sourceUrl": "https://www.niseko.ne.jp/ja/map/grand-hirafu/"
        },
        "keyPoints": [
          {
            "id": "niseko-hirafu-ski-area-reference",
            "label": "比罗夫雪场",
            "lat": 42.86,
            "lon": 140.7,
            "scope": "ski-area",
            "sourceUrl": "https://www.niseko.ne.jp/ja/map/grand-hirafu/"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.niseko.ne.jp/ja/map/grand-hirafu/"
        ],
        "coverage": "surroundings-reference",
        "limitations": "Super与Family原表共用雪场锚点，合为一处预览；不抖动坐标伪造两条雪道位置。"
      },
      "description": "从雪场所在山域观察山脊、坡面与溪谷。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "ski-area",
      "coordinateType": "WGS84 雪场区域近似参考，非雪道起终点；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://www.niseko.ne.jp/ja/map/grand-hirafu/",
      "researchCategory": "滑雪雪道"
    }
  },
  {
    "candidateId": "ski-hirafu-family",
    "placeId": "niseko-hirafu-ski-area",
    "decision": "shared-area",
    "note": "与Super候选同一雪场区域参考，路线身份保留在研究候选中。"
  },
  {
    "candidateId": "ski-white-ring",
    "placeId": "ski-white-ring",
    "decision": "workbook-reference",
    "note": "白环含多段雪道及缆车；本点仅作山域参考，没有环线路径。",
    "place": {
      "id": "ski-white-ring",
      "name": "莱希—祖尔斯 · 白环山域",
      "shortName": "白环山域",
      "lat": 47.21,
      "lon": 10.14,
      "kind": "polar",
      "country": "AT",
      "countryName": "奥地利",
      "region": "欧洲 · 奥地利",
      "continent": "europe",
      "continentName": "欧洲",
      "regionCode": "europe",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从雪场所在山域观察山脊、坡面与溪谷。",
      "teaser": "从雪场所在山域观察山脊、坡面与溪谷。",
      "challengeTitle": "白环山域 · 地点预览",
      "experienceType": "skiing",
      "experienceLabel": "滑雪雪道",
      "activityType": "skiing",
      "previewProfile": {
        "activity": "skiing",
        "focus": {
          "label": "白环山域",
          "lat": 47.21,
          "lon": 10.14,
          "scope": "ski-area",
          "sourceUrl": "https://www.skiarlberg.at/en/lech-zuers/winter/highlights-in-the-ski-resort/the-white-ring"
        },
        "keyPoints": [
          {
            "id": "ski-white-ring-reference",
            "label": "白环山域",
            "lat": 47.21,
            "lon": 10.14,
            "scope": "ski-area",
            "sourceUrl": "https://www.skiarlberg.at/en/lech-zuers/winter/highlights-in-the-ski-resort/the-white-ring"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://www.skiarlberg.at/en/lech-zuers/winter/highlights-in-the-ski-resort/the-white-ring"
        ],
        "coverage": "surroundings-reference",
        "limitations": "白环含多段雪道及缆车；本点仅作山域参考，没有环线路径。"
      },
      "description": "从雪场所在山域观察山脊、坡面与溪谷。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "ski-area",
      "coordinateType": "WGS84 雪场区域近似参考，非雪道起终点；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://www.skiarlberg.at/en/lech-zuers/winter/highlights-in-the-ski-resort/the-white-ring",
      "researchCategory": "滑雪雪道"
    }
  },
  {
    "candidateId": "ski-yanqing-rock",
    "placeId": "ski-yanqing-rock",
    "decision": "workbook-reference",
    "note": "原表雪场区域近似锚点，Rock赛道起终点与现实开放状态尚未核准。",
    "place": {
      "id": "ski-yanqing-rock",
      "name": "延庆高山滑雪中心 · 山域",
      "shortName": "延庆滑雪中心",
      "lat": 40.53,
      "lon": 115.79,
      "kind": "polar",
      "country": "CN",
      "countryName": "中国",
      "region": "亚洲 · 中国",
      "continent": "asia",
      "continentName": "亚洲",
      "regionCode": "asia",
      "playable": false,
      "contentStatus": "concept",
      "previewOnly": true,
      "photo": null,
      "photoCredit": null,
      "sourceUrl": null,
      "abilities": [],
      "skills": [],
      "duration": "仅地点预览",
      "subtitle": "从雪场所在山域观察山脊、坡面与溪谷。",
      "teaser": "从雪场所在山域观察山脊、坡面与溪谷。",
      "challengeTitle": "延庆滑雪中心 · 地点预览",
      "experienceType": "skiing",
      "experienceLabel": "滑雪雪道",
      "activityType": "skiing",
      "previewProfile": {
        "activity": "skiing",
        "focus": {
          "label": "延庆滑雪中心",
          "lat": 40.53,
          "lon": 115.79,
          "scope": "ski-area",
          "sourceUrl": "https://medias3.fis-ski.com/pdf/2022/AL/2421/2022AL2421RLR0.pdf"
        },
        "keyPoints": [
          {
            "id": "ski-yanqing-rock-reference",
            "label": "延庆滑雪中心",
            "lat": 40.53,
            "lon": 115.79,
            "scope": "ski-area",
            "sourceUrl": "https://medias3.fis-ski.com/pdf/2022/AL/2421/2022AL2421RLR0.pdf"
          }
        ],
        "route": null,
        "extent": null,
        "heading": null,
        "sourceUrls": [
          "https://medias3.fis-ski.com/pdf/2022/AL/2421/2022AL2421RLR0.pdf"
        ],
        "coverage": "surroundings-reference",
        "limitations": "原表雪场区域近似锚点，Rock赛道起终点与现实开放状态尚未核准。"
      },
      "description": "从雪场所在山域观察山脊、坡面与溪谷。 本版开放地点预览，互动路线筹备中。",
      "locationScope": "ski-area",
      "coordinateType": "WGS84 雪场区域近似参考，非雪道起终点；不是现实导航或完整路线",
      "coordinateStatus": "workbook-approximate",
      "geoSourceUrl": "https://medias3.fis-ski.com/pdf/2022/AL/2421/2022AL2421RLR0.pdf",
      "researchCategory": "滑雪雪道"
    }
  },
  {
    "candidateId": "ski-dave-murray",
    "placeId": "whistler-creekside-ski-area",
    "decision": "shared-area",
    "note": "与Peak to Creek同一雪场区域参考，保留研究候选，不伪造独立雪道坐标。"
  }
]);
export const DESTINATION_ACTIVITY_TYPES=deepFreeze([
  {
    "id": "mountaineering",
    "label": "登山"
  },
  {
    "id": "hiking",
    "label": "徒步"
  },
  {
    "id": "diving",
    "label": "潜水"
  },
  {
    "id": "tennis",
    "label": "网球"
  },
  {
    "id": "citywalk",
    "label": "城市漫步"
  },
  {
    "id": "surfing",
    "label": "冲浪"
  },
  {
    "id": "skiing",
    "label": "滑雪雪道"
  }
]);

// WGS84 degrees. Null route/extent/heading means unknown, never zero or an
// invitation to fabricate a traced route, surveyed footprint or field bearing.
function existingPreviewProfile(place){
 const activity={mountain:'mountaineering',city:'citywalk',island:'hiking',wilderness:'hiking',polar:'hiking',diving:'diving'}[place.kind]||'hiking';
 const focus={label:place.shortName||place.name,lat:place.lat,lon:place.lon,scope:place.locationScope||'existing-geographic-anchor',sourceUrl:place.geoSourceUrl||null};
 return {activity,focus,keyPoints:[],route:null,extent:null,heading:null,sourceUrls:[place.geoSourceUrl].filter(Boolean),coverage:'existing-geographic-reference',limitations:place.coordinateType||'既有地理参考点，非现实导航'};
}

export function expandDestinationCatalog(basePlaces){
 const places=basePlaces.map(place=>({...place,previewProfile:existingPreviewProfile(place)})),byId=new Map(places.map(place=>[place.id,place])),candidatesById=new Map(DESTINATION_CANDIDATES.map(candidate=>[candidate.id,candidate]));
 for(const imported of DESTINATION_IMPORTS){
  let place=byId.get(imported.placeId);
  if(!place){if(!imported.place)throw Error('Missing destination '+imported.placeId);place={...imported.place};places.push(place);byId.set(place.id,place);}
  const candidate=candidatesById.get(imported.candidateId);
  place.researchCandidateIds=[...(place.researchCandidateIds||[]),candidate.id];
  place.researchCategories=[...new Set([...(place.researchCategories||[]),candidate.category])];
  place.searchAliases=[...(place.searchAliases||[]),candidate.name,candidate.englishName];
  place.researchSourceUrls=[...new Set([...(place.researchSourceUrls||[]),...candidate.sourceUrls])];
  if(imported.decision==='existing-poi')place.previewProfile={...place.previewProfile,limitations:imported.note,sourceUrls:[...new Set([...place.previewProfile.sourceUrls,...candidate.sourceUrls,...candidate.coordinateSourceUrls])]};
 }
 return places;
}
