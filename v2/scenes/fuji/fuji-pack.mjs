// Mount Fuji (日本富士山 · 3,776m) Declarative Mountain Expedition Pack (fuji-pack.mjs)
// Built strictly via the `mountain-expedition-forge` Skill on 100% real GSI 10m DEM + Esri World Imagery:
//   - Yoshida Trail 5th Station (2,295m) -> 6th -> 7th -> 8.5th Goraikokan -> 9th Night -> Ohachimeguri Crater -> Kengamine (3,776m)
//   - 5 Acts / 6 Curated Stages (~1,310m walkable arc) + smooth 4.3s 3D aerial ridge flyovers + 1:1 full climb mode
//   - 12 analytical C2 "Compress -> Reveal" micro-relief overlooks & crater rims
//   - 28 rich Wonders across 5 categories (ecology / relic / hazard / human / vista) + 5 Crest Cinema reveals + 8 radio beats + 3 shelters
//   - 14 CC0 1.0 PBR GLB wildlife (Sika Deer, Red Fox, Pack Horses, Soaring Hawks) + 24 role-matched PBR human NPCs
//   - Bespoke Fuji cultural landmarks (4 Vermilion Torii, 5 Yamagoya Huts, Kengamine Monument & Radar Dome, Conifer Belt, Stone Lanterns)
//   - 60Hz Alpine Skiing + Barometric Paragliding + 4 Curated Fuji Freeride Drop-in Lines + 10-Track Japanese Pentatonic Soundtrack

import { FUJI_SOUNDTRACK } from './fuji-soundtrack.mjs?build=fuji-forge-12';
import { buildFujiLandmarks } from './fuji-landmarks.mjs?build=fuji-forge-12';

const SURVEY_URL = new URL('../../../assets/mountains/fuji/mountain-survey.json?build=fuji-forge-12', import.meta.url).href;
const NPC_BASE_URL = new URL('../../../assets/mountains/fuji/npcs/', import.meta.url).href;

// Exact DEM-baked Freeride Line corridors (verified 100% downhill on GSI 10m DEM)
const HOEI_BOWL_PTS = [
  { x: 734.5, z: 489.3 },
  { x: 1097.3, z: 934.0 },
  { x: 1369.3, z: 1378.8 },
  { x: 1759.2, z: 1823.6 },
  { x: 2366.8, z: 2346.2 },
  { x: 3001.6, z: 2846.6 },
];

const SUBASHIRI_CHUTE_PTS = [
  { x: 961.2, z: -767.2 },
  { x: 1550.7, z: -911.8 },
  { x: 2276.1, z: -1067.5 },
  { x: 3092.3, z: -1245.4 },
  { x: 3953.8, z: -1467.8 },
  { x: 4860.6, z: -1712.4 },
];

export const FUJI_PACK = {
  id: 'fuji',
  name: '日本富士山',
  shortName: '富士山',
  subtitleEn: 'MOUNT FUJI · YOSHIDA TRAIL TO KENGAMINE 3,776M',
  regionLabel: '日本 · 山梨 / 静冈 · 富士箱根伊豆国立公园',
  openingTagline: '穿过五合目冷杉晨雾与朱漆鸟居，沿吉田古道直上星夜火龙，于剑峰 3,776m 迎破晓御来光',
  summitAltM: 3776,
  baseAltM: 2295,
  baseLabel: '吉田五合目',
  cairnLabel: '积石塚',
  radioDefaultSpeaker: '吉田山岳向导 · 佐藤',
  surveyUrl: SURVEY_URL,
  npcAssetBaseUrl: NPC_BASE_URL,
  soundtrack: FUJI_SOUNDTRACK,
  buildCustomLandmarks: buildFujiLandmarks,

  geo: {
    lat: 35.3606,
    lon: 138.7274,
    utcOffsetH: 9.0,
    date: '2026-07-24',
  },

  biome: {
    cloudTopY: 4600,
    treeLineM: 2335,
    snowLineM: 3340,
    peakFireAltM: 3120,
    valleyAltM: 1120,
    snowStrength: 0.94,
    volcanicMode: 1.0,
    urbanFoothills: 1.0,
    rockColor: '#45403e',
    scoriaColor: '#7a4432',
    forestColor: '#1d3a20',
    snowTint: '#eef5fc',
    peakFireColor: '#f2582c',
  },

  atmosphere: {
    vistaArchetype: 'volcanic_sea_metro',
    cloudSeaAltM: 1680,
    cloudSeaInnerClearR: 2650,
    summitAltM: 3776,
    capCloudOffset: [200, 3915, -180],
    // Exact ENE bearing toward Greater Tokyo / Yokohama / Kanto Plain (67.5 deg) for night skyglow & cloud underside bounce!
    urbanGlowDir: [0.92, -0.38, 1.0],
    // 360° real-bearing distant alpine ranges (superseded seamlessly by baked 330km real-DEM+sat+urban horizon-vista.webp!)
    horizonRanges: [
      { name: '南阿尔卑斯连峰', azDeg: 288, halfWidthDeg: 38, peakAltM: 4720, baseAltM: 1450, snowCap: 0.72, freq: 1.35, seed: 1.2 },
      { name: '八ヶ岳连峰', azDeg: 336, halfWidthDeg: 28, peakAltM: 4460, baseAltM: 1450, snowCap: 0.56, freq: 1.65, seed: 3.1 },
      { name: '御坂与奥秩父山地', azDeg: 26, halfWidthDeg: 36, peakAltM: 3960, baseAltM: 1400, snowCap: 0.28, freq: 1.25, seed: 5.4 },
      { name: '丹泽与箱根外轮山', azDeg: 102, halfWidthDeg: 38, peakAltM: 3680, baseAltM: 1350, snowCap: 0.16, freq: 1.10, seed: 7.2 },
      { name: '伊豆半岛天城连山', azDeg: 158, halfWidthDeg: 28, peakAltM: 3320, baseAltM: 1300, snowCap: 0.08, freq: 1.15, seed: 2.3 },
    ],
  },

  // 3D Horizon Peak, Bay & Ultra-Far Megalopolis Directional Callouts (projected with exact Earth curvature!)
  distantLandmarks: [
    { id: 'lm-kengamine', name: '剑峰 · 日本最高峰', elevLabel: '3,776 m', x: 0, y: 3845, z: 0, minDistM: 320 },
    { id: 'lm-hoei', name: '宝永第一火口', elevLabel: '2,693 m', x: 1420, y: 2820, z: 1460, minDistM: 480 },
    { id: 'lm-yamanakako', name: '山中湖', elevLabel: '982 m', x: 13294, y: 1250, z: -6160, minDistM: 1200 },
    { id: 'lm-kawaguchiko', name: '河口湖', elevLabel: '833 m', x: 2503, y: 1120, z: -17168, minDistM: 1200 },
    { id: 'lm-saiko', name: '西湖 · 青木原树海', elevLabel: '902 m', x: -3573, y: 1180, z: -15278, minDistM: 1200 },
    { id: 'lm-tokyo', name: '东京都市圈 · 东京湾', elevLabel: '约 95 km', x: 87500, y: 1220, z: -36600, minDistM: 2500 },
    { id: 'lm-yokohama', name: '横滨 · 相模湾', elevLabel: '约 82 km', x: 78000, y: 980, z: -4200, minDistM: 2500 },
    { id: 'lm-hakone', name: '箱根外轮山 · 芦之湖', elevLabel: '1,438 m', x: 26600, y: 1560, z: 14500, minDistM: 2000 },
    { id: 'lm-izu', name: '伊豆半岛 · 天城山', elevLabel: '1,406 m', x: 24800, y: 1480, z: 55400, minDistM: 2500 },
    { id: 'lm-suruga', name: '骏河湾 · 太平洋', elevLabel: '海平面', x: -5800, y: 420, z: 36500, minDistM: 2000 },
    { id: 'lm-kofu', name: '甲府盆地', elevLabel: '约 36 km', x: -14400, y: 420, z: -33500, minDistM: 2000 },
    { id: 'lm-minami-alps', name: '南阿尔卑斯连峰', elevLabel: '3,193 m', x: -49500, y: 3420, z: -16200, minDistM: 2000 },
    { id: 'lm-yatsugatake', name: '八ヶ岳连峰', elevLabel: '2,899 m', x: -17200, y: 3080, z: -45500, minDistM: 2000 },
  ],

  // On-mountain aerial Panorama (`P`) anchored stage & peak pins (Everest Panorama parity!)
  panoramaLandmarks: [
    { id: 'pano-5th', name: '吉田五合目', elevLabel: '2,295 m', x: 512, y: 2350, z: -3800, minDistM: 120 },
    { id: 'pano-6th', name: '六合目安全指导中心', elevLabel: '2,371 m', x: 1305, y: 2435, z: -3025, minDistM: 140 },
    { id: 'pano-7th', name: '七合目 · 鸟居庄', elevLabel: '2,808 m', x: 1211, y: 2875, z: -2020, minDistM: 160 },
    { id: 'pano-8th', name: '八合五勺 · 御来光馆', elevLabel: '3,482 m', x: 840, y: 3395, z: -1020, minDistM: 180 },
    { id: 'pano-summit', name: '剑峰 · 日本最高峰', elevLabel: '3,776 m', x: 45, y: 3860, z: -55, minDistM: 180 },
  ],

  lightingMoods: [
    { id: 'dawn', label: '御来光破晓', hour: 5.38, grade: { exposure: 1.24, bloom: 0.34, shafts: 0.44, clarity: 0.34, shadowBlue: 1.04, warmth: 1.34 } },
    { id: 'morning', label: '五湖晴晨', hour: 9.35, grade: { exposure: 1.20, bloom: 0.22, shafts: 0.28, clarity: 0.38, shadowBlue: 0.94, warmth: 1.08 } },
    { id: 'akafuji', label: '赤富士晨辉', hour: 4.98, grade: { exposure: 1.28, bloom: 0.38, shafts: 0.48, clarity: 0.36, shadowBlue: 0.96, warmth: 1.54 } },
    { id: 'night', label: '星夜头灯龙', hour: 2.75, grade: { exposure: 1.22, bloom: 0.46, shafts: 0.10, clarity: 0.30, shadowBlue: 1.38, warmth: 0.80 } },
  ],

  summitFlag: {
    title: '富士山 剣ヶ峰 3,776m',
    defaultInscription: '御来光破云海，富士剑峰留念',
    accent: '#c92a22',
  },

  summitCeremony: {
    eyebrow: '日本最高峰 · 剑峰 3,776m',
    modalTitle: '剑峰立旗与绘马题字',
    promptLabel: '立旗刻下剑峰登顶寄语',
    defaultInscription: '御来光破云海，富士剑峰留念',
    accentColor: '#c92a22',
  },

  // =========================================================================
  // 5 ACTS / 6 CURATED STAGES ON EXACT BAKED YOSHIDA -> KENGAMINE STATIONS
  // =========================================================================
  acts: [
    {
      id: 'act1a-5th',
      actIndex: 0,
      shortTitle: '五合目 · 冷杉林线',
      title: '第一幕 · 吉田五合目小御岳古道',
      elevLabel: '2,295 m',
      zone: '亚高山冷杉林线',
      startM: 0,
      startStationMPortrait: 26.5,
      startSideMPortrait: -7.2,
      goalM: 215,
      // Frame 1 Heroic Composition: Desktop balances Komitake Pavilion + Torii (+25 deg left) & Fuji Snow Peak (-26 deg right);
      // Mobile Portrait spawns clear in front of Komitake Pavilion (st=26.5, side=-7.2; camera at st=20.8 clear of shrine!)
      // aligning Vermilion Komitake Torii + Twin Lanterns (37 deg) and Fuji's Snow-Capped Summit (46.4 deg) within 9.4 deg!
      initialCamYawOffset: -0.44,
      initialCamYawOffsetPortrait: -0.73,
      initialCamPitch: 0.05,
      initialCamPitchPortrait: 0.02,
      solarHour: 9.35,
      weatherPreset: 'cloudsea',
      windExposed: false,
      coldRate: 0.15,
      staminaDrain: 0.35,
      arrivalRadio: {
        speaker: '吉田山岳向导 · 佐藤',
        text: '欢迎来到吉田五合目。穿过前方小御岳朱漆鸟居，顺着冷杉古道慢慢上行——林缘常有梅花鹿与传统马队，翻过林线就能直面富士山雪冠。',
        durationSec: 6.4,
      },
      summary: '穿过小御岳神社朱漆鸟居与晴朗冷杉林，与梅花鹿、登山马队擦肩而过，踏出林缘豁然望见白雪覆顶的富士山主峰。',
      flyoverNext: {
        durationSec: 4.3,
        lateralM: 92,
        title: '飞越前往 · 六合目安全指导中心',
        subtitle: '2,371 m · 穿越林线告别绿意，踏上黑色火山砾原',
      },
    },
    {
      id: 'act1b-6th',
      actIndex: 1,
      shortTitle: '六合目 · 火山砾原',
      title: '第一幕下 · 六合目火山砾折返坡',
      elevLabel: '2,371 m',
      zone: '林线之上 · 火山碎屑坡',
      startM: 1110,
      goalM: 1325,
      solarHour: 8.85,
      weatherPreset: 'clear',
      windExposed: false,
      coldRate: 0.25,
      staminaDrain: 0.45,
      arrivalRadio: {
        speaker: '吉田山岳向导 · 佐藤',
        text: '抵达六合目 2,371m！左边绿顶小屋就是安全指导中心，记得避开前方拉着警戒绳的旧精进口封闭溶岩支道，向右探坡还能遇见本州赤狐。',
        durationSec: 6.5,
      },
      summary: '离开最后一株偃松，经过六合目安全指导中心与被封禁的旧精进口溶岩洞支路，回望云海与远方群峰。',
      flyoverNext: {
        durationSec: 4.3,
        lateralM: -95,
        title: '飞越前往 · 七合目鸟居庄悬崖岩阶',
        subtitle: '2,782 m · 玄武熔岩流阶与层叠木造山小屋群',
      },
    },
    {
      id: 'act2-7th',
      actIndex: 2,
      shortTitle: '七合目 · 鸟居庄岩阶',
      title: '第二幕 · 七合目玄武岩阶与山小屋',
      elevLabel: '2,782 m',
      zone: '熔岩流岩阶区',
      startM: 2195,
      goalM: 2420,
      solarHour: 7.95,
      weatherPreset: 'cloudsea',
      windExposed: false,
      coldRate: 0.40,
      staminaDrain: 0.55,
      arrivalRadio: {
        speaker: '吉田山岳向导 · 佐藤',
        text: '进入七合目 2,782m 凝固熔岩阶！沿着左侧昭和铁链稳步攀登，穿过悬崖朱漆鸟居就能闻到鸟居庄金刚杖烧印炉火的松木香气。',
        durationSec: 6.5,
      },
      summary: '攀上古老熔岩凝固成的黑色岩阶，穿过七合目鸟居庄朱漆鸟居，在金刚杖烧印炉火旁俯瞰云海浮沉。',
      flyoverNext: {
        durationSec: 4.3,
        lateralM: 88,
        title: '飞越前往 · 八合五勺御来光馆',
        subtitle: '3,465 m · 赤富士晨辉与滚涌云海绝壁',
      },
    },
    {
      id: 'act3-goraiko',
      actIndex: 3,
      shortTitle: '八合五勺 · 御来光馆',
      title: '第三幕 · 赤富士晨辉与御来光馆绝壁',
      elevLabel: '3,465 m',
      zone: '强风赤岩带 · 最终山小屋',
      startM: 3645,
      goalM: 3865,
      // True low-angle Aka-Fuji sunrise (04:58) bathing oxidized iron volcanic ridges in warm crimson-copper light!
      solarHour: 4.98,
      weatherPreset: 'cloudsea',
      windExposed: true,
      coldRate: 0.72,
      staminaDrain: 0.75,
      arrivalRadio: {
        speaker: '吉田山岳向导 · 佐藤',
        text: '海拔 3,465m 八合五勺强风带！破晓晨光把氧化铁火山壁映成赤铜色——阵风起时记得按住 C 伏低重心，前方山壁上就是最高山小屋御来光馆。',
        durationSec: 6.8,
      },
      summary: '破晓暖阳斜照含铁玄武岩与火山碎屑坡，在强风石垣间顶风抵达吉田线最高山小屋御来光馆。',
      flyoverNext: {
        durationSec: 4.3,
        lateralM: -86,
        title: '星夜启程 · 九合目凌晨头灯火龙',
        subtitle: '3,640 m · 凌晨 02:45 · 银河低垂，数十盏头灯蜿蜒直上山顶',
      },
    },
    {
      id: 'act4-night',
      actIndex: 4,
      shortTitle: '九合目 · 星夜头灯龙',
      title: '第四幕 · 凌晨星夜冲顶与头灯火龙',
      elevLabel: '3,641 m',
      zone: '高寒缺氧夜攀带',
      startM: 3980,
      goalM: 4205,
      initialCamPitch: 0.02,
      solarHour: 2.75,
      weatherPreset: 'clear',
      windExposed: true,
      coldRate: 0.92,
      staminaDrain: 0.85,
      nightMode: true,
      isNight: true,
      // Dramatic 1,100m bidirectional serpentine headlamp dragon snaking both below (downslope switchbacks) and ahead (upslope summit push) of 9th Station!
      headlampDragonRange: [3560, 4660],
      arrivalRadio: {
        speaker: '吉田山岳向导 · 佐藤',
        text: '凌晨 02:45，海拔 3,641m！抬头看银河，顺着前方九合目迎久须志鸟居与 96 盏头灯火龙稳步调整呼吸，冲顶时刻就在眼前！',
        durationSec: 6.6,
      },
      summary: '凌晨两点四十五分，银河倾泻在黑曜石山脊上。顺着 96 盏盘旋而上的朝圣头灯火龙，穿过迎久须志鸟居冲向火口。',
      flyoverNext: {
        durationSec: 4.3,
        lateralM: 80,
        title: '破晓揭幕 · 钵巡大内院火口与剑峰',
        subtitle: '3,776 m · 黎明 05:15 · 御来光破云而出，走上日本最高峰',
      },
    },
    {
      id: 'act5-summit',
      actIndex: 5,
      shortTitle: '剑峰 · 破晓御来光',
      title: '第五幕 · 钵巡火口与剑峰 3,776m 御来光',
      elevLabel: '3,776 m',
      zone: '日本最高峰 · 大内院火口缘',
      startM: 5140,
      goalM: 5372.6,
      solarHour: 5.42,
      weatherPreset: 'cloudsea',
      windExposed: true,
      coldRate: 0.55,
      staminaDrain: 0.65,
      isSummitAct: true,
      arrivalRadio: {
        speaker: '吉田山岳向导 · 佐藤',
        text: '欢迎登上富士山顶 3,712m！右边石垣上是富士顶上邮便局，前方白色雷达圆顶就是日本最高峰剑峰 3,776m——沿火口缘翻过马之背去立旗吧！',
        durationSec: 6.8,
      },
      summary: '金色御来光撕裂太平洋云海！走过富士顶上邮便局与浅间大社奥宫，沿 240 米深的大内院火山口缘踏上马之背，登顶日本最高峰剑峰 3,776m！',
    },
  ],

  // =========================================================================
  // 18 ANALYTICAL C2 MICRO-RELIEF OVERLOOKS + 6 WIDE LEVEL ARCHITECTURAL PADS (v10.0)
  // =========================================================================
  microRelief: [
    // 6 Wide Level Architectural Terrace Pads (let proud Japanese `石垣` stone bastions anchor 100% solidly into hillsides!)
    { id: 'pad-5th-komitake', stationM: 12, sideM: -12.4, kind: 'terrace_pad', heightOffsetM: 0.0, radiusAlongM: 21.0, radiusAcrossM: 18.5, flatFrac: 0.68, maxDeltaM: 1.95 },
    { id: 'pad-6th-ranger', stationM: 1152, sideM: -8.0, kind: 'terrace_pad', heightOffsetM: 0.0, radiusAlongM: 17.5, radiusAcrossM: 15.5, flatFrac: 0.58, maxDeltaM: 1.45 },
    { id: 'pad-7th-toriiso', stationM: 2292, sideM: 11.6, kind: 'terrace_pad', heightOffsetM: 0.15, radiusAlongM: 19.0, radiusAcrossM: 16.5, flatFrac: 0.60, maxDeltaM: 1.65 },
    { id: 'pad-8th-goraiko', stationM: 3710, sideM: -11.6, kind: 'terrace_pad', heightOffsetM: 0.15, radiusAlongM: 20.5, radiusAcrossM: 17.5, flatFrac: 0.60, maxDeltaM: 1.65 },
    { id: 'pad-summit-post', stationM: 5172, sideM: 10.6, kind: 'terrace_pad', heightOffsetM: 0.20, radiusAlongM: 19.0, radiusAcrossM: 16.5, flatFrac: 0.62, maxDeltaM: 1.75 },
    { id: 'pad-kengamine', x: -8.5, z: -7.5, kind: 'terrace_pad', heightOffsetM: 0.35, radiusAlongM: 22.0, radiusAcrossM: 20.0, flatFrac: 0.60, maxDeltaM: 1.85 },

    // Act 1a: Slight forest rise before bursting out of the fir canopy onto the volcanic cone
    { id: 'mr-5th-gate', stationM: 68, sideM: 0, kind: 'mound', heightM: 2.6, radiusAlongM: 22, radiusAcrossM: 18 },
    { id: 'mr-5th-reveal', stationM: 182, sideM: 0, kind: 'saddle_wave', heightM: 3.8, radiusAlongM: 28, radiusAcrossM: 22 },
    // Act 1b: Scoria berm hiding the Five Lakes mirror until you crest it
    { id: 'mr-6th-berm', stationM: 1195, sideM: 4, kind: 'mound', heightM: 3.4, radiusAlongM: 24, radiusAcrossM: 20 },
    { id: 'mr-6th-overlook', stationM: 1295, sideM: -6, kind: 'mound', heightM: 3.6, radiusAlongM: 26, radiusAcrossM: 20 },
    // Act 2: Basalt lava flow ridge steps above Toriiso Hut
    { id: 'mr-7th-lava1', stationM: 2270, sideM: 0, kind: 'saddle_wave', heightM: 3.5, radiusAlongM: 22, radiusAcrossM: 18 },
    { id: 'mr-7th-crest', stationM: 2385, sideM: 5, kind: 'mound', heightM: 4.1, radiusAlongM: 26, radiusAcrossM: 22 },
    // Act 3: Dramatic Akafuji cliff terrace beside Goraikokan looking down into endless clouds
    { id: 'mr-8th-terrace', stationM: 3735, sideM: 6, kind: 'chasm_rim', heightM: 3.8, pitDepthM: -4.2, pitOffsetSideM: 14, radiusAlongM: 26, radiusAcrossM: 18 },
    { id: 'mr-8th-spur', stationM: 3840, sideM: -4, kind: 'mound', heightM: 3.2, radiusAlongM: 22, radiusAcrossM: 18 },
    // Act 4: Dark ridge crest under stars before Kusushi Torii
    { id: 'mr-9th-ridge', stationM: 4075, sideM: 0, kind: 'saddle_wave', heightM: 3.4, radiusAlongM: 24, radiusAcrossM: 18 },
    { id: 'mr-9th-lip', stationM: 4185, sideM: 3, kind: 'mound', heightM: 3.6, radiusAlongM: 24, radiusAcrossM: 20 },
    // Act 5: Dramatic Ohachimeguri Crater Rim + Uma-no-se final dramatic push to Kengamine!
    { id: 'mr-crater-rim', stationM: 5238, sideM: -4, kind: 'chasm_rim', heightM: 3.2, pitDepthM: -5.5, pitOffsetSideM: -13, radiusAlongM: 28, radiusAcrossM: 18 },
    { id: 'mr-umanose', stationM: 5325, sideM: 0, kind: 'saddle_wave', heightM: 2.8, radiusAlongM: 22, radiusAcrossM: 16 },
  ],

  // =========================================================================
  // 28 RICH WONDERS ACROSS ALL 5 CATEGORIES (Ecology / Relic / Hazard / Human / Vista)
  // =========================================================================
  wonders: [
    // --- Act 1a: Yoshida 5th Station (0 -> 215m) ---
    {
      id: 'w-komitake-torii',
      category: 'human',
      stationM: 36,
      sideM: 0,
      radiusM: 14,
      title: '小御岳神社朱漆大鸟居',
      elevLabel: '2,298 m',
      photoCaption: '富士山吉田线五合目小御岳神社朱漆大鸟居实景',
      focus: { lookAtStationM: 36, lookAtSideM: 0, lookAtHeightM: 3.1, camDistM: 12.0, camPitchRad: 0.14, fovDeg: 46, pinLabel: '小御岳朱漆大鸟居' },
      clue: '五合目云上阁前方步道正中，一道朱红双柱矗立在冷杉雾气之间，注连绳随晨风轻摆。',
      summary: '吉田古道的精神起点。跨过这道朱漆明神鸟居，便正式步入富士山“天狗庭院”的结界。',
      story: '小御岳神社建于公元 937 年，坐落在远古小御岳火山遗留的熔岩台地上。自江户时代以来，富士讲朝圣者必先在此净手摇铃，将木杖轻触鸟居柱祈愿一路晴朗。',
    },
    {
      id: 'w-pack-horses',
      category: 'human',
      stationM: 64,
      sideM: 9.5,
      radiusM: 15,
      title: '五合目传统登山马队',
      elevLabel: '2,302 m',
      photoCaption: '五合目古道传统登山马队与日本本土木曾马',
      focus: { lookAtStationM: 64, lookAtSideM: 9.5, lookAtHeightM: 1.4, camDistM: 7.5, camPitchRad: 0.15, fovDeg: 45, pinLabel: '五合目登山马队' },
      clue: '穿过五合目大鸟居后听向右前方林缘，隐约有清脆铜铃与蹄铁踏碎火山砂的声响。',
      summary: '背负驼鞍的日本山地马静候在古道旁，铜铃叮当，延续着明治时期的五至七合目驮运传统。',
      story: '在公路尚未修通之前，吉田口马夫牵着强健的木曾系山地马，替体力不支的朝圣者与山小屋运送柴米与木炭。马蹄踩碎火山砂石的声响，是富士山最具人间烟火的前奏。',
    },
    {
      id: 'w-sika-deer',
      category: 'ecology',
      stationM: 108,
      sideM: -11.5,
      radiusM: 16,
      title: '林缘漫步的富士梅花鹿',
      elevLabel: '2,308 m',
      photoCaption: '栖息于富士山五合目亚高山冷杉林缘的日本梅花鹿',
      focus: { lookAtStationM: 106, lookAtSideM: -11.5, lookAtHeightM: 1.15, camDistM: 6.8, camPitchRad: 0.15, fovDeg: 44, pinLabel: '富士梅花鹿' },
      clue: '五合目古道中段左侧冷杉深处，苔藓坡上有几道竖起白尾的修长身影正在悄悄觅食。',
      summary: '两头亚高山梅花鹿在冷杉树影下低头啃食苔藓，听见脚步声便竖起白尾警觉回望。',
      story: '富士山北麓青木原树海至五合目林线栖息着庞大的本州梅花鹿群。夏秋清晨雾气未散时，它们常悄悄跨过林缘古道舔舐富含矿物质的火山灰盐分。',
    },
    {
      id: 'w-edo-fujiko-stele',
      category: 'relic',
      stationM: 142,
      sideM: 10.5,
      radiusM: 15,
      title: '江户“富士讲”朝圣石碑',
      elevLabel: '2,312 m',
      photoCaption: '江户时代“富士讲”朝圣结社沿古道立下的信仰石碑',
      focus: { lookAtStationM: 142, lookAtSideM: 10.5, lookAtHeightM: 1.4, camDistM: 6.2, camPitchRad: 0.16, fovDeg: 44, pinLabel: '江户富士讲石碑' },
      clue: '顺着林缘右侧木桩指引偏离步道十步，一块青苔半掩的古老玄武岩刻石静立树影下。',
      summary: '一块被苔藓半掩的玄武岩刻石，隐约可辨“大愿成就 · 天保九年”的江户白衣信众题名。',
      story: '江户时期，全关东成立了八百余个“富士讲”民间登山社团。信众身着白装束、头戴菅笠、手持金刚杖，每完成三十三次登顶便在古道旁立起一座纪年石碑。',
    },
    {
      id: 'w-izumigataki-jizo',
      category: 'human',
      stationM: 165,
      sideM: -4.8,
      radiusM: 14,
      title: '系红围兜的三尊石地藏',
      elevLabel: '2,315 m',
      photoCaption: '系着朱红围兜守护登山旅人的传统石造地藏像',
      focus: { lookAtStationM: 165, lookAtSideM: -4.8, lookAtHeightM: 1.1, camDistM: 5.5, camPitchRad: 0.18, fovDeg: 44, pinLabel: '古道石地藏' },
      clue: '快走出五合目针叶林前留意左手路肩，三抹鲜红棉布在深绿冷杉与灰石间格外温润。',
      summary: '三尊风化柔和的火山石地藏并列路侧，新系的朱红棉布围兜在冷杉深绿间格外醒目。',
      story: '富士山地藏不求富贵，只护迷途与落石。山屋主人每逢七月开山日都会亲手为地藏换上崭新红围兜，并在石座前摆上两枚清冽的河口湖鹅卵石。',
    },
    {
      id: 'w-forest-exit-vista',
      category: 'vista',
      stationM: 194,
      sideM: 0,
      radiusM: 16,
      title: '出林豁然 · 赤色火山锥初现',
      elevLabel: '2,320 m',
      photoCaption: '走出五合目冷杉林线后豁然显现的赤褐色富士山体',
      focus: { lookAtSummit: true, lookAtHeightM: 25, camElevM: 4.5, fovDeg: 44, pinLabel: '富士山主峰 3,776m' },
      clue: '翻过五合目林线末端那道微拱的坡脊，头顶遮蔽视线的冷杉将骤然退去，前方豁然开朗。',
      summary: '最后两排冷杉骤然退后，整座红褐与积雪交织的富士山主峰连同天际云海扑面而来！',
      story: '这是吉田线最经典的“先抑后扬”瞬间：此前二百米被幽深针叶林遮蔽视线，一旦踏上这条微微拱起的林缘坡唇，眼前陡然开阔至整个山梨群山与 1,480 米垂直高差的巨锥。',
    },

    // --- Act 1b: 6th Station & Scoria Slopes (1,110 -> 1,325m) ---
    {
      id: 'w-6th-safety-center',
      category: 'human',
      stationM: 1152,
      sideM: -8.5,
      radiusM: 16,
      title: '六合目安全指导中心日志',
      elevLabel: '2,371 m',
      photoCaption: '吉田线六合目安全指导中心与林线分界处实景',
      focus: { lookAtStationM: 1152, lookAtSideM: -8.0, lookAtHeightM: 2.4, camDistM: 12.5, camPitchRad: 0.16, fovDeg: 46, pinLabel: '六合目安全指导中心' },
      clue: '六合目入口左手坡台上，绿色铁皮屋顶与橙白风向袋正迎风招展，门前立着气象黑板。',
      summary: '木造监测小屋前竖着今日山顶风速与气温黑板，巡山员正提醒每位登山客检查防风衣与头灯。',
      story: '六合目是五合目游客与真正冲顶者的分水岭。据指导中心记录，每年超过三成临时折返者都是在这里被突如其来的山脊寒风劝回——轻装冲顶永远是富士山的头号大忌。',
    },
    {
      id: 'w-krummholz-pine',
      category: 'ecology',
      stationM: 1178,
      sideM: 11.0,
      radiusM: 15,
      title: '林线极限 · 匍匐偃松与虎杖',
      elevLabel: '2,386 m',
      photoCaption: '匍匐贴地抵御高寒强风的日本偃松与高山植被',
      focus: { lookAtStationM: 1178, lookAtSideM: 11.0, lookAtHeightM: 1.0, camDistM: 6.4, camPitchRad: 0.20, fovDeg: 44, pinLabel: '高寒匍匐偃松' },
      clue: '离开六合目哨所后望向右侧黑砾坡，贴地匍匐的最后几丛绿意正顽强对抗高空西风。',
      summary: '海拔 2,400 米是富士山森林的绝对终点，唯有伏地生长的偃松与开出红白碎花的富士虎杖仍紧抓黑砾。',
      story: '冬季高达每秒 40 米的西风将所有试图长高的树木削成贴地灌丛。唯有深扎火山渣隙的虎杖（Onitade）能挺过零下 30°C 严寒，成为高海拔碎石坡上第一批先锋生命。',
    },
    {
      id: 'w-closed-shojinguchi',
      category: 'hazard',
      stationM: 1216,
      sideM: -13.5,
      radiusM: 16,
      title: '封闭支道 · 旧精进口溶岩洞',
      elevLabel: '2,404 m',
      photoCaption: '富士北麓古熔岩流与青木原树海原生秘境实景',
      focus: { lookAtStationM: 1216, lookAtSideM: -13.5, lookAtHeightM: 1.35, camDistM: 7.5, camPitchRad: 0.18, fovDeg: 46, pinLabel: '旧精进口封闭警戒栏' },
      clue: '六合目中段左侧碎石洼地旁拉起了醒目的红白封锁绳，昔日通往西麓的暗道已禁止跨越。',
      summary: '红白警戒绳栏截断了一条伸入熔岩沟壑的荒废支路，木牌警示前方火山洞壁崩塌禁止入内。',
      story: '19 世纪末的探险者曾沿这条熔岩隧道支道横向穿行至西麓精进湖。近年冻融循环令玄武岩穹顶频发落石，山梨县遂将其永久封闭，仅留旧木桩见证昔日古道走向。',
    },
    {
      id: 'w-hondo-red-fox',
      category: 'ecology',
      stationM: 1252,
      sideM: 14.5,
      radiusM: 16,
      title: '熔岩隙间的本州赤狐',
      elevLabel: '2,422 m',
      photoCaption: '出没在富士山熔岩砾原与林线之间的本州赤狐',
      focus: { lookAtStationM: 1252, lookAtSideM: 14.5, lookAtHeightM: 0.85, camDistM: 6.0, camPitchRad: 0.16, fovDeg: 42, pinLabel: '本州赤狐' },
      clue: '沿六合目右侧木桩循迹探向赤褐火山砾堆，岩缝间一抹灵动的红棕色长尾正警惕张望。',
      summary: '一只蓬松尾尖带雪白的本州赤狐蹲伏在赤红火山砾堆上，机警地打量着路过的登山队。',
      story: '赤狐的觅食领地可延伸至 2,600 米碎石带，它们常在清晨捕食火山鼠与岩鹨，有时也会远远尾随背负补给的山屋运送员，却始终与人类保持十余米优雅距离。',
    },
    {
      id: 'w-five-lakes-mirror',
      category: 'vista',
      stationM: 1300,
      sideM: -6.0,
      radiusM: 17,
      title: '六合目回望 · 富士五湖镜面',
      elevLabel: '2,448 m',
      photoCaption: '自吉田线六合目以上回望如镜面般铺展的富士五湖',
      focus: { lookAtPeakId: 'lm-kawaguchiko', camElevM: 5.5, fovDeg: 44, pinLabel: '河口湖 · 富士五湖' },
      clue: '登上六合目折返坡尽头的制高土丘并转身北眺，御坂群峰之间泛起片片蓝绿水光。',
      summary: '登上火山砾坡脊回身北眺，河口湖与山中湖如两枚翡翠嵌入御坂山地群峰之间！',
      story: '这五座堰塞湖均由公元 864 年“贞观大喷火”等数次熔岩流堵塞古河道形成。晴朗上午，从六合目折返坡回望，能清晰辨认出湖岸线与浮在湖面上的浅淡云影。',
    },

    // --- Act 2: 7th Station Toriiso & Lava Steps (2,195 -> 2,420m) ---
    {
      id: 'w-rockfall-shelter',
      category: 'hazard',
      stationM: 2218,
      sideM: -9.5,
      radiusM: 15,
      title: '七合目落石警示与旧铁链桩',
      elevLabel: '2,772 m',
      photoCaption: '七合目沿途抵御落石与强风的火山岩阶与护链',
      focus: { lookAtStationM: 2218, lookAtSideM: -9.5, lookAtHeightM: 1.5, camDistM: 7.5, camPitchRad: 0.16, fovDeg: 46, pinLabel: '七合目铁链桩' },
      clue: '刚踏上七合目凝固熔岩陡阶，留意左侧黑岩壁上铆入的锈迹铁桩与落石告示。',
      summary: '生锈的昭和时代铁链铆入黑色熔岩壁，提醒旅人此处碎岩松动、严禁踢落石块。',
      story: '从六合目柔软的火山砂步入七合目，脚下瞬间切换成陡峭粗糙的凝固熔岩流。几代山屋守山人亲手用钢钎凿出抓手与铁链桩，让手脚并用的攀爬成为吉田线最具仪式感的段落。',
    },
    {
      id: 'w-toriiso-gate',
      category: 'human',
      stationM: 2248,
      sideM: 0,
      radiusM: 15,
      title: '七合目鸟居庄朱漆山门',
      elevLabel: '2,794 m',
      photoCaption: '建在陡峭玄武熔岩台上的富士山七合目山小屋实景',
      focus: { lookAtStationM: 2248, lookAtSideM: 0, lookAtHeightM: 2.8, camDistM: 11.5, camPitchRad: 0.14, fovDeg: 46, pinLabel: '鸟居庄朱漆山门' },
      clue: '沿着七合目玄武岩阶向上抬头，一座傲立悬崖云海之上的朱漆山门横跨古道正中。',
      summary: '矗立在 2,800 米悬崖石阶之上的朱漆鸟居，背倚蓝天云海，是富士山最著名的摄影地标之一。',
      story: '鸟居庄因门前这座傲立云端的朱漆鸟居而得名。当云海翻涌至鸟居横梁之下时，穿过门柱仿佛直接一步迈入浮世绘中的云上仙境。',
    },
    {
      id: 'w-kongozue-branding',
      category: 'relic',
      stationM: 2292,
      sideM: 8.5,
      radiusM: 16,
      title: '金刚杖烧印炉与八角木杖',
      elevLabel: '2,818 m',
      photoCaption: '吉田线山小屋檐下供登山者烙印八角金刚杖的传统驿站',
      focus: { lookAtStationM: 2292, lookAtSideM: 11.6, lookAtHeightM: 2.4, camDistM: 13.0, camPitchRad: 0.15, fovDeg: 46, pinLabel: '鸟居庄山小屋' },
      clue: '七合目右侧二层木造山小屋屋檐下飘出淡淡松木焦香，八角木杖整齐倚靠栏杆旁。',
      summary: '山小屋屋檐下飘来焦香松木味，炉火烧红的铁印章正将“七合目 · 鳥居荘”烙上登山杖。',
      story: '日本登富士最迷人的实体仪式莫过于收集“烧印”（Yakiin）。每抵达一座山小屋，匠人便将通红铁印压上八角白木金刚杖，待登顶时整根木杖已密布十余枚滚烫勋章。',
    },
    {
      id: 'w-hoei-volcanic-bomb',
      category: 'relic',
      stationM: 2338,
      sideM: -12.0,
      radiusM: 16,
      title: '1707 宝永大喷火火山弹',
      elevLabel: '2,844 m',
      photoCaption: '1707 年宝永大喷火留下的壮观火山弹与玄武岩熔岩块',
      focus: { lookAtStationM: 2338, lookAtSideM: -12.0, lookAtHeightM: 1.25, camDistM: 6.5, camPitchRad: 0.18, fovDeg: 44, pinLabel: '1707 宝永火山弹' },
      clue: '越过鸟居庄后留意左坡外侧那块纺锤状巨岩，密布气孔的赤褐石身留有剧烈喷发印记。',
      summary: '一块呈流线纺锤状、布满气孔的赤褐玄武岩巨块半埋于坡侧——三百年前曾从天而降。',
      story: '公元 1707 年 12 月 16 日，富士山南东侧发生史称“宝永大喷火”的剧烈爆发，在山腹炸出直径逾一公里的宝永第一火口，连百公里外的江户城白昼都如黑夜般降下火山灰。',
    },
    {
      id: 'w-thermal-hawk',
      category: 'ecology',
      stationM: 2370,
      sideM: 12.0,
      radiusM: 17,
      title: '借热气流盘旋的富士山鹰',
      elevLabel: '2,862 m',
      photoCaption: '借富士山坡上升热气流展翼盘旋的猛禽',
      focus: { lookAtAzimuthDeg: 75, lookAtElevDeg: 20, lookAtDistM: 180, camElevM: 4.5, fovDeg: 46, pinLabel: '上升热气流山鹰' },
      clue: '在七合目上段悬崖右侧仰望长空，翼展宽阔的猛禽正借助向阳岩壁的热浪无声画圈。',
      summary: '两只展翼近两米的红尾山鹰在悬崖外侧纹丝不动地盘旋攀升——下方正是强上升热气流！',
      story: '向阳玄武岩在午后吸收大量太阳辐射，加热近地空气形成稳定的柱状热气流。山鹰无需振翅便可借此爬升数百米，而这同样是滑翔伞飞行员梦寐以求的“空中电梯”。',
    },
    {
      id: 'w-yamanaka-vista',
      category: 'vista',
      stationM: 2398,
      sideM: 5.5,
      radiusM: 17,
      title: '东洋馆熔岩台 · 山中湖与云瀑',
      elevLabel: '2,878 m',
      photoCaption: '七合目以上俯瞰山中湖与翻涌云瀑的壮阔视野',
      focus: { lookAtPeakId: 'lm-yamanakako', camElevM: 5.5, fovDeg: 44, pinLabel: '山中湖 · 982m' },
      clue: '登上七合目顶端外凸的玄武岩棱脊俯瞰东方，滚涌云瀑缝隙间隐现半月形湖岸。',
      summary: '攀过七合目最后一道熔岩棱脊，整片辽阔的东麓云瀑与山中湖半月轮廓豁然展开！',
      story: '海拔突破 2,850 米后，午后积云常被挡在脚下成为无边云海。极目东望，甚至能隐约辨出相模湾的海岸线与箱根外轮山的锯齿剪影。',
    },

    // --- Act 3: 8.5th Station Goraikokan & Akafuji Sunset (3,645 -> 3,865m) ---
    {
      id: 'w-prewar-stone-steps',
      category: 'relic',
      stationM: 3672,
      sideM: 10.5,
      radiusM: 15,
      title: '明治旧道干砌火山石墙',
      elevLabel: '3,460 m',
      photoCaption: '徒手攀爬的干砌火山玄武岩古道石阶',
      focus: { lookAtStationM: 3672, lookAtSideM: 10.5, lookAtHeightM: 1.4, camDistM: 7.5, camPitchRad: 0.16, fovDeg: 46, pinLabel: '明治干砌石墙' },
      clue: '踏入八合五勺强风带后观察右侧路基，未施水泥却严丝合缝咬合百年的暗石护墙仍稳如磐石。',
      summary: '未用一滴水泥、纯靠玄武岩块严丝合缝咬合而成的百年护坡墙，顶住了百余场台风。',
      story: '高海拔严寒会令普通砂浆迅速冻裂。富士石匠们代代相传“野面积”干砌技法，利用火山石棱角彼此楔紧，既可透水泄压，又能在地震时微微错动而不坍塌。',
    },
    {
      id: 'w-goraikokan-hut',
      category: 'human',
      stationM: 3712,
      sideM: -7.5,
      radiusM: 16,
      title: '八合五勺 · 御来光馆暖帘与热茶',
      elevLabel: '3,480 m',
      photoCaption: '海拔 3,450 米八合五勺山小屋——登顶前最后的温暖驿站',
      focus: { lookAtStationM: 3710, lookAtSideM: -11.6, lookAtHeightM: 2.5, camDistM: 13.5, camPitchRad: 0.15, fovDeg: 46, pinLabel: '御来光馆 3,450m' },
      clue: '八合五勺左侧悬崖平台立着吉田线海拔最高的山小屋，屋顶压满防风巨石，靛蓝暖帘迎风翻卷。',
      summary: '吉田线海拔最高的一座山小屋！屋顶压着排排巨石防风，靛蓝暖帘后飘来热乌冬与焙茶香气。',
      story: '御来光馆意为“守候佛光日出之馆”。此处海拔 3,450 米，距山顶仅余最后三百米垂直爬升，绝大多数夜攀者都在此小憩至午夜一点半，再喝一口滚烫姜茶踏入星夜。',
    },
    {
      id: 'w-akafuji-vista',
      category: 'vista',
      stationM: 3748,
      sideM: 6.5,
      radiusM: 17,
      title: '赤富士夕照 · 浮世绘绯红山壁',
      elevLabel: '3,498 m',
      photoCaption: '如浮世绘名画般被晨夕红光点燃的“赤富士”火山绝壁',
      focus: { lookAtSummit: true, lookAtHeightM: -20, camElevM: 5.0, fovDeg: 44, pinLabel: '赤富士绯红山壁' },
      clue: '越过御来光馆向右侧断崖观景台迈出几步，低角度赤阳正将整面含铁火山坡点燃成画卷绯红。',
      summary: '夕阳斜照在含铁赤褐火山渣坡上，整面山壁燃起葛饰北斋《凯风快晴》般的炽烈绯红！',
      story: '盛夏至初秋傍晚，水汽散尽时的低角度斜阳与氧化铁火山砂共振，会呈现出短暂而梦幻的“赤富士”奇观，脚下云海则被染成深邃的靛蓝与琥珀金。',
    },
    {
      id: 'w-high-wind-post',
      category: 'hazard',
      stationM: 3802,
      sideM: -10.5,
      radiusM: 16,
      title: '独立峰强横风警戒桩',
      elevLabel: '3,526 m',
      photoCaption: '独立成峰的高空强横风脊段与木桩护绳',
      focus: { lookAtStationM: 3802, lookAtSideM: -10.5, lookAtHeightM: 1.5, camDistM: 7.0, camPitchRad: 0.16, fovDeg: 46, pinLabel: '强横风警戒桩' },
      clue: '八合五勺上段左侧迎风口寒风呼啸，金属测风叶片正在孤峰无遮挡的隘口飞速旋转。',
      summary: '风速仪金属叶片发出尖锐啸叫——独立圆锥山体毫无遮挡，阵风时速可瞬间飙升。',
      story: '与群山簇拥的喜马拉雅不同，富士山是一座拔地而起近三千八百米的孤峰。西风带气流撞上山体被迫加速绕流，遇到阵风警示时按住 C 伏低重心，才能稳住脚步。',
    },
    {
      id: 'w-volcanic-lichen',
      category: 'ecology',
      stationM: 3846,
      sideM: 9.0,
      radiusM: 15,
      title: '3,500m 极限黄金火山地衣',
      elevLabel: '3,550 m',
      photoCaption: '顽强生长在三千五百米高寒玄武岩上的黄金地衣',
      focus: { lookAtStationM: 3846, lookAtSideM: 9.0, lookAtHeightM: 0.9, camDistM: 5.5, camPitchRad: 0.24, fovDeg: 42, pinLabel: '黄金火山地衣' },
      clue: '接近第三幕终点时细看右侧背风暗岩表面，几抹微小的柠檬黄斑点正悄然记录百年光阴。',
      summary: '寸草不生的赤黑熔岩背风面上，点点柠檬黄的地图地衣顽强附着，每年仅生长不足半毫米。',
      story: '这些微小的真菌与藻类共生体以火山岩石中的微量铁锰与晨露为生，一片硬币大小的地衣往往已经默默守望富士山超过一个世纪。',
    },

    // --- Act 4: 9th Station Midnight Headlamp Dragon (3,980 -> 4,205m) ---
    {
      id: 'w-mukae-kusushi-torii',
      category: 'human',
      stationM: 4030,
      sideM: 0,
      radiusM: 15,
      title: '九合目 · 迎久须志神社残碑鸟居',
      elevLabel: '3,646 m',
      photoCaption: '吉田线冲顶尽头的久须志神社朱漆鸟居',
      focus: { lookAtStationM: 4030, lookAtSideM: 0, lookAtHeightM: 2.8, camDistM: 11.0, camPitchRad: 0.14, fovDeg: 46, pinLabel: '迎久须志鸟居' },
      clue: '凌晨漆黑山脊正前方，两盏暖黄石灯笼正照亮一道孤悬星夜中的朱漆山门。',
      summary: '漆黑星夜下，暖黄石灯笼照亮九合目朱漆鸟居，提醒精疲力竭的攀登者：山顶仅在咫尺！',
      story: '昔日这里建有迎接朝圣者的“迎久须志神社”。在凌晨零下气温与 65% 含氧量下，看见这座在头灯光束中浮现的鸟居，总能让无数人瞬间重燃登顶的力气。',
    },
    {
      id: 'w-headlamp-dragon-story',
      category: 'human',
      stationM: 4118,
      sideM: 5.5,
      radiusM: 17,
      title: '深夜盘山头灯火龙（光の列）',
      elevLabel: '3,682 m',
      photoCaption: '凌晨冲顶迎接日本第一缕曙光“御来光”的震撼云海破晓',
      focus: { lookAtPeakId: 'lm-tokyo', camElevM: 5.0, fovDeg: 46, pinLabel: '东京湾天际与夜攀火龙' },
      clue: '翻上九合目中段右弯折返坡时停步回望，蜿蜒绵延的暖白光点宛如游龙盘绕漆黑山腹。',
      summary: '俯首回望漆黑折返坡，数百盏头灯宛如一条流动的金色光河，与头顶璀璨银河遥相呼应。',
      story: '夏夜冲顶看御来光是富士独有的壮景。在 3,600 米高空没有一丝城市光污染，上下山脊彼此看不清面庞，只听见沉稳的呼吸声、金刚杖叩击岩石声与静静蠕动的星河火龙。',
    },
    {
      id: 'w-osawa-warning',
      category: 'hazard',
      stationM: 4178,
      sideM: -12.5,
      radiusM: 16,
      title: '西麓大泽崩塌警戒封锁线',
      elevLabel: '3,704 m',
      photoCaption: '富士山震撼的地质大崩塌——西麓大泽崩（大沢崩れ）',
      focus: { lookAtStationM: 4178, lookAtSideM: -12.5, lookAtHeightM: 1.4, camDistM: 7.5, camPitchRad: 0.18, fovDeg: 46, pinLabel: '大泽崩塌警戒线' },
      clue: '接近夜攀段终点前留意左侧深渊边缘，警戒木栏外山壁骤然断落成深不见底的崩塌沟谷。',
      summary: '护栏外侧是向西骤然切开的千米深谷——富士山正在缓慢自我侵蚀的巨大伤口“大泽崩塌”。',
      story: '约千年前形成的大泽崩塌宽达 500 米、深逾 150 米，每年仍有约 16 万立方米碎岩倾泻入谷底。警戒线严禁一切攀登者靠近西壁边缘。',
    },

    // --- Act 5: Ohachimeguri Crater Rim & Kengamine 3,776m Summit (5,140 -> 5,372.6m) ---
    {
      id: 'w-summit-post-office',
      category: 'relic',
      stationM: 5175,
      sideM: 6.5,
      radiusM: 15,
      title: '富士顶上邮便局与赤红邮筒',
      elevLabel: '3,718 m',
      photoCaption: '日本海拔最高的富士顶上邮便局（3,715m），可盖专属登顶风景邮戳',
      focus: { lookAtStationM: 5172, lookAtSideM: 10.6, lookAtHeightM: 2.4, camDistM: 12.5, camPitchRad: 0.16, fovDeg: 46, pinLabel: '富士顶上邮便局' },
      clue: '刚踏上山顶钵巡步道望向右侧，瓦顶石墙小屋前立着一只在云海晨光中闪亮的漆红圆筒。',
      summary: '日本海拔最高的邮局！在 3,718 米云端盖上一枚富士风景邮戳，寄出穿越云海的明信片。',
      story: '顶上邮便局自 1906 年起每夏开局两个月，工作人员与邮袋曾靠强力背夫一步步背上山顶。投入这只漆红邮筒的每一张明信片，都带着剑峰稀薄空气的温度。',
    },
    {
      id: 'w-daionaiin-crater-vista',
      category: 'vista',
      stationM: 5246,
      sideM: -5.5,
      radiusM: 18,
      title: '大内院火山口 · 240 米深邃地心巨碗',
      elevLabel: '3,735 m',
      photoCaption: '直径约 780 米、深达 240 米的富士山大内院火山口巨碗',
      focus: { lookAtAzimuthDeg: 32, lookAtElevDeg: -16, lookAtDistM: 420, camElevM: 5.5, fovDeg: 48, pinLabel: '大内院火山口 · 深 240m' },
      clue: '穿过浅间奥宫朱漆鸟居后靠近火口一侧岩缘，脚下大地骤然陷落成百米深邃雪壁巨碗。',
      summary: '脚下右侧骤然裂开直径 780 米、深达 240 米的巨型火山口“大内院”，万年残雪嵌在赤黑岩壁间！',
      story: '绕行火山口一周称为“钵巡”（Ohachimeguri）。晨光斜切入漆黑喷火口，冰川般的万年残冰“虎岩雪溪”与八座环口山峰（富士八峰）共同构成震撼灵魂的地质剧场。',
    },
    {
      id: 'w-kengamine-monument',
      category: 'vista',
      stationM: 5364,
      sideM: 0,
      radiusM: 18,
      title: '日本最高峰 · 剑峰 3,776m 石碑与测候所',
      elevLabel: '3,776 m',
      photoCaption: '日本最高点——剑峰 3,776 米石碑与原气象测候所实景',
      focus: { lookAtRouteEnd: true, lookAtWorldDelta: [-4.4, -1.8], lookAtHeightM: 2.35, pinLiftM: 0.40, camDistM: 13.6, camAzimuthDeg: 24, camPitchRad: 0.08, fovDeg: 48, pinLabel: '剑峰 3,776m 石碑与测候所' },
      clue: '翻过最后一道陡峭“马之背”火山砂脊，白色网格雷达穹顶与刻字花岗岩方碑正守候在列岛之巅。',
      summary: '翻过最后一道陡峭“马之背”火山砂脊，触摸日本最高点花岗岩石碑与白色气象雷达圆顶！',
      story: '剑峰海拔 3,776 米，旁侧矗立着 1932 年启用的旧富士山测候所。站在日本列岛之巅，东方是太平洋金色御来光，北方是富士五湖，西方遥望南阿尔卑斯连峰——天地豁然无界。',
    },
  ],

  // =========================================================================
  // 5 CREST CINEMA MOMENTS (2.39:1 Letterbox + Poetic Reveal Card)
  // =========================================================================
  crestMoments: [
    {
      id: 'crest-forest-exit',
      stationM: 184,
      title: '林线尽头 · 富士初露',
      subtitle: '告别最后一片亚高山冷杉，赤色火山巨锥与太平洋云海轰然展开',
      track: '小御岳晨雾 · Komitake Cedar Mist',
      durationSec: 5.0,
    },
    {
      id: 'crest-five-lakes',
      stationM: 1296,
      title: '五湖镜面 · 群峰环拱',
      subtitle: '回望北麓，河口湖与山中湖如翡翠嵌于古熔岩台地之间',
      track: '火山砾步韵 · Scoria Switchbacks',
      durationSec: 5.0,
    },
    {
      id: 'crest-toriiso-clouds',
      stationM: 2386,
      title: '云瀑之上 · 七合目熔岩脊',
      subtitle: '穿过朱漆鸟居与金刚杖炉火，整片东麓云海已在脚下翻涌',
      track: '七合目朱漆风 · Vermilion Torii Breeze',
      durationSec: 5.2,
    },
    {
      id: 'crest-akafuji',
      stationM: 3744,
      title: '赤富士 · 浮世绘的绯红时刻',
      subtitle: '八合五勺御来光馆绝壁，落日点燃三千五百米火山碎屑坡',
      track: '赤富士云海 · Crimson Sea of Clouds',
      durationSec: 5.4,
    },
    {
      id: 'crest-goraiko-crater',
      stationM: 5242,
      title: '御来光破云 · 大内院火山口与剑峰',
      subtitle: '晨曦撕裂云海，右侧 240 米火山巨碗，前方即是日本最高峰 3,776m',
      track: '剑峰御来光 · Kengamine Goraiko Dawn',
      durationSec: 5.6,
    },
  ],

  // =========================================================================
  // 8 MOUNTAIN RADIO & HUT KEEPER NARRATIVE BEATS
  // =========================================================================
  radioBeats: [
    { id: 'rb-1', stationM: 16, speaker: '五合目小御岳守山人', text: '欢迎来到吉田五合目。穿过前面那座朱漆鸟居，顺着冷杉古道慢慢走，别急着赶路——林缘边常有梅花鹿和江户老石碑。' },
    { id: 'rb-2', stationM: 175, speaker: '五合目小御岳守山人', text: '再往上走二十步就走出冷杉林了！抬头看看前方——整座富士山正等着你。' },
    { id: 'rb-3', stationM: 1142, speaker: '六合目安全指导员', text: '六合目风速 7 米/秒，能见度极佳。左手边那条拉着警戒绳的旧精进口溶岩洞已经封闭，千万别跨越护栏！' },
    { id: 'rb-4', stationM: 2238, speaker: '七合目鸟居庄店主', text: '手脚并用爬上这块玄武岩阶，就到鸟居庄了！炉子里烧印铁正热着，歇口气再俯瞰一下山中湖吧。' },
    { id: 'rb-5', stationM: 3688, speaker: '御来光馆馆主', text: '欢迎抵达八合五勺御来光馆，今晚红霞把整面坡都烧成赤富士了！进屋喝杯热焙茶，待会儿山脊会有阵风。' },
    { id: 'rb-6', stationM: 4005, speaker: '夜攀领队 · 健太', text: '现在凌晨 2 点 45 分，抬头看银河，再回头看脚下那条头灯火龙——保持匀速呼吸，九合目鸟居就在前头！' },
    { id: 'rb-7', stationM: 5165, speaker: '顶上邮便局局长', text: '恭喜登上富士山顶！东方云海已经泛金了，经过赤色邮筒和奥宫鸟居，右侧就是 240 米深的大内院火山口。' },
    { id: 'rb-8', stationM: 5312, speaker: '御来光馆无线电', text: '前方就是最后一道“马之背”火山砂陡坡！翻过去就是日本最高峰剑峰 3,776m——全山都在为你鼓掌！' },
  ],

  // =========================================================================
  // 3 YAMAGOYA MOUNTAIN HUT SHELTERS (Free Warmth, Stamina & Hot Tea Refill)
  // =========================================================================
  shelters: [
    { id: 'sh-6th', stationM: 1152, sideM: -4.5, radiusM: 14, name: '六合目安全指导中心' },
    { id: 'sh-7th', stationM: 2290, sideM: 5.5, radiusM: 15, name: '七合目鸟居庄山小屋' },
    { id: 'sh-goraiko', stationM: 3710, sideM: -4.5, radiusM: 16, name: '八合五勺御来光馆' },
  ],

  // =========================================================================
  // LIVING MOUNTAIN: CC0 PBR WILDLIFE + 24 ROLE-MATCHED NPCs + BREADCRUMBS + OBSTACLES
  // =========================================================================
  livingWorld: {
    wildlife: [
      {
        id: 'sika-deer',
        kind: 'quadruped',
        gait: 'quadruped',
        model: 'sika_deer.glb',
        heightM: 1.38,
        rotY: 0,
        cueText: '林缘梅花鹿竖起白尾，安静地注视着你的步伐…',
        instances: [
          { stationM: 44, sideM: -12.0, yawOffset: 1.4, scale: 0.96 },
          { stationM: 106, sideM: -11.5, yawOffset: 1.2, scale: 1.05 },
          { stationM: 116, sideM: -14.0, yawOffset: 0.5, scale: 0.88 },
          { stationM: 154, sideM: 13.0, yawOffset: -1.6, scale: 0.96 },
        ],
      },
      {
        id: 'pack-horse',
        kind: 'quadruped',
        gait: 'quadruped',
        model: 'mountain_horse.glb',
        heightM: 1.72,
        rotY: 0,
        cueText: '五合目登山马甩了甩鬃毛，铜铃在晨雾中清脆作响',
        instances: [
          { stationM: 48, sideM: 12.2, yawOffset: -1.35, scale: 1.0 },
          { stationM: 58, sideM: 9.8, yawOffset: -1.1, scale: 1.02 },
          { stationM: 68, sideM: 11.2, yawOffset: -1.6, scale: 0.98 },
        ],
      },
      {
        id: 'red-fox',
        kind: 'quadruped',
        gait: 'quadruped',
        model: 'red_fox.glb',
        heightM: 0.68,
        rotY: 0,
        cueText: '一只本州赤狐从黑曜石岩缝探出头，蓬松红尾轻轻晃动',
        instances: [
          { stationM: 1252, sideM: 13.5, yawOffset: -1.3, scale: 1.0 },
          { stationM: 1265, sideM: 16.5, yawOffset: -0.9, scale: 0.92 },
          { stationM: 2358, sideM: -14.5, yawOffset: 1.1, scale: 0.95 },
        ],
      },
      {
        id: 'mountain-hawk',
        kind: 'bird',
        gait: 'static',
        model: 'mountain_hawk.glb',
        heightM: 0.62,
        rotY: 0,
        instances: [
          { stationM: 195, sideM: 18, aglM: 28, orbitRadiusM: 44, orbitSpeed: 0.23, scale: 1.15 },
          { stationM: 1295, sideM: -14, aglM: 34, orbitRadiusM: 52, orbitSpeed: -0.20, scale: 1.2 },
          { stationM: 2375, sideM: 20, aglM: 30, orbitRadiusM: 48, orbitSpeed: 0.25, scale: 1.22 },
          { stationM: 3755, sideM: 26, aglM: 38, orbitRadiusM: 58, orbitSpeed: 0.21, scale: 1.25 },
          { stationM: 5260, sideM: -20, aglM: 42, orbitRadiusM: 64, orbitSpeed: -0.18, scale: 1.3 },
        ],
      },
    ],

    // 32 Role-Matched High-Res PBR Human NPCs across all 5 Acts (Zero Primitive Blobs!)
    // Uses the 5 verified shared PBR human GLBs in dist/assets/everest-npcs/
    npcs: [
      // Act 1a: 5th Station Komitake Plaza & Cedar Trail (8 NPCs)
      { model: 'shared:npc-hiker-rigged.glb', stationM: 22, sideM: -5.2, yawOffset: 0.8, tintHex: '#c84b31', walkSpanM: 0, pose: 'idle' },
      { model: 'shared:npc-hiker-rigged.glb', stationM: 32, sideM: -4.2, yawOffset: -0.5, tintHex: '#2f6556', walkSpanM: 0, pose: 'idle', heightM: 1.68 },
      { model: 'shared:npc-hiker-rigged.glb', stationM: 48, sideM: 4.2, yawOffset: 0.0, tintHex: '#2c5e8a', walkSpanM: 22, walkSpeedMps: 1.15 },
      { model: 'shared:npc-hiker-pack.glb', stationM: 62, sideM: 7.4, yawOffset: -1.4, tintHex: '#4f6246' },
      { model: 'shared:npc-climber-rigged.glb', stationM: 92, sideM: -3.6, yawOffset: 0.0, tintHex: '#d97a2b', walkSpanM: 18, walkSpeedMps: 1.05 },
      { model: 'shared:npc-winter-visitor.glb', stationM: 138, sideM: 6.2, yawOffset: -1.8, tintHex: '#35495e' },
      { model: 'shared:npc-medic.glb', stationM: 172, sideM: -3.2, yawOffset: 1.2, tintHex: '#a83328' },
      { model: 'shared:npc-hiker-rigged.glb', stationM: 196, sideM: 4.5, yawOffset: -0.9, tintHex: '#3b7365', walkSpanM: 0, pose: 'idle' },

      // Act 1b: 6th Station Safety Guidance Center & Scoria Slopes (5 NPCs)
      { model: 'shared:npc-medic.glb', stationM: 1148, sideM: -5.2, yawOffset: 1.3, tintHex: '#2c6b4f' },
      { model: 'shared:npc-hiker-rigged.glb', stationM: 1185, sideM: 3.4, yawOffset: 0.0, tintHex: '#c95c38', walkSpanM: 26, walkSpeedMps: 1.1 },
      { model: 'shared:npc-hiker-pack.glb', stationM: 1212, sideM: 6.0, yawOffset: -1.35, tintHex: '#4b5f52' },
      { model: 'shared:npc-climber-rigged.glb', stationM: 1242, sideM: -3.8, yawOffset: 0.0, tintHex: '#426b9c', walkSpanM: 20, walkSpeedMps: 1.0 },
      { model: 'shared:npc-winter-visitor.glb', stationM: 1296, sideM: -3.4, yawOffset: 2.7, tintHex: '#6c503a' },

      // Act 2: 7th Station Toriiso & Lava Steps (5 NPCs)
      { model: 'shared:npc-climber-rigged.glb', stationM: 2232, sideM: 3.2, yawOffset: 0.0, tintHex: '#d4482c', walkSpanM: 16, walkSpeedMps: 0.92 },
      { model: 'shared:npc-hiker-rigged.glb', stationM: 2258, sideM: -4.4, yawOffset: 0.9, tintHex: '#3e6e68', walkSpanM: 0, pose: 'idle' },
      { model: 'shared:npc-hiker-pack.glb', stationM: 2286, sideM: 6.2, yawOffset: -1.5, tintHex: '#5c3c28' },
      { model: 'shared:npc-hiker-rigged.glb', stationM: 2334, sideM: -3.4, yawOffset: 0.0, tintHex: '#346482', walkSpanM: 18, walkSpeedMps: 0.95 },
      { model: 'shared:npc-winter-visitor.glb', stationM: 2394, sideM: 4.2, yawOffset: -1.2, tintHex: '#8a5d2e' },

      // Act 3: 8.5th Station Goraikokan Akafuji Cliff (6 NPCs)
      { model: 'shared:npc-climber-rigged.glb', stationM: 3662, sideM: -3.0, yawOffset: 0.0, tintHex: '#2f658a', walkSpanM: 14, walkSpeedMps: 0.84 },
      { model: 'shared:npc-hiker-rigged.glb', stationM: 3678, sideM: 4.1, yawOffset: -0.6, tintHex: '#d47c2c', walkSpanM: 16, walkSpeedMps: 0.88 },
      { model: 'shared:npc-hiker-pack.glb', stationM: 3705, sideM: -5.2, yawOffset: 1.4, tintHex: '#253d63' },
      { model: 'shared:npc-hiker-rigged.glb', stationM: 3726, sideM: 4.8, yawOffset: -1.1, tintHex: '#3c705d', walkSpanM: 0, pose: 'idle' },
      { model: 'shared:npc-climber-rigged.glb', stationM: 3742, sideM: 3.6, yawOffset: -0.8, tintHex: '#d94526', walkSpanM: 15, walkSpeedMps: 0.85 },
      { model: 'shared:npc-medic.glb', stationM: 3812, sideM: -3.4, yawOffset: 0.6, tintHex: '#c97e2a' },

      // Act 4: 9th Station Midnight Headlamp Climbers (5 NPCs)
      { model: 'shared:npc-climber-rigged.glb', stationM: 4018, sideM: -2.6, yawOffset: 0.0, tintHex: '#cf3c24', walkSpanM: 14, walkSpeedMps: 0.72 },
      { model: 'shared:npc-hiker-rigged.glb', stationM: 4056, sideM: 3.1, yawOffset: 0.0, tintHex: '#d98f2b', walkSpanM: 15, walkSpeedMps: 0.74 },
      { model: 'shared:npc-climber-rigged.glb', stationM: 4092, sideM: 2.8, yawOffset: 0.0, tintHex: '#2c689c', walkSpanM: 16, walkSpeedMps: 0.70 },
      { model: 'shared:npc-hiker-pack.glb', stationM: 4166, sideM: -3.2, yawOffset: 0.4, tintHex: '#d48d2a' },
      { model: 'shared:npc-hiker-rigged.glb', stationM: 4202, sideM: 2.9, yawOffset: -0.5, tintHex: '#3f766a', walkSpanM: 12, walkSpeedMps: 0.68 },

      // Act 5: Ohachimeguri Crater Rim & Kengamine 3,776m Summit (4 NPCs)
      { model: 'shared:npc-hiker-rigged.glb', stationM: 5172, sideM: 4.8, yawOffset: -1.4, tintHex: '#b83227', walkSpanM: 0, pose: 'idle' },
      { model: 'shared:npc-winter-visitor.glb', stationM: 5248, sideM: -3.2, yawOffset: -1.6, tintHex: '#2e587d' },
      { model: 'shared:npc-hiker-rigged.glb', stationM: 5304, sideM: 4.2, yawOffset: -1.1, tintHex: '#4f7a68', walkSpanM: 14, walkSpeedMps: 0.76 },
      { model: 'shared:npc-climber-rigged.glb', stationM: 5356, sideM: 3.4, yawOffset: -1.2, tintHex: '#e09a2f', walkSpanM: 0, pose: 'idle' },
    ],

    // Off-trail & Switchback Wooden Guide Stakes (spatial curiosity breadcrumbs!)
    breadcrumbs: [
      { stationM: 76, sideM: -4.2 }, { stationM: 94, sideM: -7.8 }, // Lead eye toward Sika Deer
      { stationM: 124, sideM: 5.5 }, { stationM: 136, sideM: 8.5 }, // Lead eye toward Edo Fujiko stele
      { stationM: 158, sideM: -3.2 }, { stationM: 184, sideM: 3.4 },
      { stationM: 1168, sideM: 4.2 }, { stationM: 1196, sideM: -5.8 }, { stationM: 1208, sideM: -9.6 }, // Toward closed Shojinguchi
      { stationM: 1236, sideM: 6.2 }, { stationM: 1246, sideM: 10.2 }, // Toward Red Fox
      { stationM: 1278, sideM: -4.0 }, { stationM: 1308, sideM: -4.2 },
      { stationM: 2212, sideM: -4.2 }, { stationM: 2266, sideM: 4.0 }, { stationM: 2314, sideM: -5.5 },
      { stationM: 2328, sideM: -9.2 }, // Toward 1707 Hoei Volcanic Bomb
      { stationM: 2362, sideM: 5.4 }, { stationM: 2402, sideM: 3.8 },
      { stationM: 3664, sideM: 5.2 }, { stationM: 3692, sideM: -4.2 }, { stationM: 3732, sideM: 4.5 },
      { stationM: 3772, sideM: -4.6 }, { stationM: 3792, sideM: -7.8 }, { stationM: 3832, sideM: 5.0 },
      { stationM: 4002, sideM: 3.6 }, { stationM: 4052, sideM: -3.8 }, { stationM: 4098, sideM: 3.8 },
      { stationM: 4148, sideM: -4.2 }, { stationM: 4168, sideM: -8.6 }, { stationM: 4195, sideM: 3.4 },
      { stationM: 5156, sideM: 4.0 }, { stationM: 5196, sideM: -3.8 }, { stationM: 5232, sideM: -4.2 },
      { stationM: 5276, sideM: 3.6 }, { stationM: 5312, sideM: -3.4 }, { stationM: 5342, sideM: 3.4 },
    ],

    // Authentic Closed-Trail Warning Barricades (solid colliders!)
    closedTrails: [
      { stationM: 1216, sideM: -11.8, yawOffset: 0.9, label: '旧精进口溶岩洞封闭护栏' },
      { stationM: 2324, sideM: -13.0, yawOffset: 1.1, label: '七合目落石危险封锁线' },
      { stationM: 4178, sideM: -11.0, yawOffset: 1.25, label: '西麓大泽崩塌警戒栏' },
    ],

    // Grounded Volcanic Basalt Boulders (visual richness + real walk/ski obstacle collisions!)
    boulders: [
      { stationM: 84, sideM: 8.4, radiusM: 1.45 }, { stationM: 132, sideM: -9.2, radiusM: 1.8 },
      { stationM: 174, sideM: 9.0, radiusM: 1.55 }, { stationM: 206, sideM: -8.6, radiusM: 1.65 },
      { stationM: 1166, sideM: 9.8, radiusM: 1.6 }, { stationM: 1172, sideM: -8.2, radiusM: 1.7 },
      { stationM: 1206, sideM: 9.4, radiusM: 1.9 }, { stationM: 1244, sideM: -7.5, radiusM: 1.45 },
      { stationM: 1276, sideM: 8.8, radiusM: 1.75 }, { stationM: 1314, sideM: 7.2, radiusM: 1.5 },
      { stationM: 2212, sideM: 7.4, radiusM: 1.85 }, { stationM: 2236, sideM: -7.8, radiusM: 1.65 },
      { stationM: 2274, sideM: -8.6, radiusM: 2.0 }, { stationM: 2318, sideM: 8.5, radiusM: 1.7 },
      { stationM: 2338, sideM: -11.5, radiusM: 2.15, label: '1707 宝永火山弹巨岩' },
      { stationM: 2376, sideM: -8.4, radiusM: 1.75 }, { stationM: 2408, sideM: -7.8, radiusM: 1.6 },
      { stationM: 3682, sideM: -9.6, radiusM: 1.8 }, { stationM: 3696, sideM: 8.6, radiusM: 1.9 },
      { stationM: 3738, sideM: -9.0, radiusM: 1.65 }, { stationM: 3778, sideM: 9.2, radiusM: 1.95 },
      { stationM: 3826, sideM: -8.4, radiusM: 1.7 }, { stationM: 3856, sideM: 8.0, radiusM: 1.55 },
      { stationM: 3996, sideM: -7.6, radiusM: 1.65 }, { stationM: 4046, sideM: 7.8, radiusM: 1.75 },
      { stationM: 4088, sideM: -8.2, radiusM: 1.85 }, { stationM: 4134, sideM: 8.4, radiusM: 1.7 },
      { stationM: 4188, sideM: 8.0, radiusM: 1.6 },
      { stationM: 5156, sideM: -9.2, radiusM: 1.5 }, { stationM: 5192, sideM: 8.4, radiusM: 1.75 },
      { stationM: 5230, sideM: 8.2, radiusM: 1.8 }, { stationM: 5286, sideM: -8.4, radiusM: 1.65 },
      { stationM: 5334, sideM: -7.8, radiusM: 1.55 },
      // Strategic flanking volcanic boulders along the Yoshida Ski Gully for thrilling carving!
      { x: 675, z: -835, radiusM: 2.3, label: '雪溪玄武巨岩' },
      { x: 965, z: -1355, radiusM: 2.5, label: '雪溪玄武巨岩' },
      { x: 1215, z: -1955, radiusM: 2.4, label: '雪溪玄武巨岩' },
      { x: 1325, z: -2680, radiusM: 2.2, label: '雪溪玄武巨岩' },
      { x: 935, z: -3425, radiusM: 2.0, label: '林缘火山巨岩' },
    ],
  },

  // =========================================================================
  // 60Hz SKIING, BAROMETRIC PARAGLIDING & 4 CURATED FUJI FREERIDE DROP-IN LINES
  // =========================================================================
  buildDescentConfig(survey) {
    const skiWps = (survey.meta.skiWaypoints || []).map((w, idx) => ({
      id: w.id,
      // Shift summit drop-in lip slightly east (+62m) into the open powder gully cleanly clear of the 9th-Station Torii crest!
      x: idx === 0 ? 642.0 : w.x,
      z: idx === 0 ? -618.0 : w.z,
      alt: idx === 0 ? 3628 : w.alt,
      label: w.label,
    }));
    const glideWps = (survey.meta.glideWaypoints || []).map((w) => ({
      id: w.id,
      x: w.x,
      z: w.z,
      alt: w.alt,
      label: w.label,
    }));
    const thermals = (survey.meta.thermals || []).map((th) => ({
      x: th.x,
      z: th.z,
      r: th.radiusM || 210,
      strength: th.strength || 5.0,
      topAlt: th.topAltM || 3900,
      label: th.label,
    }));

    const skiStart = skiWps[0] || { x: 642.0, z: -618.0 };
    const skiNext = skiWps[1] || { x: 825.2, z: -1067.5 };
    const skiEnd = skiWps.at(-1) || { x: 562.2, z: -3769.5 };
    const skiYaw = +Math.atan2(skiNext.x - skiStart.x, skiNext.z - skiStart.z).toFixed(4);

    const glStart = glideWps[0] || { x: 554.0, z: 22.0 };
    const glNext = glideWps[1] || { x: 890.0, z: -400.0 };
    const glEnd = glideWps.at(-1) || { x: 562.2, z: -3769.5 };
    const glYaw = +Math.atan2(glNext.x - glStart.x, glNext.z - glStart.z).toFixed(4);

    const hoeiYaw = +Math.atan2(HOEI_BOWL_PTS[1].x - HOEI_BOWL_PTS[0].x, HOEI_BOWL_PTS[1].z - HOEI_BOWL_PTS[0].z).toFixed(4);
    const subaYaw = +Math.atan2(SUBASHIRI_CHUTE_PTS[1].x - SUBASHIRI_CHUTE_PTS[0].x, SUBASHIRI_CHUTE_PTS[1].z - SUBASHIRI_CHUTE_PTS[0].z).toFixed(4);

    const lines = [
      {
        id: 'yoshida-snow-gully',
        name: '剑峰 · 吉田大雪溪直降',
        subtitle: '3,662m 山顶雪溪 → 吉田五合目 · 1,360m 超长粉雪直降与极速回转门',
        mode: 'ski',
        startX: skiStart.x,
        startZ: skiStart.z,
        startYaw: skiYaw,
        targetX: skiEnd.x,
        targetZ: skiEnd.z,
        parSec: 78,
        goldScore: 4600,
      },
      {
        id: 'hoei-crater-bowl',
        name: '宝永火口 · 火山巨碗粉雪',
        subtitle: '3,435m 宝永喷火口上缘 → 2,113m 火山碗底 · 巨幅弧形碗壁大角度刻滑与腾空',
        mode: 'ski',
        startX: HOEI_BOWL_PTS[0].x,
        startZ: HOEI_BOWL_PTS[0].z,
        startYaw: hoeiYaw,
        targetX: HOEI_BOWL_PTS.at(-1).x,
        targetZ: HOEI_BOWL_PTS.at(-1).z,
        parSec: 68,
        goldScore: 4200,
      },
      {
        id: 'subashiri-sand-chute',
        name: '须走大砂走 · 疾速刻滑道',
        subtitle: '3,427m 东坡开阔直道 → 1,895m 林线缓坡 · 极速风阻俯冲与连环雪檐跳台',
        mode: 'ski',
        startX: SUBASHIRI_CHUTE_PTS[0].x,
        startZ: SUBASHIRI_CHUTE_PTS[0].z,
        startYaw: subaYaw,
        targetX: SUBASHIRI_CHUTE_PTS.at(-1).x,
        targetZ: SUBASHIRI_CHUTE_PTS.at(-1).z,
        parSec: 84,
        goldScore: 5000,
      },
      {
        id: 'fuji-five-lakes-glide',
        name: '五湖云海 · 剑峰极速翼伞',
        subtitle: '3,776m 火口缘悬崖助跑 → 热气流风环穿越 → 俯瞰富士五湖降落五合目',
        mode: 'glide',
        startX: glStart.x,
        startZ: glStart.z,
        startYaw: glYaw,
        targetX: glEnd.x,
        targetZ: glEnd.z,
        parSec: 115,
        goldScore: 4800,
      },
    ];

    return {
      defaultYaw: skiYaw,
      ski: {
        waypoints: skiWps,
        summitOrigin: [skiStart.x, skiStart.z],
        summitSnap: [skiStart.x, skiStart.z],
        summitTarget: [skiNext.x, skiNext.z],
        baseTarget: [skiEnd.x, skiEnd.z],
        baseFinishRadiusM: 185,
        safePos: [skiStart.x, skiStart.z],
        defaultYaw: skiYaw,
      },
      glide: {
        thermals,
        waypoints: glideWps,
        summitOrigin: [glStart.x, glStart.z],
        summitLaunch: [glStart.x, glStart.z],
        summitLaunchYaw: glYaw,
        baseTarget: [glEnd.x, glEnd.z],
        baseLzRadiusM: 185,
        midCampTarget: [glideWps[2]?.x ?? 1020, glideWps[2]?.z ?? -1450],
        cloudDeckRange: [1750, 2150],
        ridgeCushionMinAltM: 2100,
        windDir: [0.82, -0.57],
        startAltM: 3740,
        defaultYaw: glYaw,
      },
      freeride: {
        lines,
        pbStorageKey: 'fuji.freeride.pb.v1',
        baseTarget: [skiEnd.x, skiEnd.z],
        glideLineId: 'fuji-five-lakes-glide',
        groupName: '富士山自由式速降赛道（雪檐跳台、极速旗门、高空风环）',
        skiLineSpecs: [
          {
            lineId: 'yoshida-snow-gully',
            pts: skiWps.map((w) => ({ x: w.x, z: w.z })),
            gateDists: [55, 150, 260, 480, 760, 1120, 1560, 2040, 2560, 3080],
            kickerDists: [108, 360, 920, 1340, 1820, 2320, 2820],
            slalomAmp: 12.5,
            firstKickerOffset: 7.0,
            tightGatesUpTo: 3,
          },
          {
            lineId: 'hoei-crater-bowl',
            pts: HOEI_BOWL_PTS,
            gateDists: [54, 145, 250, 470, 740, 1080, 1480, 1920, 2420, 2940],
            kickerDists: [104, 355, 890, 1300, 1740, 2220],
            slalomAmp: 15.0,
            firstKickerOffset: 8.0,
            tightGatesUpTo: 3,
          },
          {
            lineId: 'subashiri-sand-chute',
            pts: SUBASHIRI_CHUTE_PTS,
            gateDists: [58, 155, 275, 540, 920, 1360, 1840, 2380, 2960, 3560],
            kickerDists: [110, 410, 1140, 1620, 2120, 2680, 3260],
            slalomAmp: 11.0,
            firstKickerOffset: 6.5,
            tightGatesUpTo: 3,
          },
        ],
        glideLinePts: glideWps.map((w) => ({ x: w.x, z: w.z })),
        ringSpecs: [
          { dist: 165, agl: 52, side: 0 },
          { dist: 420, agl: 118, side: 18 },
          { dist: 760, agl: 132, side: -22 },
          { dist: 1240, agl: 108, side: 24 },
          { dist: 1820, agl: 96, side: -24 },
          { dist: 2450, agl: 84, side: 20 },
          { dist: 3120, agl: 72, side: -18 },
          { dist: 3780, agl: 52, side: 0 },
        ],
      },
    };
  },
};

export default FUJI_PACK;
