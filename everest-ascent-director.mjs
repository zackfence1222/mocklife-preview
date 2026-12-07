// Everest 5-Act Grandeur Ascent Engine & Live 3D Terrain Ridge Flyover Director
// Preserves 100% of Mount Everest's 1:1 real-scale South Col route (14,677.5 m / 5,256 m -> 8,848.86 m)
// while structuring the ascent into 5 curated high-density real-scale acts (~1,205 m walkable) connected
// by live 3D aerial ridge flyovers over the actual DEM, with a toggleable 1:1 realistic mode.
// Pure ESM, zero external dependencies, NaN-safe, zero per-frame GC in update().

const STORAGE_MODE_KEY = 'everest.ascent.mode.v1';
const STORAGE_PACK_KEY = 'everest.ascent.pack.v1';
const STORAGE_CAIRNS_KEY = 'everest.ascent.userCairns.v1';
const STORAGE_LIKED_KEY = 'everest.ascent.likedCairns.v1';

const ROUTE_DEFAULT_LEN_M = 14677.5;
const SCAN_DURATION_SEC = 2.8;
const SCAN_COOLDOWN_SEC = 4.5;
const SCAN_RADIUS_MAX_M = 55;
const SHELTER_RADIUS_M = 7.5;

const clamp = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
};
const smootherstep = (x) => {
  const t = clamp(x, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

// Advance solar hour forward around the 24-hour clock so dusk -> starry night -> dawn glides naturally.
function lerpSolarHourForward(h0, h1, t) {
  const a = ((Number.isFinite(h0) ? h0 : 7.5) % 24 + 24) % 24;
  const b = ((Number.isFinite(h1) ? h1 : 7.5) % 24 + 24) % 24;
  let delta = (b - a + 24) % 24;
  if (delta > 16) delta -= 24; // Avoid wrapping nearly a full day for small backward tweaks.
  return (((a + delta * clamp(t, 0, 1)) % 24) + 24) % 24;
}

function safeStorageGet(storage, key) {
  try {
    const s = storage || globalThis.localStorage;
    return s && typeof s.getItem === 'function' ? s.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeStorageSet(storage, key, val) {
  try {
    const s = storage || globalThis.localStorage;
    if (s && typeof s.setItem === 'function') s.setItem(key, val);
  } catch {
    // Ignore private-mode / sandboxed storage errors.
  }
}

// Weather preset mapping bridging director labels ('crisp'|'windy'|'blizzard') to everest-weather-system.mjs IDs.
const WEATHER_TO_PRESET = Object.freeze({
  crisp: 'clear',
  windy: 'banner',
  blizzard: 'blizzard',
});

// Surveyed South Col route station reference table (used for fallbacks & echo anchors).
export const SURVEYED_STATIONS = Object.freeze([
  { id: 'base', label: '珠峰大本营', stationM: 0, altM: 5256 },
  { id: 'bridge-start', label: '昆布冰瀑梯桥起点', stationM: 2995.6, altM: 5708 },
  { id: 'bridge-end', label: '昆布冰瀑梯桥终点', stationM: 3002.8, altM: 5709 },
  { id: 'c1', label: '一号营地 (C1)', stationM: 5262.1, altM: 6042 },
  { id: 'c2', label: '二号营地 (C2)', stationM: 8103.2, altM: 6390 },
  { id: 'face-foot', label: '洛子壁脚', stationM: 10265.5, altM: 6772 },
  { id: 'wall-gate-end', label: '洛子壁蓝冰上锚', stationM: 10335.5, altM: 6821 },
  { id: 'c3', label: '三号营地 (C3)', stationM: 10730.6, altM: 7076 },
  { id: 'south-col', label: '南坳 · 四号营地 (C4)', stationM: 12611.7, altM: 7892 },
  { id: 'south-summit', label: '南峰', stationM: 14313.7, altM: 8748 },
  { id: 'ridge-start', label: '东南脊风口起点', stationM: 14328.7, altM: 8755 },
  { id: 'ridge-end', label: '东南脊风口终点', stationM: 14404.4, altM: 8783 },
  { id: 'summit', label: '珠峰顶峰', stationM: 14677.5, altM: 8848.86 },
]);

// 1. Complete Curated Alpine Expedition Kit (auto-equipped by default: crampons, 3 thermos sips, alpine O2 bonus, 3 pitons)
export const DEFAULT_PACK_SELECTION = Object.freeze(['speed-crampons', 'ginger-thermos', 'extra-o2']);

export const PACK_ITEMS = Object.freeze([
  Object.freeze({
    id: 'extra-o2',
    name: '高流备氧双瓶',
    shortName: '备氧双瓶',
    icon: 'O2',
    tag: '死亡带续航',
    summary: '氧气容量与携氧 +260L，高流供氧续航更久且供氧恢复更快',
    effects: Object.freeze({
      oxygenBonusL: 260,
      o2RecoveryMult: 1.45,
      highFlowDrainMult: 0.82,
    }),
  }),
  Object.freeze({
    id: 'speed-crampons',
    name: '竞速前齿冰爪',
    shortName: '前齿冰爪',
    icon: 'ICE',
    tag: '蓝冰提速',
    summary: '冰爪抓地 +20，蓝冰与陡坡移速 +14%，打滑失稳风险减半',
    effects: Object.freeze({
      iceGripBonus: 20,
      steepSpeedMult: 1.14,
      slipRiskMult: 0.5,
    }),
  }),
  Object.freeze({
    id: 'ginger-thermos',
    name: '保温热姜茶壶',
    shortName: '热姜茶壶',
    icon: 'TEA',
    tag: '瞬时回暖',
    summary: '3 次热姜茶补给，每次瞬时恢复 +45% 体力并驱散 -38% 严寒',
    effects: Object.freeze({
      thermosCharges: 3,
      staminaRestore: 45,
      coldReduce: 38,
    }),
  }),
  Object.freeze({
    id: 'piton-rack',
    name: '加长安全冰锥组',
    shortName: '安全冰锥',
    icon: 'PIN',
    tag: '绝壁锚定',
    summary: '随身安全冰锥 +2（共 5 支），洛子壁与风脊可更从容打锚卸载',
    effects: Object.freeze({
      pitonBonus: 2,
      maxPitons: 5,
    }),
  }),
]);

const PACK_BY_ID = new Map(PACK_ITEMS.map((item) => [item.id, item]));

// 2. 6 Seamless Real-Scale Stages Forming the 5-Act Everest Grandeur Arc
export const ASCENT_ACTS = Object.freeze([
  Object.freeze({
    id: 'act1a',
    index: 0,
    actNum: 1,
    code: '1A',
    dayLabel: 'Day 1',
    title: '第1幕·大本营启程',
    shortTitle: '大本营启程',
    goalLabel: '昆布冰瀑入口',
    zone: '珠峰大本营 · 昆布冰川',
    startM: 0,
    goalM: 165,
    lengthM: 165,
    solarHour: 6.80,
    weather: 'crisp',
    weatherPreset: 'clear',
    elevLabel: '5,256 → 5,288 m',
    startAltM: 5256,
    goalAltM: 5288,
    theme: '启程上山 · 仰望冰瀑',
    objective: '自由漫步大本营冰碛脊、煨桑圣坛与牦牛补给线，翻过碎石垭口抵达昆布冰瀑入口',
    nightMode: false,
    flyoverNext: Object.freeze({
      title: '飞越昆布冰瀑下段',
      subtitle: '5,288 m → 5,685 m · 纵览冰川碎裂带与万仞冰塔迷宫',
      durationSec: 4.3,
      lateralM: 68,
    }),
  }),
  Object.freeze({
    id: 'act1b',
    index: 1,
    actNum: 1,
    code: '1B',
    dayLabel: 'Day 1',
    title: '第1幕·昆布冰瀑梯桥',
    shortTitle: '冰瀑梯桥',
    goalLabel: '西冰斗门户',
    zone: '昆布冰瀑 · 冰隙铝梯桥',
    startM: 2990,
    goalM: 3110,
    lengthM: 125,
    solarHour: 8.55,
    weather: 'crisp',
    weatherPreset: 'banner',
    elevLabel: '5,685 → 5,732 m',
    startAltM: 5685,
    goalAltM: 5732,
    theme: '冰塔迷宫 · 凌空过梯桥',
    objective: '探访崩塌旧路与冰塔高肩，扣绳跨越昆布铝梯桥并登上西冰斗门户',
    requiredGate: 'bridge',
    nightMode: false,
    flyoverNext: Object.freeze({
      title: '飞越西冰斗下段与 C1 营地',
      subtitle: '5,732 m → 6,365 m · 掠过努子峰与洛子峰夹峙的沉默冰谷',
      durationSec: 4.5,
      lateralM: -86,
    }),
  }),
  Object.freeze({
    id: 'act2',
    index: 2,
    actNum: 2,
    code: '2',
    dayLabel: 'Day 1',
    title: '第2幕·西冰斗沉默之谷',
    shortTitle: '西冰斗',
    goalLabel: '西冰斗终点',
    zone: '西冰斗 · 二号营地 (C2)',
    startM: 7960,
    goalM: 8280,
    lengthM: 320,
    solarHour: 11.33,
    weather: 'crisp',
    weatherPreset: 'cloudsea',
    elevLabel: '6,360 → 6,425 m',
    startAltM: 6360,
    goalAltM: 6425,
    theme: '自由漫游 · 环山绝景',
    objective: '翻越西冰斗雪浪脊，探访 1996 旧营地与努子峰回声雪岬，遥望洛子壁',
    crestStationM: 8020,
    campStationM: 8103.2,
    detourStationM: 8155,
    nightMode: false,
    flyoverNext: Object.freeze({
      title: '飞越西冰斗腹地直逼洛子壁',
      subtitle: '6,425 m → 6,750 m · 千米高镜面蓝冰绝壁迎面耸立',
      durationSec: 4.5,
      lateralM: 92,
    }),
  }),
  Object.freeze({
    id: 'act3',
    index: 3,
    actNum: 3,
    code: '3',
    dayLabel: 'Day 2',
    title: '第3幕·洛子壁蓝冰绝壁',
    shortTitle: '洛子壁',
    goalLabel: '蓝冰上锚雪台',
    zone: '洛子壁 · 70m 蓝冰固定绳',
    startM: 10240,
    goalM: 10420,
    lengthM: 180,
    solarHour: 15.35,
    weather: 'windy',
    weatherPreset: 'banner',
    elevLabel: '6,745 → 6,850 m',
    startAltM: 6745,
    goalAltM: 6850,
    theme: '垂直博弈 · 蓝冰绝壁',
    objective: '沿固定绳攀上洛子蓝冰壁，登上上缘全景雪台俯瞰千米西冰斗',
    requiredGate: 'rope',
    nightMode: false,
    flyoverNext: Object.freeze({
      title: '暮色飞越三号营地直抵南坳死亡带',
      subtitle: '6,850 m → 7,892 m · 落日沉入云海，踏入海拔 8,000 米星夜',
      durationSec: 4.7,
      lateralM: -104,
    }),
  }),
  Object.freeze({
    id: 'act4',
    index: 4,
    actNum: 4,
    code: '4',
    dayLabel: 'Day 3',
    title: '第4幕·南坳死亡带星夜',
    shortTitle: '南坳星夜',
    goalLabel: '南坳冲顶营口',
    zone: '南坳 C4 · 8,000m 死亡带',
    startM: 12595,
    goalM: 12910,
    lengthM: 315,
    solarHour: 4.62,
    weather: 'blizzard',
    weatherPreset: 'blizzard',
    elevLabel: '7,892 → 7,990 m',
    startAltM: 7892,
    goalAltM: 7990,
    theme: '头灯星河 · 八千米荒原',
    objective: '穿行南坳氧气瓶荒原与静默岩龛，登上观星岩唇仰望冲顶头灯星河',
    crestStationM: 12630,
    nightMode: true,
    flyoverNext: Object.freeze({
      title: '破晓飞越阳台与南峰冲顶脊',
      subtitle: '7,990 m → 8,745 m · 第一缕金光照亮世界之巅东南刀脊',
      durationSec: 4.8,
      lateralM: 96,
    }),
  }),
  Object.freeze({
    id: 'act5',
    index: 5,
    actNum: 5,
    code: '5',
    dayLabel: 'Day 3',
    title: '第5幕·破晓东南脊与8848m',
    shortTitle: '日出金顶',
    goalLabel: '珠峰顶峰 8848m',
    zone: '东南山脊 · 希拉里台阶 → 珠峰顶峰',
    startM: 14310,
    goalM: 14616.87,
    lengthM: 306.87,
    solarHour: 5.92,
    weather: 'crisp',
    weatherPreset: 'cloudsea',
    elevLabel: '8,745 → 8,848.86 m',
    startAltM: 8745,
    goalAltM: 8848.86,
    theme: '日出金顶 · 登顶后极速速降',
    objective: '掠过 8,430m 自动气象站与南峰揭示脊，跨越希拉里台阶登顶 8,848.86 m',
    crestStationM: 14325,
    isFinal: true,
    nightMode: false,
    flyoverNext: null,
  }),
]);

const ACT_INDEX_BY_ID = new Map(ASCENT_ACTS.map((a, idx) => [a.id, idx]));
const STOP_TO_ACT_INDEX = Object.freeze({
  base: 0,
  bridge: 1,
  c2: 2,
  wall: 3,
  'south-col': 4,
  ridge: 5,
  summit: 5,
});
const STOP_DEFAULT_STATIONS = Object.freeze({
  base: 0,
  bridge: 2985,
  c2: 8103.2,
  wall: 10256,
  'south-col': 12611.7,
  ridge: 14327.1,
  summit: ROUTE_DEFAULT_LEN_M,
});

// 12 Authentic Asynchronous Climber Cairns / Prayer Flag Notes (screen-left = +sideM, screen-right = -sideM)
const CAIRN_SPECS = Object.freeze([
  { id: 'cairn-ebc-gate', actId: 'act1a', stationM: 22, sideM: 2.8, author: '夏尔巴·白玛', dateTag: '2026春', baseLikes: 412, text: '五色经幡挂起前先闻一缕桑烟。抬头看左前方那道高起的冰碛脊——爬上去能看见整片昆布冰瀑与牦牛队。' },
  { id: 'cairn-ebc-exit', actId: 'act1a', stationM: 138, sideM: -3.5, author: '山友·林溪', dateTag: '2025季', baseLikes: 186, text: '右侧 2023 年冰湖融陷后旧路已经封了。翻过前方冰碛垭口，就是昆布冰瀑的门户。' },
  { id: 'cairn-icefall-scan', actId: 'act1b', stationM: 2986, sideM: -2.9, author: '老K·2024春', dateTag: '2024春', baseLikes: 279, text: '右下方那架折断的铝梯是前年冰塔崩塌留下的。先绕开封路红旗，扣稳主锁再跨新梯桥。' },
  { id: 'cairn-icefall-far', actId: 'act1b', stationM: 3032, sideM: 3.4, author: '阿卓·拉萨', dateTag: '2026春', baseLikes: 334, text: '过桥后别急着离开——左侧冰塔高肩上挂着夏尔巴祈福经幡，爬上去一眼望见西冰斗入口！' },
  { id: 'cairn-cwm-crest', actId: 'act2', stationM: 8018, sideM: 3.4, author: '山友·林溪', dateTag: '2025季', baseLikes: 245, text: '登上这道雪浪脊千万停三秒——左望珠峰西肩，正前方整面洛子壁就在日光下发亮！' },
  { id: 'cairn-c2-camp', actId: 'act2', stationM: 8110, sideM: -3.6, author: '老周·南坡队', dateTag: '2025季', baseLikes: 198, text: 'C2 右侧平缓雪坪上是高海拔停机坪与橙色风向袋，再往前右侧雪窝里还埋着 1996 年风暴旧黄帐。' },
  { id: 'cairn-cwm-detour', actId: 'act2', stationM: 8172, sideM: 4.0, author: '雪豹·小满', dateTag: '2026春', baseLikes: 152, text: '往左前方高雪岬多走五十步——努子峰回声雪岬正对垂直雪槽，连雪鸦都在那儿盘旋！' },
  { id: 'cairn-lhotse-foot', actId: 'act3', stationM: 10248, sideM: -3.0, author: '夏尔巴·丹巴', dateTag: '2026春', baseLikes: 308, text: '右下方迫降岩台堆着几十年前的老路绳。前方 70 米蓝冰别硬拽，善用深脚窝和安全冰锥。' },
  { id: 'cairn-lhotse-top', actId: 'act3', stationM: 10356, sideM: 3.6, author: '陈默·2025季', dateTag: '2025季', baseLikes: 221, text: '翻出固定绳后往左上方雪台多爬几步，整个西冰斗像一块发光的银盆铺在脚下！' },
  { id: 'cairn-southcol-night', actId: 'act4', stationM: 12625, sideM: 3.3, author: '夜行者·阿澈', dateTag: '2026春', baseLikes: 367, text: '左前方高脊上有橙色闪烁信标，那片寒霜覆盖的氧气瓶荒原白天常有八千米黄嘴山鸦掠过。' },
  { id: 'cairn-deathzone-rock', actId: 'act4', stationM: 12748, sideM: -3.2, author: '老K·2024春', dateTag: '2024春', baseLikes: 289, text: '右侧黑岩凹壁挡住了大半横风，岩龛里安放着洁白哈达与冰镐——经过时请轻轻放慢脚步。' },
  { id: 'cairn-hillary-dawn', actId: 'act5', stationM: 14575, sideM: 2.5, author: '山友·林溪', dateTag: '2026春', baseLikes: 528, text: '翻过希拉里台阶，金光正好漫过云海！登顶后一定要试试滑雪或滑翔伞直飞大本营！' },
]);

// 26 Rich Off-Axis & On-Trail Discovery Wonders, Overlooks, Wildlife, Weather Stations, Blocked Routes & Dignified Memorials
const WONDER_SPECS = Object.freeze([
  // --- ACT 1A · EVEREST BASE CAMP (6 sites) ---
  { id: 'wonder-yak-caravan', actId: 'act1a', kind: 'wildlife', stationM: 38, sideM: 20, radiusM: 18, title: '喜马拉雅牦牛补给队', subtitle: '5,260 m · 冰川驼队', clue: '循着铜铃轻响，往大本营左侧碎石坡寻去', description: '挂着铜铃与红穗的长毛牦牛驮着钴蓝氧气与补给桶穿梭在冰碛石间，呼出团团白雾——它们是海拔五千米以上最可靠的伙伴。' },
  { id: 'wonder-ebc-med-dome', actId: 'act1a', kind: 'weather', stationM: 44, sideM: -16, radiusM: 15, title: '大本营医疗与气象穹顶', subtitle: '5,266 m · 喜马拉雅救援站', clue: '在主径右侧寻找迎风飞转的三杯风速计与黄色穹顶帐', description: '黄色圆顶帐外三杯风速计迎风飞转。医生们在此监测攀登者血氧、高空急流窗口与冰瀑震动预警。' },
  { id: 'wonder-1953-axe', actId: 'act1a', kind: 'relic', stationM: 58, sideM: -18, radiusM: 14, title: '1953 远征木柄冰镐', subtitle: '5,270 m · 历史遗痕', clue: '留意冰川右侧浅砾带里一截风化的岑木手柄', description: '冰川消融后重见天日的岑木长柄冰镐与旧铜水壶，见证着七十多年前首批南坡探路者踏入昆布谷的清晨。' },
  { id: 'wonder-puja-overlook', actId: 'act1a', kind: 'overlook', stationM: 64, sideM: 25, radiusM: 16, title: '昆布煨桑观景脊', subtitle: '5,275 m · 启程圣坛与豁然视野', clue: '顺着袅袅柏枝桑烟与五色经幡，登上左侧六米冰碛高脊', description: '攀上六米高的冰碛脊顶，柏枝桑烟在蓝天下笔直升腾，整片大本营、牦牛队与巍峨昆布冰瀑尽收眼底。' },
  { id: 'wonder-khumbu-memorial', actId: 'act1a', kind: 'memorial', stationM: 84, sideM: 25, radiusM: 15, title: '昆布远征者纪念玛尼塔', subtitle: '5,279 m · 静默致敬', clue: '在煨桑圣坛前方左侧，寻一座片麻岩垒成的玛尼纪念塔', description: '青灰片麻岩垒成的纪念塔上嵌着风蚀铜牌，五色经幡替长眠于雪山之间的攀登者与夏尔巴向导守望群峰。' },
  { id: 'wonder-ebc-kettle-blocked', actId: 'act1a', kind: 'blocked', stationM: 112, sideM: -26, radiusM: 16, title: '2023 冰川融陷封闭旧路', subtitle: '5,278 m · 冰湖改道遗址', clue: '出口右侧雪坡下，交叉红旗封锁着一片碧蓝冰川融湖', description: '交叉红橙旗杆封锁着脚下塌陷的碧蓝冰川融湖——活冰川每年都在移动，迫使夏尔巴路线队年年重开新道。' },

  // --- ACT 1B · KHUMBU ICEFALL (4 sites) ---
  { id: 'wonder-icefall-blocked-ladder', actId: 'act1b', kind: 'blocked', stationM: 2983, sideM: -16, radiusM: 15, title: '2024 崩塌旧路断裂铝梯', subtitle: '5,705 m · 封闭裂隙旧道', clue: '梯桥右下方幽蓝冰隙边，红黑警戒旗标着去年折断的旧路', description: '一架被冰塔倾覆砸弯的铝梯垂入幽蓝深渊，交叉警戒旗提醒后来者：去年的冰瀑通道已化作绝境。' },
  { id: 'wonder-serac-collapse', actId: 'act1b', kind: 'spectacle', stationM: 2993, sideM: -9.5, radiusM: 22, triggerEvent: 'avalanche', title: '昆布冰塔崩落奇观', subtitle: '5,696 m · 活冰川轰鸣', clue: '步入铝梯桥前夕，留神西侧冰塔林在晨光中的闷雷异动', description: '西侧百米外一座巨型蓝冰冰塔在晨光热胀下解裂倾泻，冰雾轰鸣横扫冰谷！' },
  { id: 'wonder-icefall-crampon', actId: 'act1b', kind: 'relic', stationM: 3052, sideM: 14, radiusM: 13, title: '冻在蓝冰中的旧冰爪与雪镜', subtitle: '5,720 m · 冰川时间胶囊', clue: '跨过铝梯桥后偏向左侧透明冰壁，寻找透出寒光的黄钢齿尖', description: '一只十二齿黄钢冰爪与裂痕雪镜从透明冰棱中露出半角——昆布冰川每天滑动近一米，缓缓吐出昔日痕迹。' },
  { id: 'wonder-icefall-sherpa-shrine', actId: 'act1b', kind: 'memorial', stationM: 3064, sideM: 22, radiusM: 16, title: '冰塔肩部夏尔巴祈福高脊', subtitle: '5,726 m · 冰瀑医生致敬台', clue: '冰瀑上缘左侧高耸雪肩上，有一串猎猎作响的祈福经幡', description: '登上冰瀑上缘最高雪丘，猎猎经幡纪念着每年清晨最先踏入冰塔林架桥修路的“冰瀑医生”，前方西冰斗豁然显现。' },

  // --- ACT 2 · WESTERN CWM (6 sites) ---
  { id: 'wonder-cwm-entry-wave', actId: 'act2', kind: 'overlook', stationM: 8018, sideM: 12, radiusM: 18, title: '西冰斗入口雪浪脊', subtitle: '6,381 m · 沉默之谷初现', clue: '迈上冰谷入口左侧那道五米风蚀雪浪脊，迎望洛子壁全貌', description: '迈上五米高的风蚀雪浪脊，世界骤然安静下来——珠峰西南壁、洛子壁与努子峰三面八千米冰壁环抱四周。' },
  { id: 'wonder-cwm-blocked-bridge', actId: 'act2', kind: 'blocked', stationM: 8062, sideM: -20, radiusM: 15, title: '封闭雪桥警戒裂隙', subtitle: '6,385 m · 暗裂绕行标识', clue: '前往 C2 途中右侧雪原上，两根交叉竹竿拦住了中空雪桥', description: '午后日照让这座天然雪桥内部中空。两根交叉竹竿与红布条拦住了直行捷径，引导队伍沿硬雪绕行。' },
  { id: 'wonder-swiss-1952', actId: 'act2', kind: 'relic', stationM: 8082, sideM: 4.5, radiusM: 15, title: '1952 瑞士探险队冰隙遗迹', subtitle: '6,386 m · 历史遗址', clue: '循主雪道左侧微凸雪棱，寻找早期瑞士探险队的木桥遗痕', description: '雷蒙·朗贝尔与丹增·诺盖当年曾在此架设早期木桥横跨西冰斗，开启南坡首登序章。' },
  { id: 'wonder-c2-helipad', actId: 'act2', kind: 'weather', stationM: 8115, sideM: -20.0, radiusM: 22, title: '二号营地 6,400m 救援停机坪', subtitle: '6,393 m · 极高海拔起降点', clue: '朝 C2 营地右侧平坦雪台望去，橙色风向袋正在风中绷直', description: '橙色 H 标志与绷直的风向袋标出喜马拉雅最高的高山直升机应急起降点，稀薄空气里每一次起落都惊心动魄。' },
  { id: 'wonder-cwm-1996-tent', actId: 'act2', kind: 'relic', stationM: 8148, sideM: -28, radiusM: 16, title: '1996 风暴旧营地残帐', subtitle: '6,396 m · 暴风雪记忆', clue: '越过停机坪再往右侧背风雪窝深处，有一片半埋的旧黄帆布', description: '半埋在背风雪窝中的撕裂黄帐与折断铝杆，在寒风里轻轻拍打。散落的旧式氧瓶诉说着那场改写珠峰史的风暴。' },
  { id: 'wonder-nuptse-promontory', actId: 'act2', kind: 'overlook', stationM: 8226, sideM: 32, radiusM: 18, title: '努子峰回声雪岬与冻原日志', subtitle: '6,420 m · 270° 环山绝壁视角', clue: '循左侧高山雪鸦盘旋的方向，登上正对努子峰的六米高雪岬', description: '登上六米高的雪岬顶，废弃红雪橇旁压着一只防水铝制日志盒。抬头便是努子峰近乎垂直的冰槽，雪鸦在脚下盘旋。' },

  // --- ACT 3 · LHOTSE WALL (3 sites) ---
  { id: 'wonder-lhotse-bivy', actId: 'act3', kind: 'relic', stationM: 10249, sideM: -9.5, radiusM: 15, title: '洛子壁脚迫降岩台与旧路绳', subtitle: '6,756 m · 历代路绳缠结处', clue: '蓝冰壁起点右下方避风岩阶，压着历代冰封的旧路绳与残帐', description: '几十年来各支队伍留下的黄蓝旧路绳冻成冰股，与半塌的橙色迫降小帐一起卡在避风岩阶上。' },
  { id: 'wonder-lhotse-rockfall', actId: 'act3', kind: 'blocked', stationM: 10290, sideM: -8.5, radiusM: 14, title: '黄带落石封闭旧线', subtitle: '6,790 m · 落石警戒区', clue: '攀至蓝冰中段时望向右侧灰黄岩带，红旗封锁了碎石旧槽', description: '上方灰黄石灰岩带在日晒冻融时频发碎石坠落，红旗封锁了旧直攀槽，迫使攀登者切入蓝冰主绳。' },
  { id: 'wonder-lhotse-balcony', actId: 'act3', kind: 'overlook', stationM: 10382, sideM: 19, radiusM: 17, title: '洛子蓝冰全景雪台', subtitle: '6,842 m · 千米垂直深渊', clue: '翻出固定绳后沿左侧雪檐再上数步，可俯瞰千米银色冰盆', description: '翻出固定绳后登临这座风蚀雪台——脚下 45° 镜面蓝冰直坠西冰斗，二号营地已缩成雪原上细小的光点。' },

  // --- ACT 4 · SOUTH COL DEATH ZONE (3 sites) ---
  { id: 'wonder-southcol-o2-graveyard', actId: 'act4', kind: 'relic', stationM: 12658, sideM: 21, radiusM: 18, title: '南坳 7,950m 氧气瓶荒原与信标', subtitle: '7,918 m · 死亡带边缘', clue: '在黑夜风雪左侧高坡，寻一盏周期闪烁的琥珀色应急信标', description: '数十只结满霜花的黄绿旧氧瓶散落在黑岩碎石坡上，一支琥珀色应急信标穿透暴风雪闪烁。令人惊叹的是，白天顽强的黄嘴山鸦偶尔竟会飞临这片八千米荒原。' },
  { id: 'wonder-southcol-tribute', actId: 'act4', kind: 'memorial', stationM: 12722, sideM: -14, radiusM: 16, title: '南坳静默岩龛 · 致敬长眠者', subtitle: '7,938 m · 献石致意', clue: '行至中段留意右侧背风黑岩凹壁，微光与白哈达静静守望', description: '深色片麻岩凹壁替长眠于死亡带的前行者挡住了凛冽西风。冰镐旁系着洁白哈达，风声在此骤然放轻——献上一块玛尼石，愿他们永远安息在星空之下。' },
  { id: 'wonder-southcol-geneva-lip', actId: 'act4', kind: 'overlook', stationM: 12868, sideM: -14, radiusM: 17, title: '南坳观星岩唇', subtitle: '7,982 m · 头灯星河升起之处', clue: '冲顶营口右侧突出的黑岩肩头，是仰望头灯星河的绝佳处', description: '踏上风蚀片麻岩突，整条冲顶队伍的头灯星河在三角冰壁上缓缓蜿蜒，漆黑天幕里星辰低垂如触手可及。' },

  // --- ACT 5 · SOUTHEAST RIDGE TO 8,848.86 m (4 walkable knife-edge ridge sites!) ---
  { id: 'wonder-2019-aws', actId: 'act5', kind: 'weather', stationM: 14358, sideM: 2.8, radiusM: 15, title: '2019 珠峰 8,430m 自动气象站', subtitle: '8,766 m · 世界最高观测站', clue: '沿破晓东南脊前行数十步，左侧岩台立着反光的三脚铝架', description: '2019 年科考队在极端缺氧中架设的全铝三脚气象站：太阳能板、数据箱与高速旋转的风杯迎着百公里急流记录地球屋脊的气象心跳。' },
  { id: 'wonder-kangshung-cornice', actId: 'act5', kind: 'blocked', stationM: 14415, sideM: -3.2, radiusM: 14, title: '康雄东壁悬雪檐警戒线', subtitle: '8,785 m · 三千米绝壁边缘', clue: '刀脊右侧临渊处插着警示红旗，切勿踏上虚悬的东壁雪檐', description: '高空西风在山脊东侧吹出脆弱的悬空雪檐，下方即是直坠三千米的康雄东壁深渊。红旗标出严禁踏越的安全界线。' },
  { id: 'wonder-ridge-tribute', actId: 'act5', kind: 'memorial', stationM: 14535, sideM: 3.5, radiusM: 14, title: '东南脊静默岩龛 · 守望晨光', subtitle: '8,810 m · 致敬攀登者', clue: '希拉里台阶前左侧背风岩角里，斜插着一柄系有白哈达的冰镐', description: '背风岩角里留着一柄斜插的钢冰镐与迎风轻扬的白哈达。每一场登顶，都站在无数前人用勇气丈量出的山脊之上。' },
  { id: 'wonder-hillary-crest', actId: 'act5', kind: 'overlook', stationM: 14560, sideM: -2.6, radiusM: 18, title: '希拉里台阶破晓之脊', subtitle: '8,814 m · 终极天际线', clue: '翻过最后一道岩雪刀脊，两侧万丈金色云海将豁然铺展', description: '翻过南峰揭示脊与希拉里台阶，左瞰尼泊尔无垠云海，右望西藏北壁群峰，金色晨光正将世界之巅点燃。' },
]);

// 6 Windbreak Shelter Rocks (Act 3, 4, 5)
const SHELTER_SPECS = Object.freeze([
  { id: 'shelter-act3-lower', actId: 'act3', stationM: 10242, sideM: -4.2, radiusM: SHELTER_RADIUS_M, label: '洛子壁脚背风岩' },
  { id: 'shelter-act3-upper', actId: 'act3', stationM: 10345, sideM: 4.0, radiusM: SHELTER_RADIUS_M, label: '蓝冰上缘挡风石台' },
  { id: 'shelter-act4-col', actId: 'act4', stationM: 12608, sideM: -4.5, radiusM: SHELTER_RADIUS_M, label: '南坳营地挡风岩壁' },
  { id: 'shelter-act4-mid', actId: 'act4', stationM: 12705, sideM: 4.4, radiusM: SHELTER_RADIUS_M, label: '死亡带一号背风巨岩' },
  { id: 'shelter-act4-upper', actId: 'act4', stationM: 12785, sideM: -4.2, radiusM: SHELTER_RADIUS_M, label: '死亡带二号避风岩肩' },
  { id: 'shelter-act5-ridge', actId: 'act5', stationM: 14455, sideM: -3.6, radiusM: SHELTER_RADIUS_M, label: '东南山脊挡风岩角' },
]);

// 3 Curated Death-Stranding 2.39:1 Crest Crane Reveals (+ Summit Apotheosis)
const CREST_SPECS = Object.freeze([
  {
    id: 'crest-cwm',
    actId: 'act2',
    stationM: 8020,
    windowM: 22,
    durationSec: 4.2,
    maxFovBoost: 6.0,
    zoomBoost: 7.5,
    shoulderBoost: -3.2,
    pitchBoost: 0.055,
    cinemaBars: true,
    trackTitle: 'Silent Cwm · 沉默之谷',
    trackSub: '西冰斗 · 6,375 m',
    title: '西冰斗 · 沉默之谷全景',
    subtitle: '6,375 m · 三面八千米巨峰环抱，洛子壁横亘天际',
  },
  {
    id: 'crest-star-river',
    actId: 'act4',
    stationM: 12630,
    windowM: 26,
    durationSec: 4.2,
    maxFovBoost: 5.0,
    zoomBoost: 5.5,
    shoulderBoost: 2.6,
    pitchBoost: 0.085,
    cinemaBars: true,
    trackTitle: 'Headlamp River · 头灯星河',
    trackSub: '南坳死亡带 · 7,892 m',
    title: '南坳星夜 · 头灯星河',
    subtitle: '7,892 m · 凌晨死亡带风口，头灯星河蜿蜒直指世界之巅',
  },
  {
    id: 'crest-dawn-ridge',
    actId: 'act5',
    stationM: 14325,
    windowM: 22,
    durationSec: 4.2,
    maxFovBoost: 6.0,
    zoomBoost: 6.5,
    shoulderBoost: -3.0,
    pitchBoost: 0.06,
    cinemaBars: true,
    trackTitle: 'Cloud Sea Apotheosis · 云海加冕',
    trackSub: '东南破晓脊 · 8,745 m',
    title: '破晓东南脊 · 云海加冕',
    subtitle: '8,745 m · 万丈金色云海铺展脚下，世界之巅触手可及',
  },
  {
    id: 'crest-summit',
    actId: 'act5',
    stationM: 14677.5,
    windowM: 35,
    durationSec: 4.2,
    maxFovBoost: 5.5,
    zoomBoost: 4.0,
    shoulderBoost: -2.0,
    pitchBoost: 0.055,
    cinemaBars: true,
    trackTitle: 'Cloud Sea Apotheosis · 云海加冕',
    trackSub: '世界之巅 · 8,848.86 m',
    title: '世界之巅 · 云海加冕',
    subtitle: '8,848.86 m · 金色日出漫过喜马拉雅群峰与无垠云海',
  },
]);

// 19 Sherpa Tenzing VHF Radio Beats (pure flowing film subtitles across all 5 acts)
const RADIO_SPECS = Object.freeze([
  { id: 'radio-act1a-start', trigger: 'act-enter', actId: 'act1a', text: '大本营呼叫，我是丹增。清晨第一缕金光正照在昆布冰瀑上——迎着经幡与引路风，向冰瀑入口出发。' },
  {
    id: 'radio-act1a-choice',
    trigger: 'station',
    actId: 'act1a',
    stationM: 28,
    text: '出发前最后一次对频。清晨蓝冰最结实，稳住呼吸步频——山就在那里，我全程守在无线电频道。',
  },
  { id: 'radio-act1a-goal', trigger: 'act-goal', actId: 'act1a', text: '干得漂亮，大本营已留在身后。顺着山风掠过冰川碎裂带，直飞海拔 5,685 米的昆布铝梯桥。' },
  { id: 'radio-act1b-start', trigger: 'act-enter', actId: 'act1b', text: '抵达昆布冰瀑 5,685 米！这里是整座山最活跃的冰塔迷宫，轻触雪面召唤引路风，可透视裂缝与安全雪道。' },
  { id: 'radio-act1b-avalanche', trigger: 'event', eventKey: 'avalanche', actId: 'act1b', text: '稳住！西侧老冰塔解裂崩塌，雪崩云柱距路线逾百米安全——趁冰雾散开，果断扣绳跨过铝梯桥！' },
  { id: 'radio-act1b-bridge', trigger: 'event', eventKey: 'bridge-crossed', actId: 'act1b', text: '凌空过桥太稳了！最凶险的冰瀑关已经甩在脚下，前面就是三峰环抱的西冰斗沉默之谷。' },
  { id: 'radio-act2-start', trigger: 'act-enter', actId: 'act2', text: '欢迎来到 6,365 米西冰斗！晨光正斜切雪谷，顺着步频节奏享受这段环山巡航，前方雪梁有绝景。' },
  { id: 'radio-act2-crest', trigger: 'event', eventKey: 'crest-cwm', actId: 'act2', text: '停步望一眼正前方——海拔七千米的洛子壁蓝冰巨墙，正在晨光里折射冷蓝光芒。' },
  {
    id: 'radio-act2-c2-choice',
    trigger: 'station',
    actId: 'act2',
    stationM: 8095,
    text: '抵达二号营地 C2。前头雪谷豁然开朗——右侧高脊能看尽整面洛子壁，左侧雪槽背风蓄力，随你心意踏雪前行。',
  },
  { id: 'radio-act2-goal', trigger: 'act-goal', actId: 'act2', text: '西冰斗穿越完成！系紧冰爪，山脊飞越正将你送往 6,750 米洛子壁蓝冰脚下。' },
  { id: 'radio-act3-start', trigger: 'act-enter', actId: 'act3', text: '洛子壁脚 6,750 米。70 米镜面蓝冰固定绳就在前面——手酸别硬拉，陡冰之上打入一枚安全冰锥就能立刻卸载。' },
  { id: 'radio-act3-mid', trigger: 'station', actId: 'act3', stationM: 10295, text: '已经爬过海拔六千八！横移找深脚窝把体重交给前齿冰爪，听风声注意阵风预警。' },
  { id: 'radio-act3-goal', trigger: 'act-goal', actId: 'act3', text: '太硬核了，你拿下了洛子壁蓝冰！暮色降临，越过三号营地，连夜升上 7,892 米南坳死亡带！' },
  { id: 'radio-act4-start', trigger: 'act-enter', actId: 'act4', text: '凌晨 4:37，欢迎进入 8,000 米门槛南坳！高原供氧已自动开启——看见前方山脊移动的头灯星河了吗？跟着他们前进。' },
  { id: 'radio-act4-gust', trigger: 'event', eventKey: 'gust-warning-act4', actId: 'act4', text: '暴雪强阵风要扑过来了！立刻靠进背风岩，或迎风伏低用冰镐稳身抗风！' },
  {
    id: 'radio-act4-night-choice',
    trigger: 'station',
    actId: 'act4',
    stationM: 12660,
    text: '零下三十四度的死亡带深夜，抬头望那条蜿蜒向上的头灯星河——漆黑寒风里，每一盏微光都是与你同行的攀登者。',
  },
  { id: 'radio-act4-o2', trigger: 'station', actId: 'act4', stationM: 12745, text: '风口空气极其稀薄，供氧已随坡度自动调流；挺过这段寒夜，前面就是金顶黎明！' },
  { id: 'radio-act5-start', trigger: 'act-enter', actId: 'act5', text: '破晓 5:57，南峰 8,745 米！云海正在燃成粉金，世界之巅只剩最后一段东南刀脊！' },
  {
    id: 'radio-act5-choice',
    trigger: 'station',
    actId: 'act5',
    stationM: 14328,
    text: '跨过东南脊风口，希拉里台阶近在咫尺。金色云海正在脚下燃亮——登顶之后，无论滑雪还是翼伞，我在大本营等你归来。',
  },
  { id: 'radio-summit', trigger: 'event', eventKey: 'summit', actId: 'act5', text: '8,848.86 米。从昆布冰瀑的第一缕晨光，到西冰斗的寂静、洛子壁的蓝冰与南坳星夜——此刻金色云海就在脚下翻涌。你的经幡已立于世界之巅，尽情俯瞰喜马拉雅，随时滑雪或御风归返大本营。' },
]);

// 5 Descent Spatial Echo Anchors (exact surveyed stations)
const DESCENT_ECHO_SPECS = Object.freeze([
  {
    id: 'south-col',
    actId: 'act4',
    stationM: 12611.7,
    altM: 7892,
    altMin: 7620,
    altMax: 8100,
    radiusM: 620,
    title: '掠过南坳 · 7,892 m',
    conqueredSub: (kmh, mode) =>
      `今夜你曾顶着暴雪与头灯星河一步步踏过这里——此刻正${mode === 'glide' ? '御风滑翔' : '高速飞驰'}，时速 ${kmh} km/h！`,
    defaultSub: (kmh) => `死亡带营地黄帐在身下飞速掠过 · 当前时速 ${kmh} km/h`,
  },
  {
    id: 'lhotse',
    actId: 'act3',
    stationM: 10300,
    altM: 6820,
    altMin: 6620,
    altMax: 7060,
    radiusM: 580,
    title: '俯冲洛子壁 · 6,820 m',
    conqueredSub: (kmh, mode) =>
      `曾经打下冰锥、寸步攀爬的那面蓝冰绝壁，此刻${mode === 'glide' ? '在翼伞下' : '在雪板下'}仅用几秒便纵情掠过（${kmh} km/h）！`,
    defaultSub: (kmh) => `70 米洛子壁蓝冰固定绳与绝壁雪坡在脚下呼啸退后 · ${kmh} km/h`,
  },
  {
    id: 'c2',
    actId: 'act2',
    stationM: 8103.2,
    altM: 6390,
    altMin: 6200,
    altMax: 6530,
    radiusM: 650,
    title: '横穿西冰斗 · 6,390 m',
    conqueredSub: (kmh) => `沉默之谷的 C2 营地正为你欢呼，三面八千米雪壁回荡着 ${kmh} km/h 的破风声！`,
    defaultSub: (kmh) => `西冰斗宽广粉雪冰盆在视野中铺展，极速穿行 · ${kmh} km/h`,
  },
  {
    id: 'icefall',
    actId: 'act1b',
    stationM: 2999,
    altM: 5708,
    altMin: 5540,
    altMax: 5880,
    radiusM: 680,
    title: '飞越昆布冰瀑 · 5,708 m',
    conqueredSub: (kmh) => `曾经屏息走过的铝梯桥与冰隙深渊，此刻化作身下闪耀的蓝色迷宫（${kmh} km/h）！`,
    defaultSub: (kmh) => `昆布冰瀑巍峨冰塔林在下方排开，大本营已近在咫尺 · ${kmh} km/h`,
  },
  {
    id: 'base',
    actId: 'act1a',
    stationM: 0,
    altM: 5256,
    altMin: 4900,
    altMax: 5365,
    radiusM: 560,
    title: '凯旋归返珠峰大本营 · 5,256 m',
    conqueredSub: () => '从大本营启程、登顶 8,848.86 m 再凌空速降归来——一场完整的珠峰 1:1 史诗闭环！',
    defaultSub: () => '安全降抵海拔 5,256 米珠峰南坡大本营，丹增已在经幡下等候！',
  },
]);

export function createAscentDirector({ trip, ground, onEvent, prepareTerrain, storage } = {}) {
  const g = trip?.g || null;
  const routeLengthM = Number.isFinite(g?.lengthM) ? g.lengthM : ROUTE_DEFAULT_LEN_M;
  const emit = (type, payload) => {
    if (typeof onEvent !== 'function') return;
    try {
      onEvent(type, payload);
    } catch {
      // Never allow listener errors to break simulation loop.
    }
  };

  // Safe route spline lookup (falls back cleanly to surveyed linear interpolation if trip.g absent).
  function safeAt(stationM) {
    const s = clamp(stationM, 0, routeLengthM);
    if (g && typeof g.at === 'function') {
      const p = g.at(s);
      if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) {
        return {
          x: p.x,
          y: Number.isFinite(p.y) ? p.y : 5256,
          z: p.z,
          stationM: Number.isFinite(p.stationM) ? p.stationM : s,
          yaw: Number.isFinite(p.yaw) ? p.yaw : 0,
        };
      }
    }
    // Synthetic linear fallback along surveyed stations.
    let lo = SURVEYED_STATIONS[0];
    let hi = SURVEYED_STATIONS[SURVEYED_STATIONS.length - 1];
    for (let i = 1; i < SURVEYED_STATIONS.length; i++) {
      if (SURVEYED_STATIONS[i].stationM >= s) {
        lo = SURVEYED_STATIONS[i - 1];
        hi = SURVEYED_STATIONS[i];
        break;
      }
    }
    const t = (s - lo.stationM) / Math.max(0.001, hi.stationM - lo.stationM);
    return { x: s * 0.5, y: lerp(lo.altM, hi.altM, t), z: s * 0.25, stationM: s, yaw: 1.1 };
  }

  function safeGround(x, z, fallbackY = 5256) {
    if (Number.isFinite(x) && Number.isFinite(z)) {
      if (typeof ground === 'function') {
        const h = ground(x, z);
        if (Number.isFinite(h)) return h;
      }
      if (g && typeof g.sample === 'function') {
        const h2 = g.sample(x, z);
        if (Number.isFinite(h2)) return h2;
      }
    }
    return Number.isFinite(fallbackY) ? fallbackY : 5256;
  }

  function safeNearest(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return { stationM: lastStationM, acrossM: 0 };
    if (trip?.rules?.nearest) {
      const n = trip.rules.nearest(x, z);
      if (n && Number.isFinite(n.stationM)) return n;
    }
    if (g && typeof g.nearest === 'function') {
      const n = g.nearest(x, z);
      if (n && Number.isFinite(n.stationM)) return n;
    }
    return { stationM: lastStationM, acrossM: 0 };
  }

  function resolvePointAtStation(stationM, sideM = 0) {
    const pt = safeAt(stationM);
    // Right vector matches traverse-motion.mjs: forward=[sin(yaw),cos(yaw)], right=[cos(yaw),-sin(yaw)]
    const rx = Math.cos(pt.yaw);
    const rz = -Math.sin(pt.yaw);
    const x = pt.x + rx * sideM;
    const z = pt.z + rz * sideM;
    const y = safeGround(x, z, pt.y);
    return { x, y, z, yaw: pt.yaw, stationM: pt.stationM };
  }

  function callPrepareTerrain(x, z, overrideFn) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const fn =
      typeof overrideFn === 'function'
        ? overrideFn
        : typeof prepareTerrain === 'function'
          ? prepareTerrain
          : typeof trip?.prepareTerrain === 'function'
            ? trip.prepareTerrain
            : null;
    if (fn) {
      try {
        fn(x, z);
      } catch {
        // Ignore terrain preparation errors if caller context isn't ready.
      }
    }
  }

  // --- Persistent preferences & state ---
  let mode = safeStorageGet(storage, STORAGE_MODE_KEY) === 'realistic' ? 'realistic' : 'curated';

  // Auto-equip the complete curated alpine expedition kit by default (no Base Camp 4-pick-2 gate).
  let packSelection = [...DEFAULT_PACK_SELECTION];

  const hasPack = (id) => packSelection.includes(id);

  // Track deltas applied to a given session so re-applying gear never double-stacks.
  const appliedBySession = new WeakMap();

  function applyPackToSession(session) {
    if (!session || typeof session !== 'object') return;
    const snap = session.snapshot && typeof session.snapshot === 'object' ? session.snapshot : {};
    const loadout = snap.loadout && typeof snap.loadout === 'object' ? snap.loadout : {};
    const origTotals = loadout.totals && typeof loadout.totals === 'object' ? loadout.totals : {};
    if (!session.body) session.body = { stamina: 95, cold: 0, arms: 2, oxygenL: 450, capacityL: 450, onOxygen: false };

    const prev = appliedBySession.get(session) || { iceGripBonus: 0, oxygenBonusL: 0 };
    const nextGrip = hasPack('speed-crampons') ? 20 : 0;
    const nextO2 = hasPack('extra-o2') ? 260 : 0;

    const curGrip = Number.isFinite(origTotals.iceGripBonus) ? origTotals.iceGripBonus : 0;
    const nextTotals = { ...origTotals, iceGripBonus: Math.max(0, curGrip - prev.iceGripBonus + nextGrip) };
    session.snapshot = { ...snap, loadout: { ...loadout, totals: nextTotals } };

    const o2Diff = nextO2 - prev.oxygenBonusL;
    if (o2Diff !== 0) {
      const capL = Number.isFinite(session.body.capacityL) ? session.body.capacityL : 450;
      const curL = Number.isFinite(session.body.oxygenL) ? session.body.oxygenL : capL;
      session.body.capacityL = Math.max(100, capL + o2Diff);
      session.body.oxygenL = clamp(curL + o2Diff, 0, session.body.capacityL);
    }

    appliedBySession.set(session, { iceGripBonus: nextGrip, oxygenBonusL: nextO2 });
  }

  // --- Core Act & Progress State ---
  let currentActIndex = 0;
  let stageReady = false;
  let stageGoalNotified = false;
  let autoFlyoverDelaySec = 0;
  let summitReached = false;
  let flagPlanted = false;
  let autoSummitFlagTimer = 0;
  let summitFlagMessage = '';
  let summitFlagAuthor = '';
  let lastStationM = 0;
  let lastAcrossM = 0;
  let lastAltM = ASCENT_ACTS[0].startAltM;
  let highestAltM = ASCENT_ACTS[0].startAltM;
  let lastGrade = 0;
  let cachedRouteSlope = 0;
  let cachedSlopeStationM = -9999;
  let lastSlopeDeg = 0;
  const conqueredActs = new Set();
  let _packSelectionCache = packSelection.slice();
  let _conqueredIdsCache = [];
  function markActConquered(actId) {
    if (!conqueredActs.has(actId)) {
      conqueredActs.add(actId);
      _conqueredIdsCache = Array.from(conqueredActs);
    }
  }

  // --- Supplies & Survival Controls ---
  let maxPitons = hasPack('piton-rack') ? 5 : 3;
  let pitonsLeft = maxPitons;
  let maxThermos = hasPack('ginger-thermos') ? 3 : 1;
  let thermosLeft = maxThermos;
  let warmGlowTimer = 0;
  let autoThermosCooldown = 0;
  let oxygenHighFlow = false;
  let autoO2Announced = false;
  let manualO2Cooldown = 0;
  let bracing = false;
  let lastPitonCheckpoint = null;
  const placedPitons = [];

  // --- Odradek Glacier Pulse Scan ---
  let scanActive = false;
  let scanTimer = 0;
  let scanCooldown = 0;
  let scanRadiusM = 0;
  let scanSummary = '';
  let scanSummaryTimer = 0;
  const _scanOrigin = [0, 0, 0];

  // --- Cadence Rhythm Flow ---
  let beatPhase = 0;
  let flowScore = 0;
  let flowTier = 0;
  let paceMult = mode === 'curated' ? 1.35 : 1.0;
  let staminaDrainMult = 1.0;
  let cadenceStreak = 0;
  let idleGraceTimer = 0;
  let lastPulseQuality = null;
  let pulseFeedbackTimer = 0;
  let peakFlowTier = 0;

  // --- Blizzard Gust State Machine ---
  let gustState = 'calm'; // 'calm' | 'warning' | 'active'
  let gustTimer = 14;
  let gustDuration = 14;
  let gustIntensity = 0;
  let gustSheltered = true;
  let nearestShelterDistM = Infinity;
  let nearestShelterRef = null;
  let gustSurvivedLatch = false;
  let gustPushX = 0;
  let gustPushZ = 0;
  let gustSeed = 1337;

  function nextGustRand() {
    gustSeed = (Math.imul(1664525, gustSeed) + 1013904223) >>> 0;
    return gustSeed / 4294967296;
  }

  // --- Low Roar / Death-Stranding 2.39:1 Crest Crane Moments ---
  const triggeredCrests = new Set();
  let activeCrest = null;
  let crestTimer = 0;
  let crestStartedAtMs = 0;
  let crestWeight = 0;
  let crestFovBoost = 0;

  function cancelCrestCinema() {
    if (!activeCrest && crestWeight <= 0) return false;
    activeCrest = null;
    crestTimer = 0;
    crestStartedAtMs = 0;
    crestWeight = 0;
    crestFovBoost = 0;
    return true;
  }

  // --- "Compress -> Reveal" Geological Overlook Horizon Breath (non-locking!) ---
  const triggeredOverlooks = new Set();
  let activeOverlook = null;
  let overlookTimer = 0;
  let overlookWeight = 0;
  let lastPx = 0;
  let lastPz = 0;

  // --- Opening Title Live-3D Crane State ---
  const openingTitleState = { active: false, progress: 1 };
  function setOpeningTitle(active, progress = 0) {
    openingTitleState.active = Boolean(active);
    openingTitleState.progress = clamp(Number.isFinite(progress) ? progress : (openingTitleState.active ? 0 : 1), 0, 1);
  }

  // --- Sherpa Radio Subtitles (pure flowing film subtitles, zero modal prompts) ---
  const firedRadios = new Set();
  let activeRadio = null;
  let activeRadioTimer = 0;
  let activeRadioPrompt = null;
  let pendingDelayedRadio = null;
  const radioHistory = [];
  const ethosChoices = {};

  function queueDelayedRadio(radioId, delaySec = 5.5, waitForCrestEnd = false) {
    if (!radioId || firedRadios.has(radioId)) return false;
    pendingDelayedRadio = { id: radioId, delaySec: Math.max(0, delaySec), waitForCrestEnd: Boolean(waitForCrestEnd) };
    return true;
  }

  function composeSummitRadioText() {
    return '8,848.86 米。从昆布冰瀑的第一缕晨光，到西冰斗的寂静、洛子壁的蓝冰与南坳星夜——此刻金色云海就在脚下翻涌。你的经幡已立于世界之巅，尽情俯瞰喜马拉雅，随时滑雪或御风归返大本营。';
  }

  // --- World Markers (Cairns, Wonders, Shelters, Echoes, Act Goal Anchors) ---
  const actGoalAnchors = ASCENT_ACTS.map((act) => {
    const goalS = clamp(act.goalM, 0, routeLengthM);
    const p = resolvePointAtStation(goalS, 0);
    return {
      actId: act.id,
      stationM: goalS,
      label: act.goalLabel || act.shortTitle,
      pos: [p.x, p.y, p.z],
    };
  });

  const likedCairnIds = new Set(
    (() => {
      const raw = safeStorageGet(storage, STORAGE_LIKED_KEY);
      if (!raw) return [];
      try {
        const arr = JSON.parse(raw);
        return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : [];
      } catch {
        return [];
      }
    })()
  );

  const builtInCairns = CAIRN_SPECS.map((spec) => {
    const p = resolvePointAtStation(spec.stationM, spec.sideM);
    const liked = likedCairnIds.has(spec.id);
    return {
      id: spec.id,
      kind: 'cairn',
      actId: spec.actId,
      stationM: spec.stationM,
      x: p.x,
      y: p.y,
      z: p.z,
      pos: [p.x, p.y, p.z],
      altM: Math.round(p.y),
      author: spec.author,
      dateTag: spec.dateTag,
      text: spec.text,
      likes: spec.baseLikes + (liked ? 1 : 0),
      liked,
      scanned: false,
      isUser: false,
      isSummit: false,
    };
  });

  const userCairns = (() => {
    const raw = safeStorageGet(storage, STORAGE_CAIRNS_KEY);
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr
        .filter((c) => c && Array.isArray(c.pos) && c.pos.length === 3 && c.pos.every(Number.isFinite))
        .slice(-30)
        .map((c) => ({
          ...c,
          kind: 'cairn',
          x: c.pos[0],
          y: c.pos[1],
          z: c.pos[2],
          pos: [c.pos[0], c.pos[1], c.pos[2]],
          isUser: true,
          liked: likedCairnIds.has(c.id),
        }));
    } catch {
      return [];
    }
  })();

  const wonders = WONDER_SPECS.map((spec) => {
    const p = resolvePointAtStation(spec.stationM, spec.sideM);
    return {
      id: spec.id,
      kind: spec.kind,
      actId: spec.actId,
      stationM: spec.stationM,
      x: p.x,
      y: p.y,
      z: p.z,
      pos: [p.x, p.y, p.z],
      altM: Math.round(p.y),
      radiusM: spec.radiusM,
      triggerEvent: spec.triggerEvent || null,
      title: spec.title,
      subtitle: spec.subtitle,
      clue: spec.clue || '',
      description: spec.description,
      discovered: false,
      scanned: false,
    };
  });

  const shelters = SHELTER_SPECS.map((spec) => {
    const p = resolvePointAtStation(spec.stationM, spec.sideM);
    return {
      id: spec.id,
      kind: 'shelter',
      actId: spec.actId,
      stationM: spec.stationM,
      x: p.x,
      y: p.y,
      z: p.z,
      pos: [p.x, p.y, p.z],
      altM: Math.round(p.y),
      radiusM: spec.radiusM,
      label: spec.label,
      scanned: false,
    };
  });

  const echoAnchors = DESCENT_ECHO_SPECS.map((spec) => {
    const p = resolvePointAtStation(spec.stationM, 0);
    return {
      ...spec,
      x: p.x,
      y: p.y,
      z: p.z,
      pos: [p.x, p.y, p.z],
    };
  });

  const crestAnchors = CREST_SPECS.map((spec) => {
    const p = resolvePointAtStation(spec.stationM, 0);
    return { ...spec, x: p.x, y: p.y, z: p.z, pos: [p.x, p.y, p.z] };
  });

  let nearbyCairn = null;
  let nearbyWonder = null;
  let nearbyWonderDistM = Infinity;
  let activeWonder = null;
  let activeWonderTimer = 0;
  let activeWonderStory = null;
  let act1bAvalancheFired = false;
  let wondersCatalogDirty = true;
  let _wondersCatalogCache = [];

  function getWondersCatalog() {
    if (wondersCatalogDirty) {
      _wondersCatalogCache = wonders.map((w) => ({
        id: w.id,
        actId: w.actId,
        kind: w.kind || 'wonder',
        title: w.title,
        subtitle: w.subtitle,
        clue: w.clue || '',
        description: w.description,
        altM: Math.round(w.altM || 5256),
        discovered: Boolean(w.discovered),
        tributePaid: Boolean(w.tributePaid),
      }));
      wondersCatalogDirty = false;
    }
    return _wondersCatalogCache;
  }

  function triggerAct1bAvalanche(originFallback = null) {
    act1bAvalancheFired = true;
    const w = wonders.find((item) => item.id === 'wonder-serac-collapse');
    const fbPt = !w?.pos && !originFallback ? resolvePointAtStation(2996, -10) : null;
    const posArr = w?.pos || originFallback || [fbPt.x, fbPt.y, fbPt.z];
    if (w && !w.discovered) {
      w.discovered = true;
      w.scanned = true;
      wondersCatalogDirty = true;
      stats.wondersDiscovered++;
      activeWonder = w;
      activeWonderTimer = 6.2;
      emit('wonder-discovered', { wonder: w });
    }
    emit('avalanche', {
      pos: posArr,
      stationM: w?.stationM ?? 2993,
      intensity: 1.0,
      title: w?.title || '昆布冰塔崩落奇观',
    });
  }

  function triggerCrestAnchor(cr, force = false) {
    if (!cr) return false;
    if (!force && triggeredCrests.has(cr.id)) return false;
    triggeredCrests.add(cr.id);
    activeCrest = cr;
    crestTimer = 0;
    crestStartedAtMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    crestWeight = 0;
    crestFovBoost = 0;
    emit('crest', {
      actId: cr.actId,
      id: cr.id,
      title: cr.title,
      subtitle: cr.subtitle,
      trackTitle: cr.trackTitle || cr.title,
      trackSub: cr.trackSub || cr.subtitle,
      cinemaBars: Boolean(cr.cinemaBars),
      durationSec: cr.durationSec,
      stationM: cr.stationM,
    });
    const crestRadio = RADIO_SPECS.find((r) => !firedRadios.has(r.id) && r.trigger === 'event' && r.eventKey === cr.id);
    if (crestRadio) {
      queueDelayedRadio(crestRadio.id, Math.max(3.6, cr.durationSec || 4.2), true);
    }
    return true;
  }

  // --- Descent Spatial Echoes ---
  const triggeredEchoes = new Set();
  const triggeredEchoRecords = [];
  let activeEcho = null;
  let activeEchoTimer = 0;
  let lastDescentMode = null;
  let peakDescentSpeedKmh = 0;
  let prevDescentAltM = null;

  // --- Stats for Celebration Summary ---
  const stats = {
    scansPerformed: 0,
    pitonsPlaced: 0,
    thermosUsed: 0,
    cairnsLiked: 0,
    cairnsPlaced: 0,
    wondersDiscovered: 0,
    gustsSurvived: 0,
    radioReplies: 0,
    bridgeCrossed: false,
    ropeCrossed: false,
  };

  // --- Live 3D Terrain Ridge Flyover State (pre-allocated arrays = zero GC) ---
  const _flyCamPos = [0, 0, 0];
  const _flyCamLook = [0, 0, 0];
  const _flyLandingPos = [0, 0, 0];
  const FLY_KNOTS = 17;
  const _knotCamX = new Float64Array(FLY_KNOTS);
  const _knotCamY = new Float64Array(FLY_KNOTS);
  const _knotCamZ = new Float64Array(FLY_KNOTS);
  const _knotLookX = new Float64Array(FLY_KNOTS);
  const _knotLookY = new Float64Array(FLY_KNOTS);
  const _knotLookZ = new Float64Array(FLY_KNOTS);
  const _knotMinY = new Float64Array(FLY_KNOTS);
  const _knotTmp = new Float64Array(FLY_KNOTS);

  const flyover = {
    active: false,
    justCompleted: false,
    elapsed: 0,
    durationSec: 4.5,
    fromActIndex: 0,
    toActIndex: 1,
    fromStationM: 0,
    toStationM: 2988,
    lateralM: 75,
    title: '',
    subtitle: '',
    lastPrepX: NaN,
    lastPrepZ: NaN,
    landingPrepDone: false,
    solarHour: ASCENT_ACTS[0].solarHour,
    altM: ASCENT_ACTS[0].startAltM,
    stationM: 0,
    baked: false,
    hasOriginCam: false,
    startCamPos: [0, 0, 0],
    startCamLook: [0, 0, 0],
    startFov: 56,
    endFov: 56,
    cachedLanding: null,
    gimbalInit: false,
    gimbalPos: [0, 0, 0],
    gimbalLook: [0, 0, 0],
    gimbalFov: 56,
  };

  function catmullRom1D(arr, n, uNorm) {
    const scaled = clamp(uNorm, 0, 1) * (n - 1);
    const i1 = Math.min(n - 2, Math.floor(scaled));
    const f = scaled - i1;
    const i0 = Math.max(0, i1 - 1);
    const i2 = Math.min(n - 1, i1 + 1);
    const i3 = Math.min(n - 1, i1 + 2);
    const p0 = arr[i0], p1 = arr[i1], p2 = arr[i2], p3 = arr[i3];
    const f2 = f * f;
    const f3 = f2 * f;
    return 0.5 * (
      (2 * p1) +
      (-p0 + p2) * f +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * f3
    );
  }

  function smoothInteriorKnots(arr, n, passes, minFloorArr = null) {
    for (let pass = 0; pass < passes; pass++) {
      _knotTmp[0] = arr[0];
      _knotTmp[n - 1] = arr[n - 1];
      for (let i = 1; i < n - 1; i++) {
        let v = 0.25 * arr[i - 1] + 0.5 * arr[i] + 0.25 * arr[i + 1];
        if (minFloorArr && v < minFloorArr[i]) v = minFloorArr[i];
        _knotTmp[i] = v;
      }
      for (let i = 1; i < n - 1; i++) arr[i] = _knotTmp[i];
    }
  }

  function bakeFlyoverSpline(fromAct, toAct) {
    const landing = computeLandingPose(toAct);
    flyover.cachedLanding = landing;
    const lp = landing.pos;
    const endDist = toAct.id === 'act5' ? 4.8 : 4.4;
    const endSy = Math.sin(landing.yaw), endCy = Math.cos(landing.yaw);
    const endPitch = Number.isFinite(landing.pitch) ? landing.pitch : 0.06;
    const endCamX = lp[0] - endSy * endDist;
    const endCamZ = lp[2] - endCy * endDist;
    const endGround = safeGround(endCamX, endCamZ, lp[1]);
    const endCamY = Math.max(lp[1] + 1.85 - Math.sin(endPitch) * endDist * 0.55, endGround + 1.35);
    const endLookX = lp[0] + endSy * 28;
    const endLookZ = lp[2] + endCy * 28;
    const endLookY = lp[1] + 1.45 + Math.sin(endPitch) * 24;

    for (let k = 0; k < FLY_KNOTS; k++) {
      const kt = k / (FLY_KNOTS - 1);
      const s = lerp(flyover.fromStationM, flyover.toStationM, kt);
      const spine = safeAt(s);
      // Wide ±180m tangent window eliminates jagged polyline vertex kinks!
      const aheadRef = safeAt(Math.min(routeLengthM, s + 180));
      const backRef = safeAt(Math.max(0, s - 180));
      let fx = aheadRef.x - backRef.x;
      let fz = aheadRef.z - backRef.z;
      const flen = Math.hypot(fx, fz) || 1;
      fx /= flen;
      fz /= flen;
      const rx = fz;
      const rz = -fx;

      const arcEnv = Math.sin(kt * Math.PI);
      const lateral = arcEnv * flyover.lateralM;
      const cx = spine.x + rx * lateral;
      const cz = spine.z + rz * lateral;

      const gCenter = safeGround(cx, cz, spine.y);
      const gN = safeGround(cx, cz - 28, gCenter);
      const gS = safeGround(cx, cz + 28, gCenter);
      const gE = safeGround(cx + 28, cz, gCenter);
      const gW = safeGround(cx - 28, cz, gCenter);
      const terrainFloor = Math.max(gCenter, gN, gS, gE, gW, spine.y);

      // Gentle smooth bell-curve aerial lift: starts low from player camera, crests cleanly over ridge, descends onto destination!
      const liftEnv = Math.sin(kt * Math.PI);
      const agl = 16 + 128 * Math.pow(liftEnv, 0.85);
      _knotCamX[k] = cx;
      _knotCamZ[k] = cz;
      _knotMinY[k] = terrainFloor + 18 * liftEnv + 2.0;
      _knotCamY[k] = terrainFloor + agl;

      const lookLeadM = lerp(420, 38, smoothstep(0.55, 1, kt));
      const lookS = Math.min(routeLengthM, s + lookLeadM);
      const lookPt = safeAt(lookS);
      const lookG = safeGround(lookPt.x, lookPt.z, lookPt.y);
      _knotLookX[k] = lookPt.x;
      _knotLookZ[k] = lookPt.z;
      _knotLookY[k] = lookG + lerp(84, 3.0, smoothstep(0.58, 1, kt));
    }

    // Pin start knot to exact live camera pose (zero start jump!) and end knot to exact destination camera (zero landing snap!)
    if (flyover.hasOriginCam) {
      _knotCamX[0] = flyover.startCamPos[0];
      _knotCamY[0] = flyover.startCamPos[1];
      _knotCamZ[0] = flyover.startCamPos[2];
      _knotLookX[0] = flyover.startCamLook[0];
      _knotLookY[0] = flyover.startCamLook[1];
      _knotLookZ[0] = flyover.startCamLook[2];
    }
    _knotCamX[FLY_KNOTS - 1] = endCamX;
    _knotCamY[FLY_KNOTS - 1] = endCamY;
    _knotCamZ[FLY_KNOTS - 1] = endCamZ;
    _knotLookX[FLY_KNOTS - 1] = endLookX;
    _knotLookY[FLY_KNOTS - 1] = endLookY;
    _knotLookZ[FLY_KNOTS - 1] = endLookZ;

    // Multi-pass C2-like smoothing: kills ALL vertical terrain-probe spikes & lateral route kinks!
    smoothInteriorKnots(_knotCamX, FLY_KNOTS, 4);
    smoothInteriorKnots(_knotCamZ, FLY_KNOTS, 4);
    smoothInteriorKnots(_knotCamY, FLY_KNOTS, 6, _knotMinY);
    smoothInteriorKnots(_knotCamY, FLY_KNOTS, 2);
    smoothInteriorKnots(_knotLookX, FLY_KNOTS, 6);
    smoothInteriorKnots(_knotLookY, FLY_KNOTS, 8);
    smoothInteriorKnots(_knotLookZ, FLY_KNOTS, 6);

    flyover.baked = true;
    flyover.gimbalInit = false;
  }

  function seedFlyoverOrigin(camPos, camLookAt, fov) {
    if (!flyover.active) return false;
    if (Array.isArray(camPos) && camPos.length >= 3 && camPos.every(Number.isFinite)) {
      flyover.startCamPos[0] = camPos[0];
      flyover.startCamPos[1] = camPos[1];
      flyover.startCamPos[2] = camPos[2];
      if (Array.isArray(camLookAt) && camLookAt.length >= 3 && camLookAt.every(Number.isFinite)) {
        flyover.startCamLook[0] = camLookAt[0];
        flyover.startCamLook[1] = camLookAt[1];
        flyover.startCamLook[2] = camLookAt[2];
      }
      if (Number.isFinite(fov) && fov > 20 && fov < 110) {
        flyover.startFov = fov;
        flyover.gimbalFov = fov;
      }
      flyover.hasOriginCam = true;
      bakeFlyoverSpline(ASCENT_ACTS[flyover.fromActIndex], ASCENT_ACTS[flyover.toActIndex]);
      return true;
    }
    return false;
  }

  function updateFlyoverTelemetry(fromAct, toAct, u, fallbackY) {
    const s = lerp(flyover.fromStationM, flyover.toStationM, u);
    const startAlt = fromAct?.goalAltM || fromAct?.startAltM || fallbackY;
    const endAlt = toAct?.startAltM || fallbackY;
    const interpAlt = Math.round(lerp(startAlt, endAlt, u));
    flyover.stationM = s;
    flyover.altM = Number.isFinite(interpAlt) ? interpAlt : Math.round(Number.isFinite(fallbackY) ? fallbackY : 5256);
    const h0 = Number.isFinite(fromAct?.solarHour) ? fromAct.solarHour : 6.95;
    const h1Raw = Number.isFinite(toAct?.solarHour) ? toAct.solarHour : 8.55;
    const h1 = h1Raw < h0 ? h1Raw + 24 : h1Raw;
    flyover.solarHour = ((lerp(h0, h1, u) % 24) + 24) % 24;
  }

  // --- Radio Helpers ---
  function markPriorRadiosFired(targetIdx, targetStartM) {
    for (let i = 0; i < RADIO_SPECS.length; i++) {
      const spec = RADIO_SPECS[i];
      const actOrder = ACT_INDEX_BY_ID.has(spec.actId) ? ACT_INDEX_BY_ID.get(spec.actId) : -1;
      const isEarlierAct = actOrder >= 0 && actOrder < targetIdx;
      const isEarlierStation =
        spec.trigger === 'station' && Number.isFinite(spec.stationM) && spec.stationM < targetStartM;
      const isEarlierGateEvent =
        spec.trigger === 'event' &&
        (spec.eventKey === 'bridge-crossed' || spec.eventKey === 'avalanche') &&
        targetIdx > 1;
      if (isEarlierAct || isEarlierStation || isEarlierGateEvent) {
        firedRadios.add(spec.id);
      }
    }
  }

  function triggerRadioBeat(spec, force = false) {
    if (!spec) return false;
    if (!force && firedRadios.has(spec.id)) return false;
    if (pendingDelayedRadio && pendingDelayedRadio.id !== spec.id && pendingDelayedRadio.id !== 'radio-summit') {
      pendingDelayedRadio = null;
    }
    firedRadios.add(spec.id);
    if (spec.id === 'radio-act1b-avalanche' && !act1bAvalancheFired) {
      triggerAct1bAvalanche();
    }
    const resolvedText = spec.id === 'radio-summit' ? composeSummitRadioText() : spec.text;
    activeRadio = {
      id: spec.id,
      speaker: '丹增 · 大本营无线电',
      text: resolvedText,
      actId: spec.actId || ASCENT_ACTS[currentActIndex].id,
      hasChoices: false,
    };
    activeRadioTimer = 7.5;
    activeRadioPrompt = null;
    radioHistory.push({ id: spec.id, text: resolvedText });
    emit('radio', { radio: activeRadio, prompt: null });
    return true;
  }

  function triggerRadioByFilter(predicate) {
    for (let i = 0; i < RADIO_SPECS.length; i++) {
      const spec = RADIO_SPECS[i];
      if (!firedRadios.has(spec.id) && predicate(spec)) {
        return triggerRadioBeat(spec);
      }
    }
    return false;
  }

  function computeLandingPose(act) {
    const dest = safeAt(act.startM);
    const destY = safeGround(dest.x, dest.z, dest.y);
    if (act.id === 'act4') {
      const ridgePt = safeAt(Math.min(routeLengthM, 13220));
      const yaw = Math.atan2(ridgePt.x - dest.x, ridgePt.z - dest.z);
      return {
        pos: [dest.x, destY, dest.z],
        yaw: Number.isFinite(yaw) ? yaw : 0,
        pitch: 0.14,
      };
    }
    const lookAheadM = act.id === 'act1b' ? 16 : act.id === 'act3' ? 24 : act.id === 'act5' ? 55 : 16;
    const aheadS = Math.min(routeLengthM, act.startM + lookAheadM);
    const ahead = safeAt(aheadS);
    const aheadY = safeGround(ahead.x, ahead.z, ahead.y);
    const dx = ahead.x - dest.x;
    const dz = ahead.z - dest.z;
    const horiz = Math.max(1, Math.hypot(dx, dz));
    const yaw = Math.atan2(dx, dz);
    const slopePitch = Math.atan2(aheadY - destY, horiz);
    let pitch;
    if (act.id === 'act1b') pitch = -0.14;
    else if (act.id === 'act3') pitch = 0.21;
    else if (act.id === 'act5') pitch = 0.04;
    else pitch = clamp(slopePitch * 0.32 + 0.03, -0.18, 0.24);
    return {
      pos: [dest.x, destY, dest.z],
      yaw: Number.isFinite(yaw) ? yaw : 0,
      pitch: Number.isFinite(pitch) ? pitch : 0.06,
    };
  }

  function syncSessionGatesBefore(session, stationM) {
    if (!session) return;
    const gates = trip?.rules?.gates || g?.gates || [];
    if (!session.passed || typeof session.passed !== 'object') {
      session.passed = { out: [], back: [] };
    }
    const passedOut = [];
    for (let i = 0; i < gates.length; i++) {
      const gate = gates[i];
      if (gate.endM < stationM) {
        const key = gate.key || (gate.kind === 'handline' ? gate.id : gate.kind);
        if (key && !passedOut.includes(key)) passedOut.push(key);
      }
    }
    session.passed.out = passedOut;
    session.passed.back = [];
  }

  function recomputeFlowTier(grade = 0) {
    const prevTier = flowTier;
    flowTier = flowScore >= 85 ? 3 : flowScore >= 58 ? 2 : flowScore >= 25 ? 1 : 0;
    if (flowTier > peakFlowTier) peakFlowTier = flowTier;
    if (mode === 'curated') {
      const tierPace = flowTier === 3 ? 1.75 : flowTier === 2 ? 1.62 : flowTier === 1 ? 1.48 : 1.35;
      const tierDrain = flowTier === 3 ? 0.62 : flowTier === 2 ? 0.74 : flowTier === 1 ? 0.86 : 1.0;
      paceMult = tierPace;
      staminaDrainMult = tierDrain;
    } else {
      const tierPace = flowTier === 3 ? 1.18 : flowTier === 2 ? 1.12 : flowTier === 1 ? 1.06 : 1.0;
      const tierDrain = flowTier === 3 ? 0.82 : flowTier === 2 ? 0.88 : flowTier === 1 ? 0.94 : 1.0;
      paceMult = tierPace;
      staminaDrainMult = tierDrain;
    }
    // Speed crampons bonus on blue ice (Act 1B, Act 3), Act 5 summit ridge, or steep slope (> 16%).
    const act = ASCENT_ACTS[currentActIndex];
    const onBlueIceOrSteep = act.id === 'act1b' || act.id === 'act3' || act.id === 'act5' || (Number.isFinite(grade) && grade > 0.16);
    if (hasPack('speed-crampons') && onBlueIceOrSteep) {
      paceMult *= 1.14;
    }
    // Curated Act 5 sunrise summit push: keep heroic upward cadence up Hillary Step & final cone
    if (mode === 'curated' && act.id === 'act5') {
      paceMult = Math.max(paceMult, 2.08);
    }
    // High-flow 4L oxygen surge boost in the Death Zone.
    if (oxygenHighFlow && lastAltM > 7300) {
      paceMult *= 1.12;
    }
    // Ice-axe crouch brace slows walking sharply to anchor against blizzard gusts.
    if (bracing) {
      paceMult = Math.min(paceMult, 0.38);
    }
    if (flowTier > prevTier) {
      emit('flow-tier', { flowTier, paceMult, staminaDrainMult });
    }
  }

  // Trigger opening Act 1A radio cue lazily on first tick or start.
  let initializedRadio = false;

  // --- PUBLIC API IMPLEMENTATION ---

  function getMode() {
    return mode;
  }

  function setMode(nextMode) {
    const resolved = nextMode === 'realistic' ? 'realistic' : 'curated';
    if (resolved === mode) return mode;
    mode = resolved;
    if (mode !== 'curated') autoFlyoverDelaySec = 0;
    safeStorageSet(storage, STORAGE_MODE_KEY, mode);
    recomputeFlowTier(0);
    emit('mode-changed', { mode });
    return mode;
  }

  function getPackSelection() {
    return packSelection.slice();
  }

  function setPackSelection(ids, session) {
    if (!Array.isArray(ids)) return packSelection.slice();
    const valid = [...new Set(ids.filter((id) => PACK_BY_ID.has(id)))].slice(0, PACK_ITEMS.length);
    if (valid.length === 0) return packSelection.slice();

    const prevMaxPitons = maxPitons;
    const prevMaxThermos = maxThermos;
    packSelection = valid;
    _packSelectionCache = packSelection.slice();
    safeStorageSet(storage, STORAGE_PACK_KEY, JSON.stringify(packSelection));

    maxPitons = hasPack('piton-rack') ? 5 : 3;
    maxThermos = hasPack('ginger-thermos') ? 3 : 1;

    if (currentActIndex === 0) {
      pitonsLeft = maxPitons;
      thermosLeft = maxThermos;
    } else {
      pitonsLeft = clamp(pitonsLeft + (maxPitons - prevMaxPitons), 0, maxPitons);
      thermosLeft = clamp(thermosLeft + (maxThermos - prevMaxThermos), 0, maxThermos);
    }

    if (session) applyPackToSession(session);
    recomputeFlowTier(0);
    emit('pack-changed', {
      selection: packSelection.slice(),
      items: packSelection.map((id) => PACK_BY_ID.get(id)),
    });
    return packSelection.slice();
  }

  function triggerScan(pos, yaw = 0) {
    if (scanCooldown > 0.01) {
      return { triggered: false, cooldownLeft: scanCooldown, summary: '' };
    }
    const px = Number.isFinite(pos?.[0]) ? pos[0] : safeAt(lastStationM).x;
    const pz = Number.isFinite(pos?.[2]) ? pos[2] : safeAt(lastStationM).z;
    const py = Number.isFinite(pos?.[1]) ? pos[1] : safeGround(px, pz, lastAltM);

    scanActive = true;
    scanTimer = SCAN_DURATION_SEC;
    scanCooldown = SCAN_COOLDOWN_SEC;
    scanRadiusM = 0;
    _scanOrigin[0] = px;
    _scanOrigin[1] = py;
    _scanOrigin[2] = pz;
    stats.scansPerformed++;

    const discovered = [];
    let cairnHits = 0;
    let wonderHits = 0;
    let shelterHits = 0;
    let nearestShelterM = Infinity;

    const allCairns = [...builtInCairns, ...userCairns];
    for (let i = 0; i < allCairns.length; i++) {
      const c = allCairns[i];
      const d = Math.hypot(c.x - px, c.z - pz);
      if (d <= SCAN_RADIUS_MAX_M) {
        c.scanned = true;
        cairnHits++;
        discovered.push({ id: c.id, kind: 'cairn', label: c.author, distM: Math.round(d) });
      }
    }
    for (let i = 0; i < wonders.length; i++) {
      const w = wonders[i];
      const d = Math.hypot(w.x - px, w.z - pz);
      if (d <= SCAN_RADIUS_MAX_M) {
        w.scanned = true;
        wonderHits++;
        discovered.push({ id: w.id, kind: w.kind, label: w.title, distM: Math.round(d) });
      }
    }
    for (let i = 0; i < shelters.length; i++) {
      const sh = shelters[i];
      const d = Math.hypot(sh.x - px, sh.z - pz);
      if (d <= SCAN_RADIUS_MAX_M) {
        sh.scanned = true;
        shelterHits++;
        if (d < nearestShelterM) nearestShelterM = d;
        discovered.push({ id: sh.id, kind: 'shelter', label: sh.label, distM: Math.round(d) });
      }
    }

    const act = ASCENT_ACTS[currentActIndex];
    const landmarkCount = cairnHits + wonderHits;
    if (act.id === 'act1b' && lastStationM < 3005) {
      scanSummary =
        landmarkCount > 0
          ? `扫描完成 · 标出冰隙暗裂与铝梯桥锚点 · 附近发现 ${landmarkCount} 处路标`
          : '扫描完成 · 前方检测到昆布冰隙与铝梯桥安全锚点';
    } else if (act.id === 'act4' && shelterHits > 0) {
      scanSummary = `扫描完成 · 锁定头灯路线与背风岩（距此 ${Math.round(nearestShelterM)} m）`;
    } else if (act.id === 'act3') {
      scanSummary =
        shelterHits > 0
          ? `扫描完成 · 标出蓝冰深脚窝与 ${shelterHits} 处背风岩庇护`
          : `扫描完成 · 探测到洛子壁踏实深脚窝路线${landmarkCount ? `与 ${landmarkCount} 处地标` : ''}`;
    } else if (landmarkCount > 0 && shelterHits > 0) {
      scanSummary = `扫描完成 · 前方雪道踏实 · 发现 ${landmarkCount} 处地标与 ${shelterHits} 处背风岩`;
    } else if (landmarkCount > 0) {
      scanSummary = `扫描完成 · 前方发现踏实雪道与 ${landmarkCount} 处地标`;
    } else {
      scanSummary = '扫描完成 · 前方雪面踏实，可保持步频稳步推进';
    }
    scanSummaryTimer = 4.6;

    emit('scan', {
      pos: [px, py, pz],
      yaw: Number.isFinite(yaw) ? yaw : 0,
      stationM: lastStationM,
      radiusM: SCAN_RADIUS_MAX_M,
      discovered,
      summary: scanSummary,
    });

    return {
      triggered: true,
      durationSec: SCAN_DURATION_SEC,
      cooldownSec: SCAN_COOLDOWN_SEC,
      discovered,
      summary: scanSummary,
    };
  }

  function pulseCadence(moving = true, grade = 0) {
    if (!moving) {
      lastPulseQuality = 'idle';
      pulseFeedbackTimer = 0.8;
      return { flowTier, flowScore, paceMult, staminaDrainMult, beatPhase, quality: 'idle' };
    }
    const distToBeat = Math.min(beatPhase, 1 - beatPhase);
    const isPerfect = distToBeat <= 0.22;
    const isGood = distToBeat <= 0.40;
    const gain = isPerfect ? 28 : isGood ? 15 : 8;
    flowScore = clamp(flowScore + gain, 0, 100);
    cadenceStreak++;
    idleGraceTimer = 1.6;
    lastPulseQuality = isPerfect ? 'perfect' : 'good';
    pulseFeedbackTimer = 1.1;
    recomputeFlowTier(grade);

    emit('cadence-pulse', {
      quality: lastPulseQuality,
      flowTier,
      flowScore: Math.round(flowScore),
      paceMult,
      staminaDrainMult,
      streak: cadenceStreak,
    });

    return {
      flowTier,
      flowScore: Math.round(flowScore),
      paceMult,
      staminaDrainMult,
      beatPhase,
      quality: lastPulseQuality,
    };
  }

  function placePiton(pos, session) {
    if (pitonsLeft <= 0) {
      emit('piton-empty', { left: 0, max: maxPitons });
      return { ok: false, left: 0, max: maxPitons, message: '随身安全冰锥已用完' };
    }
    pitonsLeft--;
    stats.pitonsPlaced++;

    const px = Number.isFinite(pos?.[0]) ? pos[0] : safeAt(lastStationM).x;
    const pz = Number.isFinite(pos?.[2]) ? pos[2] : safeAt(lastStationM).z;
    const py = Number.isFinite(pos?.[1]) ? pos[1] : safeGround(px, pz, lastAltM);

    if (session?.body) {
      session.body.arms = Math.max(0, (Number.isFinite(session.body.arms) ? session.body.arms : 0) - 48);
      session.body.stamina = Math.min(100, (Number.isFinite(session.body.stamina) ? session.body.stamina : 80) + 28);
      if (Number.isFinite(session.body.legs)) {
        session.body.legs = Math.max(0, session.body.legs - 20);
      }
      if (session.line && Number.isFinite(session.line.at)) {
        session.line.safe = session.line.at;
        session.line.arrest = 0;
      }
    }

    const pitonRecord = {
      id: `piton-${Date.now()}-${stats.pitonsPlaced}`,
      kind: 'piton',
      actId: ASCENT_ACTS[currentActIndex].id,
      stationM: lastStationM,
      x: px,
      y: py,
      z: pz,
      pos: [px, py, pz],
      altM: Math.round(py),
    };
    placedPitons.push(pitonRecord);
    lastPitonCheckpoint = pitonRecord;

    emit('piton', { pos: [px, py, pz], stationM: lastStationM, left: pitonsLeft, max: maxPitons, piton: pitonRecord });
    return { ok: true, left: pitonsLeft, max: maxPitons, checkpoint: pitonRecord };
  }

  function useThermos(session, opts = {}) {
    if (thermosLeft <= 0) {
      if (!opts?.auto) emit('thermos-empty', { left: 0, max: maxThermos });
      return { ok: false, left: 0, max: maxThermos, message: '热姜茶补给已用尽' };
    }
    thermosLeft--;
    stats.thermosUsed++;
    warmGlowTimer = 4.2;
    autoThermosCooldown = 12.0;

    if (session?.body) {
      session.body.stamina = Math.min(100, (Number.isFinite(session.body.stamina) ? session.body.stamina : 60) + 45);
      session.body.cold = Math.max(0, (Number.isFinite(session.body.cold) ? session.body.cold : 0) - 38);
    }

    emit('thermos', {
      left: thermosLeft,
      max: maxThermos,
      hasPackThermos: hasPack('ginger-thermos'),
      auto: Boolean(opts?.auto),
    });
    return {
      ok: true,
      left: thermosLeft,
      max: maxThermos,
      stamina: session?.body?.stamina ?? 100,
      cold: session?.body?.cold ?? 0,
      auto: Boolean(opts?.auto),
    };
  }

  function toggleOxygenFlow(session) {
    const body = session?.body;
    const alt = lastAltM;
    const onO2 = Boolean(body?.onOxygen);
    const oxygenL = Number.isFinite(body?.oxygenL) ? body.oxygenL : 0;

    if (!(alt > 7300 || onO2)) {
      return {
        ok: false,
        reason: 'low-altitude',
        highFlow: false,
        flowLpm: 0,
        message: '海拔 7,300 m 以上方可开启高流供氧阀',
      };
    }
    if (body && oxygenL <= 0.001) {
      oxygenHighFlow = false;
      body.onOxygen = false;
      emit('o2-empty', { oxygenL: 0 });
      return { ok: false, reason: 'empty', highFlow: false, flowLpm: 0, message: '氧气瓶已耗尽' };
    }

    oxygenHighFlow = !oxygenHighFlow;
    manualO2Cooldown = 14.0;
    if (body && oxygenL > 0) {
      body.onOxygen = true;
    }
    recomputeFlowTier(lastGrade);
    const flowLpm = oxygenHighFlow ? 4 : 2;
    emit('o2-valve', { highFlow: oxygenHighFlow, flowLpm, oxygenL, auto: false });
    return { ok: true, highFlow: oxygenHighFlow, flowLpm, oxygenL };
  }

  function setBrace(on) {
    const next = Boolean(on);
    if (next !== bracing) {
      bracing = next;
      recomputeFlowTier(0);
      emit('brace', { active: bracing });
    }
    return bracing;
  }

  function likeCairn(id, session) {
    const cairn = builtInCairns.find((c) => c.id === id) || userCairns.find((c) => c.id === id);
    if (!cairn) return { ok: false, reason: 'not-found' };
    if (cairn.liked) return { ok: false, alreadyLiked: true, cairn };

    cairn.liked = true;
    cairn.likes = (cairn.likes || 0) + 1;
    likedCairnIds.add(cairn.id);
    stats.cairnsLiked++;
    safeStorageSet(storage, STORAGE_LIKED_KEY, JSON.stringify(Array.from(likedCairnIds)));

    if (session?.body) {
      session.body.stamina = Math.min(100, (Number.isFinite(session.body.stamina) ? session.body.stamina : 75) + 12);
      session.body.cold = Math.max(0, (Number.isFinite(session.body.cold) ? session.body.cold : 0) - 6);
    }

    const cue = '山友的鼓励让你脚步更轻（体力 +12 · 暖意 +6）';
    emit('cairn-like', { cairn, cue });
    return { ok: true, cairn, cue };
  }

  function leaveCairn(pos, text, session, opts = {}) {
    const px = Number.isFinite(pos?.[0]) ? pos[0] : safeAt(lastStationM).x;
    const pz = Number.isFinite(pos?.[2]) ? pos[2] : safeAt(lastStationM).z;
    const py = Number.isFinite(pos?.[1]) ? pos[1] : safeGround(px, pz, lastAltM);
    const cleanText =
      typeof text === 'string' && text.trim().length > 0
        ? text.trim().slice(0, 60)
        : '我曾抵达此处，愿后来者步履稳健、平安下山。';
    const isSummit = Boolean(
      opts?.isSummit ||
      summitReached ||
      session?.leg === 'summit' ||
      session?.summit ||
      currentActIndex === ASCENT_ACTS.length - 1 ||
      (lastStationM >= routeLengthM - 9 && lastAcrossM < 12) ||
      (py >= 8845.2 && lastStationM >= routeLengthM - 24)
    );
    const rawAuthor = typeof opts?.author === 'string' ? opts.author.trim().slice(0, 24) : '';
    const author = rawAuthor || (isSummit ? '登顶者 · 我' : '攀登者 · 我');

    if (isSummit) {
      flagPlanted = true;
      autoSummitFlagTimer = 0;
      summitFlagMessage = cleanText;
      summitFlagAuthor = author;
    }

    const cairn = {
      id: `user-cairn-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      kind: 'cairn',
      actId: ASCENT_ACTS[currentActIndex].id,
      stationM: lastStationM,
      x: px,
      y: py,
      z: pz,
      pos: [px, py, pz],
      altM: Math.round(py),
      author,
      dateTag: '本次攀登',
      text: cleanText,
      likes: 1,
      liked: true,
      scanned: true,
      isUser: true,
      isSummit,
    };

    userCairns.push(cairn);
    if (userCairns.length > 30) userCairns.shift();
    stats.cairnsPlaced++;
    safeStorageSet(
      storage,
      STORAGE_CAIRNS_KEY,
      JSON.stringify(
        userCairns.map((c) => ({
          id: c.id,
          actId: c.actId,
          stationM: c.stationM,
          pos: c.pos,
          altM: c.altM,
          author: c.author,
          dateTag: c.dateTag,
          text: c.text,
          likes: c.likes,
          isSummit: c.isSummit,
        }))
      )
    );

    emit('cairn-placed', {
      pos: [px, py, pz],
      text: cleanText,
      message: cleanText,
      author,
      isSummit,
      auto: Boolean(opts?.auto),
      cairn,
    });
    return { ok: true, cairn, isSummit, auto: Boolean(opts?.auto), flagPlanted, summitFlagMessage, summitFlagAuthor };
  }

  function replyRadio() {
    activeRadioPrompt = null;
    return false;
  }

  function inspectWonder(wonderIdOrObj = null, pos = null, session = null) {
    let w = null;
    const wantedId = typeof wonderIdOrObj === 'string' ? wonderIdOrObj : wonderIdOrObj?.id || null;
    if (wantedId) {
      w = wonders.find((item) => item.id === wantedId) || null;
    }
    if (!w) w = nearbyWonder || activeWonder || null;
    if (!w && Array.isArray(pos) && Number.isFinite(pos[0]) && Number.isFinite(pos[2])) {
      let bestD = 32;
      for (let i = 0; i < wonders.length; i++) {
        const d = Math.hypot(wonders[i].x - pos[0], wonders[i].z - pos[2]);
        if (d < bestD) {
          bestD = d;
          w = wonders[i];
        }
      }
    }
    if (!w) return null;
    if (!w.discovered) {
      w.discovered = true;
      w.scanned = true;
      wondersCatalogDirty = true;
      stats.wondersDiscovered++;
      emit('wonder-discovered', { wonder: w });
    }
    activeWonder = w;
    activeWonderTimer = 5.4;
    activeWonderStory = {
      id: w.id,
      kind: w.kind || 'wonder',
      title: w.title,
      subtitle: w.subtitle,
      description: w.description,
      altM: w.altM,
      pos: w.pos,
      timer: 5.4,
      explicitInspect: true,
    };
    if (w.kind === 'memorial' && !w.tributePaid) {
      w.tributePaid = true;
      wondersCatalogDirty = true;
      if (session?.body) {
        session.body.stamina = clamp((session.body.stamina ?? 80) + 14, 0, 100);
        session.body.cold = clamp((session.body.cold ?? 0) - 8, 0, 100);
      }
      emit('tribute', { wonder: w, title: w.title, subtitle: w.subtitle });
    }
    if (w.triggerEvent === 'avalanche') {
      triggerAct1bAvalanche(w.pos);
    }
    emit('wonder-inspect', {
      wonder: w,
      explicitInspect: true,
      story: {
        id: activeWonderStory.id,
        kind: activeWonderStory.kind,
        title: activeWonderStory.title,
        subtitle: activeWonderStory.subtitle,
        description: activeWonderStory.description,
        altM: activeWonderStory.altM,
        timer: activeWonderStory.timer,
        explicitInspect: true,
      },
    });
    return {
      ok: true,
      wonder: w,
      story: { ...activeWonderStory },
    };
  }

  // --- 3D Live-Terrain Ridge Flyover ---

  function startFlyoverToAct(targetIndex, { pos = null, session = null } = {}) {
    autoFlyoverDelaySec = 0;
    scanActive = false;
    scanTimer = 0;
    scanRadiusM = 0;
    if (flyover.active) {
      return { started: false, reason: 'flyover-active' };
    }
    const nextIdx = Number.isFinite(targetIndex) ? Math.floor(targetIndex) : currentActIndex + 1;
    if (nextIdx < 0 || nextIdx >= ASCENT_ACTS.length) {
      return { started: false, reason: 'final-act' };
    }

    const fromAct = ASCENT_ACTS[currentActIndex];
    const toAct = ASCENT_ACTS[nextIdx];
    markActConquered(fromAct.id);
    activeRadioPrompt = null;

    let fromS = fromAct.goalM;
    if (Array.isArray(pos) && Number.isFinite(pos[0]) && Number.isFinite(pos[2])) {
      const n = safeNearest(pos[0], pos[2]);
      if (Number.isFinite(n.stationM)) {
        fromS = clamp(n.stationM, fromAct.startM, Math.max(fromAct.startM, toAct.startM - 10));
      }
    }

    flyover.active = true;
    flyover.justCompleted = false;
    flyover.elapsed = 0;
    flyover.durationSec = fromAct.flyoverNext?.durationSec ?? 4.5;
    flyover.fromActIndex = currentActIndex;
    flyover.toActIndex = nextIdx;
    flyover.fromStationM = fromS;
    flyover.toStationM = toAct.startM;
    flyover.lateralM = fromAct.flyoverNext?.lateralM ?? 80;
    flyover.title = fromAct.flyoverNext?.title || `飞越至${toAct.shortTitle}`;
    flyover.subtitle = fromAct.flyoverNext?.subtitle || `${toAct.elevLabel} · ${toAct.theme}`;
    flyover.lastPrepX = NaN;
    flyover.lastPrepZ = NaN;
    flyover.landingPrepDone = false;
    flyover.baked = false;
    flyover.hasOriginCam = false;
    flyover.gimbalInit = false;
    flyover.cachedLanding = null;
    flyover.solarHour = fromAct.solarHour;
    flyover.stationM = fromS;
    flyover.altM = Math.round(fromAct.goalAltM || fromAct.startAltM || safeAt(fromS).y);

    stageReady = false;
    stageGoalNotified = false;
    gustState = 'calm';
    gustIntensity = 0;
    gustPushX = 0;
    gustPushZ = 0;

    if (session) {
      applyPackToSession(session);
      session.line = null;
      session.low = false;
      session.leg = 'out';
      session.summit = false;
      session.outcome = null;
      syncSessionGatesBefore(session, toAct.startM);
      if (session.body) {
        session.body.stamina = Math.max(Number.isFinite(session.body.stamina) ? session.body.stamina : 82, 82);
        session.body.arms = Math.max(0, (Number.isFinite(session.body.arms) ? session.body.arms : 0) - 38);
        session.body.cold = Math.max(0, (Number.isFinite(session.body.cold) ? session.body.cold : 0) - 20);
        if (toAct.id === 'act4') {
          session.body.oxygenL = Math.min(session.body.capacityL, hasPack('extra-o2') ? 340 : 280);
          session.body.onOxygen = true;
        } else if (toAct.id === 'act5') {
          const summitTargetL = hasPack('extra-o2') ? 142 : 118;
          session.body.oxygenL = Math.min(session.body.capacityL, summitTargetL);
          session.body.onOxygen = true;
        }
      }
      session.highestStationM = Math.max(session.highestStationM || 0, toAct.startM);
    }

    // Bake smooth C2 trajectory and pre-warm destination local terrain ONCE BEFORE camera motion begins!
    // (Eliminates all 80+ mid-flight 16,641-vertex terrain rebuild stalls!)
    bakeFlyoverSpline(fromAct, toAct);
    emit('flyover-start', {
      fromAct,
      toAct,
      fromStationM: fromS,
      toStationM: toAct.startM,
      durationSec: flyover.durationSec,
      title: flyover.title,
      subtitle: flyover.subtitle,
    });
    if (flyover.cachedLanding?.pos) {
      callPrepareTerrain(flyover.cachedLanding.pos[0], flyover.cachedLanding.pos[2]);
      flyover.landingPrepDone = true;
    }

    return { started: true, fromAct, toAct, durationSec: flyover.durationSec };
  }

  function advanceToNextAct(session, pos) {
    return startFlyoverToAct(currentActIndex + 1, { pos, session });
  }

  function getFlyoverCamera(prepareOverride, dt = 1 / 60) {
    if (!flyover.active) {
      return { active: false, completed: false };
    }

    const fromAct = ASCENT_ACTS[flyover.fromActIndex];
    const toAct = ASCENT_ACTS[flyover.toActIndex];
    const t = clamp(flyover.elapsed / Math.max(0.1, flyover.durationSec), 0, 1);

    if (t >= 1) {
      flyover.active = false;
      flyover.justCompleted = false;
      flyover.baked = false;
      flyover.gimbalInit = false;
      autoFlyoverDelaySec = 0;
      initializedRadio = true;
      currentActIndex = flyover.toActIndex;
      stageReady = false;
      stageGoalNotified = false;
      lastGrade = 0;
      cachedRouteSlope = 0;
      cachedSlopeStationM = -9999;
      lastSlopeDeg = 0;
      if (currentActIndex > 1) stats.bridgeCrossed = true;
      if (currentActIndex > 3) stats.ropeCrossed = true;

      const landing = flyover.cachedLanding || computeLandingPose(toAct);
      flyover.cachedLanding = null;
      _flyLandingPos[0] = landing.pos[0];
      _flyLandingPos[1] = landing.pos[1];
      _flyLandingPos[2] = landing.pos[2];

      if (!flyover.landingPrepDone) {
        callPrepareTerrain(landing.pos[0], landing.pos[2], prepareOverride);
        flyover.landingPrepDone = true;
      }
      lastStationM = toAct.startM;
      lastAltM = landing.pos[1];
      highestAltM = Math.max(highestAltM, lastAltM);
      flyover.solarHour = toAct.solarHour;
      flyover.altM = Math.round(toAct.startAltM || landing.pos[1]);
      flyover.stationM = toAct.startM;

      // Reset gust timer & act-scoped cinematic triggers cleanly for the newly entered act.
      gustState = 'calm';
      gustTimer = toAct.id === 'act4' ? 10 : toAct.id === 'act3' ? 16 : 22;
      gustDuration = gustTimer;
      gustIntensity = 0;
      activeCrest = null;
      crestTimer = 0;
      crestWeight = 0;
      crestFovBoost = 0;
      activeWonderStory = null;
      if (toAct.id === 'act1b') {
        act1bAvalancheFired = false;
        firedRadios.delete('radio-act1b-avalanche');
      }

      activeRadio = null;
      activeRadioTimer = 0;
      activeRadioPrompt = null;
      pendingDelayedRadio = null;
      markPriorRadiosFired(currentActIndex, toAct.startM);
      for (let i = 0; i < RADIO_SPECS.length; i++) {
        if (RADIO_SPECS[i].trigger === 'act-enter' && RADIO_SPECS[i].actId === toAct.id) {
          firedRadios.delete(RADIO_SPECS[i].id);
        }
      }
      triggerRadioByFilter((r) => r.trigger === 'act-enter' && r.actId === toAct.id);
      emit('flyover-complete', {
        fromAct,
        toAct,
        targetAct: toAct,
        landingPos: [landing.pos[0], landing.pos[1], landing.pos[2]],
        landingYaw: landing.yaw,
        landingPitch: landing.pitch,
      });

      return {
        active: false,
        completed: true,
        t: 1,
        progress: 1,
        landingPos: [_flyLandingPos[0], _flyLandingPos[1], _flyLandingPos[2]],
        landingYaw: landing.yaw,
        landingPitch: landing.pitch,
        targetAct: toAct,
        fromAct,
        toAct,
        solarHour: toAct.solarHour,
        weather: toAct.weather,
        weatherPreset: toAct.weatherPreset,
        altM: landing.pos[1],
        stationM: toAct.startM,
        title: flyover.title,
        subtitle: flyover.subtitle,
      };
    }

    if (!flyover.baked) {
      bakeFlyoverSpline(fromAct, toAct);
    }

    // Silky C2 Catmull-Rom evaluation along pre-smoothed knots (ZERO DEM probing, ZERO terrain rebuilds!)
    const u = smootherstep(t);
    const targetX = catmullRom1D(_knotCamX, FLY_KNOTS, u);
    const targetY = catmullRom1D(_knotCamY, FLY_KNOTS, u);
    const targetZ = catmullRom1D(_knotCamZ, FLY_KNOTS, u);
    const lookX = catmullRom1D(_knotLookX, FLY_KNOTS, u);
    const lookY = catmullRom1D(_knotLookY, FLY_KNOTS, u);
    const lookZ = catmullRom1D(_knotLookZ, FLY_KNOTS, u);
    const baseFov = lerp(flyover.startFov, flyover.endFov, u);
    const targetFov = baseFov + Math.sin(u * Math.PI) * 8.5;

    // Frame-rate-independent cinema gimbal filter (locks tight onto landing on final 12% approach!)
    const safeDt = clamp(Number.isFinite(dt) && dt > 0 ? dt : 1 / 60, 0.002, 0.033);
    if (!flyover.gimbalInit) {
      flyover.gimbalPos[0] = targetX;
      flyover.gimbalPos[1] = targetY;
      flyover.gimbalPos[2] = targetZ;
      flyover.gimbalLook[0] = lookX;
      flyover.gimbalLook[1] = lookY;
      flyover.gimbalLook[2] = lookZ;
      flyover.gimbalFov = targetFov;
      flyover.gimbalInit = true;
    } else {
      const rate = lerp(22, 42, smoothstep(0.84, 1.0, t));
      const a = 1 - Math.exp(-rate * safeDt);
      flyover.gimbalPos[0] += (targetX - flyover.gimbalPos[0]) * a;
      flyover.gimbalPos[1] += (targetY - flyover.gimbalPos[1]) * a;
      flyover.gimbalPos[2] += (targetZ - flyover.gimbalPos[2]) * a;
      flyover.gimbalLook[0] += (lookX - flyover.gimbalLook[0]) * a;
      flyover.gimbalLook[1] += (lookY - flyover.gimbalLook[1]) * a;
      flyover.gimbalLook[2] += (lookZ - flyover.gimbalLook[2]) * a;
      flyover.gimbalFov += (targetFov - flyover.gimbalFov) * a;
    }

    updateFlyoverTelemetry(fromAct, toAct, u, targetY);

    _flyCamPos[0] = flyover.gimbalPos[0];
    _flyCamPos[1] = flyover.gimbalPos[1];
    _flyCamPos[2] = flyover.gimbalPos[2];
    _flyCamLook[0] = flyover.gimbalLook[0];
    _flyCamLook[1] = flyover.gimbalLook[1];
    _flyCamLook[2] = flyover.gimbalLook[2];

    return {
      active: true,
      completed: false,
      t,
      progress: t,
      camPos: _flyCamPos,
      camLookAt: _flyCamLook,
      fov: flyover.gimbalFov,
      solarHour: flyover.solarHour,
      altM: flyover.altM,
      stationM: flyover.stationM,
      fromAct,
      toAct,
      title: flyover.title,
      subtitle: flyover.subtitle,
    };
  }

  function skipFlyover() {
    if (!flyover.active) return { skipped: false };
    flyover.elapsed = flyover.durationSec;
    const toAct = ASCENT_ACTS[flyover.toActIndex];
    const destPt = safeAt(toAct.startM);
    callPrepareTerrain(destPt.x, destPt.z);
    emit('flyover-skipped', { targetAct: toAct });
    return { skipped: true, targetAct: toAct };
  }

  function jumpToAct(actIndexOrId, session) {
    let idx = typeof actIndexOrId === 'number' ? Math.floor(actIndexOrId) : ASCENT_ACTS.findIndex((a) => a.id === actIndexOrId);
    if (!Number.isFinite(idx) || idx < 0 || idx >= ASCENT_ACTS.length) idx = 0;

    initializedRadio = true;
    flyover.active = false;
    flyover.justCompleted = false;
    autoFlyoverDelaySec = 0;
    autoSummitFlagTimer = 0;
    scanActive = false;
    scanTimer = 0;
    scanRadiusM = 0;
    currentActIndex = idx;
    stageReady = false;
    stageGoalNotified = false;
    summitReached = false;
    bracing = false;
    lastGrade = 0;
    cachedRouteSlope = 0;
    cachedSlopeStationM = -9999;
    lastSlopeDeg = 0;
    manualO2Cooldown = 0;
    if (idx === 0) {
      flagPlanted = false;
      summitFlagMessage = '';
      summitFlagAuthor = '';
      pitonsLeft = maxPitons;
      thermosLeft = maxThermos;
      autoThermosCooldown = 0;
    }
    if (idx <= 4) {
      autoO2Announced = false;
    }
    activeRadioPrompt = null;
    activeCrest = null;
    crestTimer = 0;
    crestWeight = 0;
    crestFovBoost = 0;
    activeOverlook = null;
    overlookTimer = 0;
    overlookWeight = 0;
    activeWonderStory = null;
    gustState = 'calm';
    gustIntensity = 0;
    gustPushX = 0;
    gustPushZ = 0;

    // Do NOT silently backfill skipped acts into conqueredActIds when jumping via Chapter Menu.
    stats.bridgeCrossed = idx > 1;
    stats.ropeCrossed = idx > 3;

    const act = ASCENT_ACTS[idx];
    for (let i = 0; i < crestAnchors.length; i++) {
      if (crestAnchors[i].actId === act.id) triggeredCrests.delete(crestAnchors[i].id);
    }
    const mrOvs = trip?.surface?.microRelief?.overlooks;
    if (Array.isArray(mrOvs)) {
      for (let i = 0; i < mrOvs.length; i++) {
        if (mrOvs[i].actId === act.id) triggeredOverlooks.delete(mrOvs[i].id);
      }
    }
    if (act.id === 'act1b') {
      act1bAvalancheFired = false;
      firedRadios.delete('radio-act1b-avalanche');
    }
    const landing = computeLandingPose(act);
    callPrepareTerrain(landing.pos[0], landing.pos[2]);

    lastStationM = act.startM;
    lastAcrossM = 0;
    lastAltM = landing.pos[1];
    highestAltM = Math.max(highestAltM, lastAltM);
    gustTimer = act.id === 'act4' ? 11 : act.id === 'act3' ? 17 : 24;
    gustDuration = gustTimer;

    if (session) {
      applyPackToSession(session);
      session.leg = 'out';
      session.summit = false;
      session.outcome = null;
      session.line = null;
      session.low = false;
      session.highestStationM = Math.max(session.highestStationM || 0, act.startM);
      syncSessionGatesBefore(session, act.startM);
      if (session.body) {
        session.body.stamina = 92;
        session.body.arms = 4;
        session.body.cold = act.id === 'act4' ? 16 : 8;
        if (act.startM >= 12500) {
          session.body.onOxygen = true;
          const targetL = act.id === 'act5'
            ? (hasPack('extra-o2') ? 142 : 118)
            : (hasPack('extra-o2') ? 340 : 280);
          session.body.oxygenL = Math.min(session.body.capacityL, targetL);
        } else {
          session.body.onOxygen = false;
          oxygenHighFlow = false;
        }
      }
    }

    recomputeFlowTier(0);
    activeRadio = null;
    activeRadioTimer = 0;
    activeRadioPrompt = null;
    pendingDelayedRadio = null;
    markPriorRadiosFired(idx, act.startM);
    for (let i = 0; i < RADIO_SPECS.length; i++) {
      if (RADIO_SPECS[i].trigger === 'act-enter' && RADIO_SPECS[i].actId === act.id) {
        firedRadios.delete(RADIO_SPECS[i].id);
      }
    }
    triggerRadioByFilter((r) => r.trigger === 'act-enter' && r.actId === act.id);
    emit('act-jumped', {
      act,
      pos: landing.pos,
      yaw: landing.yaw,
      pitch: landing.pitch,
    });

    return {
      pos: landing.pos,
      yaw: landing.yaw,
      pitch: landing.pitch,
      solarHour: act.solarHour,
      weather: act.weather,
      weatherPreset: act.weatherPreset,
      act,
    };
  }

  function markSummitReached(session, opts = {}) {
    const finalIdx = ASCENT_ACTS.length - 1;
    const finalAct = ASCENT_ACTS[finalIdx];
    const wasSummit = summitReached;
    const teleported = Boolean(opts?.teleported);

    initializedRadio = true;
    flyover.active = false;
    flyover.justCompleted = false;
    autoFlyoverDelaySec = 0;
    currentActIndex = finalIdx;
    summitReached = true;
    stageReady = true;
    stageGoalNotified = true;
    autoO2Announced = true;
    bracing = false;
    lastGrade = 0;
    lastSlopeDeg = 0;
    gustState = 'calm';
    gustIntensity = 0;
    gustPushX = 0;
    gustPushZ = 0;

    if (!flagPlanted && !opts?.skipCrest) {
      autoSummitFlagTimer = 1.8;
    } else {
      autoSummitFlagTimer = 0;
    }

    lastStationM = routeLengthM;
    lastAcrossM = 0;
    const summitPt = safeAt(routeLengthM);
    lastAltM = Math.max(safeGround(summitPt.x, summitPt.z, 8848.86), 8848.86);
    highestAltM = Math.max(highestAltM, lastAltM, 8848.86);

    // Honest conquered-act tracking: never fabricate earlier skipped acts.
    if (teleported) {
      if ((Number.isFinite(session?.ascentM) ? session.ascentM : 0) >= 60) {
        markActConquered(finalAct.id);
      }
    } else {
      markActConquered(finalAct.id);
    }
    stats.bridgeCrossed = true;
    stats.ropeCrossed = true;

    if (session && typeof session === 'object') {
      applyPackToSession(session);
      session.leg = 'summit';
      session.summit = true;
      session.outcome = null;
      session.line = null;
      session.low = false;
      session.highestStationM = Math.max(session.highestStationM || 0, routeLengthM);
      syncSessionGatesBefore(session, routeLengthM + 1);
    }

    activeRadio = null;
    activeRadioTimer = 0;
    activeRadioPrompt = null;
    pendingDelayedRadio = null;
    for (let i = 0; i < RADIO_SPECS.length; i++) {
      const spec = RADIO_SPECS[i];
      if (spec.id === 'radio-summit') {
        firedRadios.delete(spec.id);
      } else {
        firedRadios.add(spec.id);
      }
    }

    const summitCrest = crestAnchors.find((c) => c.id === 'crest-summit');
    const startedSummitCrest = Boolean(summitCrest && !opts?.skipCrest && triggerCrestAnchor(summitCrest, !wasSummit));
    if (startedSummitCrest) {
      queueDelayedRadio('radio-summit', 5.5, false);
    } else {
      triggerRadioByFilter((r) => r.id === 'radio-summit' || (r.trigger === 'event' && r.eventKey === 'summit'));
    }

    if (!wasSummit) {
      emit('summit-conquered', { act: finalAct, altM: lastAltM });
    }
    recomputeFlowTier(0);
    return getState();
  }

  function syncToStop(stopId, session) {
    const key = String(stopId || '').toLowerCase();
    if (key === 'summit' || key === 'ski' || key === 'glide' || session?.leg === 'summit' || Boolean(session?.summit)) {
      return markSummitReached(session, { teleported: true, skipCrest: key === 'ski' || key === 'glide' });
    }
    let idx = Object.prototype.hasOwnProperty.call(STOP_TO_ACT_INDEX, key)
      ? STOP_TO_ACT_INDEX[key]
      : ASCENT_ACTS.findIndex((a) => a.id === key);
    if (!Number.isFinite(idx) || idx < 0 || idx >= ASCENT_ACTS.length) idx = 0;

    const act = ASCENT_ACTS[idx];
    initializedRadio = true;
    flyover.active = false;
    flyover.justCompleted = false;
    autoFlyoverDelaySec = 0;
    autoSummitFlagTimer = 0;
    scanActive = false;
    scanTimer = 0;
    scanRadiusM = 0;
    currentActIndex = idx;
    stageReady = false;
    stageGoalNotified = false;
    summitReached = false;
    bracing = false;
    lastGrade = 0;
    cachedRouteSlope = 0;
    cachedSlopeStationM = -9999;
    lastSlopeDeg = 0;
    manualO2Cooldown = 0;
    if (idx <= 4) {
      autoO2Announced = false;
    }
    activeCrest = null;
    crestTimer = 0;
    crestWeight = 0;
    crestFovBoost = 0;
    activeWonderStory = null;
    for (let i = 0; i < crestAnchors.length; i++) {
      if (crestAnchors[i].actId === act.id) triggeredCrests.delete(crestAnchors[i].id);
    }
    if (act.id === 'act1b') {
      act1bAvalancheFired = false;
      firedRadios.delete('radio-act1b-avalanche');
    }
    gustState = 'calm';
    gustIntensity = 0;
    gustPushX = 0;
    gustPushZ = 0;
    gustTimer = act.id === 'act4' ? 11 : act.id === 'act3' ? 17 : 24;
    gustDuration = gustTimer;

    // Do NOT silently backfill earlier skipped acts into conqueredActIds on stop teleport.
    stats.bridgeCrossed = idx > 1;
    stats.ropeCrossed = idx > 3;

    if (
      Array.isArray(session?.lastMeasured) &&
      Number.isFinite(session.lastMeasured[0]) &&
      Number.isFinite(session.lastMeasured[2])
    ) {
      const loc = safeNearest(session.lastMeasured[0], session.lastMeasured[2]);
      lastStationM = loc.stationM;
      lastAcrossM = loc.acrossM;
      lastAltM = Number.isFinite(session.lastMeasured[1])
        ? session.lastMeasured[1]
        : safeGround(session.lastMeasured[0], session.lastMeasured[2], act.startAltM);
    } else {
      lastStationM = Object.prototype.hasOwnProperty.call(STOP_DEFAULT_STATIONS, key)
        ? STOP_DEFAULT_STATIONS[key]
        : act.startM;
      lastAcrossM = 0;
      const pt = safeAt(lastStationM);
      lastAltM = safeGround(pt.x, pt.z, pt.y);
    }
    highestAltM = Math.max(highestAltM, lastAltM);

    if (act.startM < 12500 && !session?.body?.onOxygen) {
      oxygenHighFlow = false;
    }
    if (session && typeof session === 'object') {
      applyPackToSession(session);
    }

    recomputeFlowTier(0);
    activeRadio = null;
    activeRadioTimer = 0;
    activeRadioPrompt = null;
    pendingDelayedRadio = null;
    markPriorRadiosFired(idx, act.startM);
    for (let i = 0; i < RADIO_SPECS.length; i++) {
      if (RADIO_SPECS[i].trigger === 'act-enter' && RADIO_SPECS[i].actId === act.id) {
        firedRadios.delete(RADIO_SPECS[i].id);
      }
    }
    triggerRadioByFilter((r) => r.trigger === 'act-enter' && r.actId === act.id);

    return getState();
  }

  function syncToStation(stationM, session) {
    const s = clamp(Number.isFinite(stationM) ? stationM : 0, 0, routeLengthM);
    let idx = 0;
    for (let i = ASCENT_ACTS.length - 1; i >= 0; i--) {
      if (s >= ASCENT_ACTS[i].startM - 120) {
        idx = i;
        break;
      }
    }
    const act = ASCENT_ACTS[idx] || ASCENT_ACTS[0];
    currentActIndex = idx;
    flyover.active = false;
    flyover.justCompleted = false;
    cancelCrestCinema();
    activeOverlook = null;
    overlookTimer = 0;
    overlookWeight = 0;
    activeRadio = null;
    activeRadioTimer = 0;
    activeRadioPrompt = null;
    pendingDelayedRadio = null;
    activeWonderStory = null;
    bracing = false;
    lastStationM = s;
    lastAcrossM = 0;
    if (s < routeLengthM - 40) {
      summitReached = false;
      stageReady = false;
      stageGoalNotified = false;
      if (session) {
        session.summit = false;
        if (session.leg === 'summit' || session.leg === 'back') session.leg = 'out';
      }
    }
    const pt = safeAt(s);
    lastAltM = safeGround(pt.x, pt.z, pt.y);
    highestAltM = Math.max(highestAltM, lastAltM);
    stats.bridgeCrossed = idx > 1;
    stats.ropeCrossed = idx > 3;
    markPriorRadiosFired(idx, s);
    for (let i = 0; i < RADIO_SPECS.length; i++) {
      if (RADIO_SPECS[i].trigger === 'act-enter' && RADIO_SPECS[i].actId === act.id) {
        firedRadios.add(RADIO_SPECS[i].id);
      }
    }
    if (session) {
      syncSessionGatesBefore(session, s);
      if (session.body) {
        session.body.onOxygen = lastAltM >= 7300;
        if (!session.body.onOxygen) oxygenHighFlow = false;
      }
    }
    recomputeFlowTier(0);
    return getState();
  }

  // --- World Markers Accessor ---

  function getWorldMarkers() {
    return {
      cairns: [...builtInCairns, ...userCairns],
      wonders,
      shelters,
      pitons: placedPitons,
      echoes: echoAnchors,
      crests: crestAnchors,
    };
  }

  // --- Descent Spatial Echoes ---

  function resetDescentEchoes() {
    triggeredEchoes.clear();
    triggeredEchoRecords.length = 0;
    activeEcho = null;
    activeEchoTimer = 0;
    prevDescentAltM = null;
  }

  function checkDescentEcho(pos, altM, descentMode = 'ski', speedKmh = 0) {
    if (!Array.isArray(pos) || !Number.isFinite(pos[0]) || !Number.isFinite(pos[2])) return null;
    const alt = Number.isFinite(altM) ? altM : Number.isFinite(pos[1]) ? pos[1] : safeGround(pos[0], pos[2], lastAltM);
    const spd = Number.isFinite(speedKmh) ? Math.max(0, speedKmh) : 0;

    lastDescentMode = descentMode;
    if (spd > peakDescentSpeedKmh) peakDescentSpeedKmh = spd;

    // Auto-reset echoes if climber relaunches a fresh summit run from near the top.
    if (alt > 8560 && triggeredEchoes.size > 0 && prevDescentAltM !== null && prevDescentAltM < 8200) {
      resetDescentEchoes();
    }
    const prevAlt = prevDescentAltM;
    prevDescentAltM = alt;

    const px = pos[0];
    const pz = pos[2];

    for (let i = 0; i < echoAnchors.length; i++) {
      const anchor = echoAnchors[i];
      if (triggeredEchoes.has(anchor.id)) continue;

      const distHoriz = Math.hypot(px - anchor.x, pz - anchor.z);
      const inRadius = distHoriz <= anchor.radiusM;
      const inBand = alt >= anchor.altMin && alt <= anchor.altMax && distHoriz <= 2600;
      const crossedDown =
        prevAlt !== null && prevAlt > anchor.altM && alt <= anchor.altM && distHoriz <= 3000;
      const speedReady = anchor.id === 'base' || spd >= 62;

      if (speedReady && (inRadius || inBand || crossedDown)) {
        triggeredEchoes.add(anchor.id);
        const conqueredOnAscent = conqueredActs.has(anchor.actId) || summitReached;
        const roundSpd = Math.max(12, Math.round(spd));
        let subtitle = conqueredOnAscent
          ? anchor.conqueredSub(roundSpd, descentMode)
          : anchor.defaultSub(roundSpd, descentMode);
        if (roundSpd < 78) subtitle = subtitle.replace('高速飞驰', '破风掠过');
        const echoPayload = {
          id: anchor.id,
          title: anchor.title,
          subtitle,
          altM: Math.round(alt),
          stationM: anchor.stationM,
          mode: descentMode,
          speedKmh: roundSpd,
          conqueredOnAscent,
        };
        triggeredEchoRecords.push(echoPayload);
        activeEcho = echoPayload;
        activeEchoTimer = 5.6;
        emit('echo', echoPayload);
        return echoPayload;
      }
    }
    return null;
  }

  // --- Main Per-Frame Update (zero hot-loop GC) ---

  function update(dt, ctx = {}) {
    const stepDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    const {
      pos = null,
      moving = false,
      grade = 0,
      session = null,
      exposure = 1,
      descentMode = 'walk',
      speedKmh = 0,
    } = ctx;

    lastGrade = Number.isFinite(grade) ? grade : 0;

    if (session && !appliedBySession.has(session)) {
      applyPackToSession(session);
    }

    if (!initializedRadio && !flyover.active) {
      initializedRadio = true;
      triggerRadioByFilter((r) => r.trigger === 'act-enter' && r.actId === ASCENT_ACTS[currentActIndex].id);
    }

    // 1. Advance active 3D ridge flyover clock and live altitude/distance/solar interpolation.
    if (flyover.active) {
      flyover.elapsed += Math.min(stepDt, 1 / 30);
      const tFly = clamp(flyover.elapsed / Math.max(0.1, flyover.durationSec), 0, 1);
      const uFly = smootherstep(tFly);
      updateFlyoverTelemetry(ASCENT_ACTS[flyover.fromActIndex], ASCENT_ACTS[flyover.toActIndex], uFly, flyover.altM);
    }

    // 2. Timers (scan, warm glow, auto cooldowns, radio, echo, wonder, crest FOV swell).
    if (scanCooldown > 0) scanCooldown = Math.max(0, scanCooldown - stepDt);
    if (scanActive) {
      scanTimer -= stepDt;
      const p = 1 - clamp(scanTimer / SCAN_DURATION_SEC, 0, 1);
      scanRadiusM = p * SCAN_RADIUS_MAX_M;
      if (scanTimer <= 0) {
        scanActive = false;
        scanTimer = 0;
        scanRadiusM = 0;
      }
    }
    if (scanSummaryTimer > 0) {
      scanSummaryTimer = Math.max(0, scanSummaryTimer - stepDt);
      if (scanSummaryTimer === 0) scanSummary = '';
    }
    if (warmGlowTimer > 0) warmGlowTimer = Math.max(0, warmGlowTimer - stepDt);
    if (autoThermosCooldown > 0) autoThermosCooldown = Math.max(0, autoThermosCooldown - stepDt);
    if (manualO2Cooldown > 0) manualO2Cooldown = Math.max(0, manualO2Cooldown - stepDt);
    if (pulseFeedbackTimer > 0) {
      pulseFeedbackTimer = Math.max(0, pulseFeedbackTimer - stepDt);
      if (pulseFeedbackTimer === 0) lastPulseQuality = null;
    }
    if (activeEchoTimer > 0) {
      activeEchoTimer = Math.max(0, activeEchoTimer - stepDt);
      if (activeEchoTimer === 0) activeEcho = null;
    }
    if (activeWonderTimer > 0) {
      activeWonderTimer = Math.max(0, activeWonderTimer - stepDt);
      if (activeWonderTimer === 0) activeWonder = null;
    }
    if (activeWonderStory) {
      activeWonderStory.timer = Math.max(0, activeWonderStory.timer - stepDt);
      if (activeWonderStory.timer <= 0) activeWonderStory = null;
    }
    if (activeRadioTimer > 0) {
      activeRadioTimer = Math.max(0, activeRadioTimer - stepDt);
      if (activeRadioTimer === 0) {
        activeRadio = null;
        activeRadioPrompt = null;
      }
    }
    if (activeCrest) {
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const realSec = crestStartedAtMs > 0 ? Math.max(0, (nowMs - crestStartedAtMs) * 0.001) : 0;
      crestTimer = Math.max(crestTimer + stepDt, realSec);
      const u = clamp(crestTimer / Math.max(0.5, activeCrest.durationSec), 0, 1);
      // Smooth crane envelope capped cleanly in real wall-clock time
      crestWeight = smoothstep(0.0, 0.22, u) * (1 - smoothstep(0.74, 1.0, u));
      crestFovBoost = crestWeight * activeCrest.maxFovBoost;
      if (u >= 1 || realSec >= Math.max(4.6, activeCrest.durationSec + 0.4)) {
        cancelCrestCinema();
      }
    } else {
      crestWeight = 0;
      crestFovBoost = 0;
    }
    if (activeOverlook) {
      overlookTimer += stepDt;
      const uOv = clamp(overlookTimer / 6.2, 0, 1);
      overlookWeight = smoothstep(0.0, 0.22, uOv) * (1 - smoothstep(0.72, 1.0, uOv));
      if (uOv >= 1) {
        activeOverlook = null;
        overlookTimer = 0;
        overlookWeight = 0;
      }
    } else {
      overlookWeight = 0;
    }
    if (pendingDelayedRadio) {
      if (descentMode !== 'walk') {
        pendingDelayedRadio = null;
      } else if (!flyover.active) {
        pendingDelayedRadio.delaySec = Math.max(0, pendingDelayedRadio.delaySec - stepDt);
        const crestClear = !pendingDelayedRadio.waitForCrestEnd || !activeCrest;
        if (pendingDelayedRadio.delaySec <= 0 && crestClear) {
          const nextRadioId = pendingDelayedRadio.id;
          pendingDelayedRadio = null;
          triggerRadioByFilter((r) => r.id === nextRadioId);
        }
      }
    }

    // 3. Cadence heartbeat & automatic hiking flow tracking.
    const beatHz = clamp(1.18 - Math.max(0, lastGrade) * 0.42, 0.86, 1.24);
    beatPhase = (beatPhase + stepDt * beatHz) % 1;
    if (descentMode === 'walk' && !flyover.active) {
      if (moving && !bracing) {
        idleGraceTimer = 1.4;
        // Smooth organic climb up to Tier 2 (65) just by steady walking; Space pulsing boosts to Tier 3 (100).
        if (flowScore < 66) {
          flowScore = Math.min(66, flowScore + stepDt * 8.5);
        }
      } else {
        if (idleGraceTimer > 0) {
          idleGraceTimer = Math.max(0, idleGraceTimer - stepDt);
        } else {
          flowScore = Math.max(0, flowScore - stepDt * 14);
          if (flowScore < 8) cadenceStreak = 0;
        }
      }
      recomputeFlowTier(lastGrade);
    }

    // Skip world proximity checks while aerial flyover is sweeping across terrain.
    if (flyover.active || !Array.isArray(pos) || !Number.isFinite(pos[0]) || !Number.isFinite(pos[2])) {
      return getState();
    }

    const px = pos[0];
    const pz = pos[2];
    const py = Number.isFinite(pos[1]) ? pos[1] : safeGround(px, pz, lastAltM);
    lastPx = px;
    lastPz = pz;
    lastAltM = py;
    if (py > highestAltM) highestAltM = py;

    // 4. Descent mode spatial echo checks.
    if (descentMode === 'ski' || descentMode === 'glide') {
      autoFlyoverDelaySec = 0;
      autoSummitFlagTimer = 0;
      activeCrest = null;
      crestTimer = 0;
      crestWeight = 0;
      crestFovBoost = 0;
      activeOverlook = null;
      overlookTimer = 0;
      overlookWeight = 0;
      gustState = 'calm';
      gustIntensity = 0;
      gustPushX = 0;
      gustPushZ = 0;
      checkDescentEcho(pos, py, descentMode, speedKmh);
      return getState();
    }

    // 5. Walking station tracking, slope estimation & Act syncing.
    const loc = safeNearest(px, pz);
    lastStationM = loc.stationM;
    lastAcrossM = loc.acrossM;

    if (py >= 5650 && lastStationM < routeLengthM - 6) {
      if (Math.abs(lastStationM - cachedSlopeStationM) > 1.5) {
        const p0 = safeAt(lastStationM);
        const p1 = safeAt(Math.min(routeLengthM, lastStationM + 14));
        const dh = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        if (dh > 0.5) {
          const y0 = safeGround(p0.x, p0.z, p0.y);
          const y1 = safeGround(p1.x, p1.z, p1.y);
          cachedRouteSlope = Math.max(0, (y1 - y0) / dh);
        } else {
          cachedRouteSlope = 0;
        }
        cachedSlopeStationM = lastStationM;
      }
    } else {
      cachedRouteSlope = 0;
    }
    const effSlope = Math.max(Math.max(0, lastGrade), py >= 5650 ? cachedRouteSlope : 0);
    lastSlopeDeg = Math.round((Math.atan(effSlope) * 180) / Math.PI);

    if (mode === 'realistic') {
      // Keep act metadata synced to player's real 1:1 mountain band without forcing flyovers.
      let bestIdx = 0;
      for (let i = 0; i < ASCENT_ACTS.length; i++) {
        if (lastStationM >= ASCENT_ACTS[i].startM - 120) bestIdx = i;
      }
      if (bestIdx !== currentActIndex) {
        if (bestIdx === currentActIndex + 1) markActConquered(ASCENT_ACTS[currentActIndex].id);
        currentActIndex = bestIdx;
        triggerRadioByFilter((r) => r.trigger === 'act-enter' && r.actId === ASCENT_ACTS[currentActIndex].id);
      }
    }

    // Check Summit attainment (true 8,848.86m summit snow crown OR direct summit stop) before gate/stage checks.
    const nearSummitCrown =
      (lastStationM >= routeLengthM - 45 && lastAcrossM < 45) ||
      py >= 8838;
    const atSummitNow =
      (session?.leg === 'summit' && nearSummitCrown) ||
      (Boolean(session?.summit) && nearSummitCrown) ||
      (lastStationM >= routeLengthM - 9 && lastAcrossM < 12) ||
      (py >= 8845.2 && lastStationM >= routeLengthM - 24);
    if (atSummitNow) {
      if (session && session.leg === 'out') {
        session.summit = true;
        session.leg = 'summit';
      }
      const finalIdx = ASCENT_ACTS.length - 1;
      const finalAct = ASCENT_ACTS[finalIdx];
      if (currentActIndex !== finalIdx) {
        currentActIndex = finalIdx;
      }
      autoFlyoverDelaySec = 0;
      stageReady = true;
      stageGoalNotified = true;
      if (!summitReached) {
        summitReached = true;
        autoO2Announced = true;
        markActConquered(finalAct.id);
        for (let i = 0; i < RADIO_SPECS.length; i++) {
          if (RADIO_SPECS[i].id !== 'radio-summit') firedRadios.add(RADIO_SPECS[i].id);
        }
        const summitCrest = crestAnchors.find((c) => c.id === 'crest-summit');
        const startedSummitCrest = Boolean(summitCrest && triggerCrestAnchor(summitCrest, true));
        if (startedSummitCrest) {
          queueDelayedRadio('radio-summit', 5.5, false);
        } else {
          triggerRadioByFilter((r) => r.id === 'radio-summit' || (r.trigger === 'event' && r.eventKey === 'summit'));
        }
        if (!flagPlanted) {
          autoSummitFlagTimer = 1.8;
        }
        emit('summit-conquered', { act: finalAct, altM: Math.max(py, 8848.86) });
      }
    }

    // Ceremonial automatic 3D Summit Flag Planting (1.8s after summit arrival, zero modal blocking).
    if (autoSummitFlagTimer > 0) {
      if (flagPlanted || !summitReached || descentMode !== 'walk' || flyover.active) {
        autoSummitFlagTimer = 0;
      } else if (stepDt > 0) {
        autoSummitFlagTimer = Math.max(0, autoSummitFlagTimer - stepDt);
        if (autoSummitFlagTimer === 0 && !flagPlanted) {
          const msg = summitFlagMessage || '越过云海，立于世界之巅';
          const author = summitFlagAuthor || '登顶者 · 我';
          leaveCairn([px, py, pz], msg, session, { author, isSummit: true, auto: true });
        }
      }
    }

    const act = ASCENT_ACTS[currentActIndex];

    // Check gate crossing milestones for Act 1B & Act 3.
    const passedOut = session?.passed?.out;
    if (Array.isArray(passedOut)) {
      if (!stats.bridgeCrossed && passedOut.includes('bridge')) {
        stats.bridgeCrossed = true;
        if (currentActIndex === 1) {
          triggerRadioByFilter((r) => r.trigger === 'event' && r.eventKey === 'bridge-crossed');
        }
      }
      if (!stats.ropeCrossed && passedOut.includes('rope')) {
        stats.ropeCrossed = true;
      }
    }

    // 6. Act Goal Detection — Voluntary Pass Readiness (ZERO forced auto-ejection; player stays free to explore!)
    if (!atSummitNow && !act.isFinal && mode === 'curated' && !stageGoalNotified) {
      const gateOk =
        act.requiredGate === 'bridge'
          ? stats.bridgeCrossed && !session?.line
          : act.requiredGate === 'rope'
            ? stats.ropeCrossed && !session?.line
            : true;
      const passedGoal = lastStationM >= act.goalM && gateOk;

      if (passedGoal) {
        stageReady = true;
        stageGoalNotified = true;
        markActConquered(act.id);
        const nextAct = ASCENT_ACTS[currentActIndex + 1] || null;
        autoFlyoverDelaySec = 0;
        triggerRadioByFilter((r) => r.trigger === 'act-goal' && r.actId === act.id);
        emit('act-goal', {
          act,
          nextAct,
          stationM: lastStationM,
          autoFlyover: false,
          delaySec: 0,
        });
      }
    }

    // 7. Proximity to Cairns, Wonders, Crests, Overlooks, Radio Milestones.
    nearbyCairn = null;
    let bestCairnDist = 7.2;
    for (let i = 0; i < builtInCairns.length; i++) {
      const c = builtInCairns[i];
      const d = Math.hypot(c.x - px, c.z - pz);
      if (d < bestCairnDist) {
        bestCairnDist = d;
        nearbyCairn = c;
      }
    }
    for (let i = 0; i < userCairns.length; i++) {
      const c = userCairns[i];
      const d = Math.hypot(c.x - px, c.z - pz);
      if (d < bestCairnDist) {
        bestCairnDist = d;
        nearbyCairn = c;
      }
    }

    nearbyWonder = null;
    nearbyWonderDistM = Infinity;
    for (let i = 0; i < wonders.length; i++) {
      const w = wonders[i];
      const d = Math.hypot(w.x - px, w.z - pz);
      if (d <= w.radiusM) {
        if (d < nearbyWonderDistM) {
          nearbyWonderDistM = d;
          nearbyWonder = w;
        }
        if (!w.discovered) {
          w.discovered = true;
          w.scanned = true;
          wondersCatalogDirty = true;
          stats.wondersDiscovered++;
          activeWonder = w;
          activeWonderTimer = 6.2;
          emit('wonder-discovered', { wonder: w });
          if (w.triggerEvent === 'avalanche') {
            triggerAct1bAvalanche(w.pos);
            triggerRadioByFilter((r) => r.trigger === 'event' && r.eventKey === 'avalanche');
          }
        }
      }
    }

    // Guarantee Act 1B's serac-collapse avalanche plume & radio shout fire visibly on the Khumbu bridge approach!
    if (act.id === 'act1b' && !act1bAvalancheFired && lastStationM >= 2990 && lastStationM <= 3022) {
      triggerAct1bAvalanche([px, py, pz]);
      triggerRadioByFilter((r) => r.trigger === 'event' && r.eventKey === 'avalanche');
    }

    // 3 Curated Death-Stranding 2.39:1 Crest Crane Moments
    for (let i = 0; i < crestAnchors.length; i++) {
      const cr = crestAnchors[i];
      if (!triggeredCrests.has(cr.id) && Math.abs(lastStationM - cr.stationM) <= cr.windowM && lastAcrossM < 36) {
        triggerCrestAnchor(cr);
      }
    }

    // 11 Geological Micro-Relief "Compress -> Reveal" Overlook Horizon Breaths (non-locking!)
    const mrOverlooks = trip?.surface?.microRelief?.overlooks;
    if (Array.isArray(mrOverlooks) && !activeCrest) {
      for (let i = 0; i < mrOverlooks.length; i++) {
        const ov = mrOverlooks[i];
        if (triggeredOverlooks.has(ov.id)) continue;
        const dOv = Math.hypot(ov.x - px, ov.z - pz);
        if (dOv <= (ov.radiusM || 15)) {
          triggeredOverlooks.add(ov.id);
          activeOverlook = ov;
          overlookTimer = 0;
          emit('overlook-reveal', {
            overlook: ov,
            id: ov.id,
            title: ov.title,
            subtitle: ov.subtitle,
            altM: Math.round(py),
          });
          break;
        }
      }
    }

    // Station-based Sherpa Radio Subtitles (continuous flowing film dialogue)
    triggerRadioByFilter(
      (r) =>
        r.trigger === 'station' &&
        (!r.actId || r.actId === act.id) &&
        lastStationM >= r.stationM &&
        lastStationM <= r.stationM + 45
    );

    // 8. Shelter Distance & Blizzard Gust State Machine
    nearestShelterDistM = Infinity;
    nearestShelterRef = null;
    for (let i = 0; i < shelters.length; i++) {
      const sh = shelters[i];
      const d = Math.hypot(sh.x - px, sh.z - pz);
      if (d < nearestShelterDistM) {
        nearestShelterDistM = d;
        nearestShelterRef = sh;
      }
    }

    const mrShelterExp = trip?.surface?.microRelief?.shelterExposure?.(px, pz) ?? 1.0;
    const gustZone = act.id !== 'act5' && (act.weather === 'blizzard' || act.weather === 'windy' || py >= 6720);
    gustSheltered =
      nearestShelterDistM <= SHELTER_RADIUS_M ||
      mrShelterExp < 0.72 ||
      (Number.isFinite(exposure) && exposure < 0.72) ||
      bracing;

    if (!gustZone) {
      gustState = 'calm';
      gustIntensity = 0;
      gustPushX = 0;
      gustPushZ = 0;
    } else {
      gustTimer -= stepDt;
      if (gustTimer <= 0) {
        if (gustState === 'calm') {
          gustState = 'warning';
          gustDuration = 3.5;
          gustTimer = gustDuration;
          gustSurvivedLatch = false;
          emit('gust-warning', {
            seconds: gustDuration,
            nearestShelterDistM: Number.isFinite(nearestShelterDistM) ? Math.round(nearestShelterDistM) : null,
            nearestShelter: nearestShelterRef,
          });
          if (act.id === 'act4') {
            triggerRadioByFilter((r) => r.trigger === 'event' && r.eventKey === 'gust-warning-act4');
          }
        } else if (gustState === 'warning') {
          gustState = 'active';
          gustDuration = act.weather === 'blizzard' ? 5.2 : 4.0;
          gustTimer = gustDuration;
          emit('gust-active', { durationSec: gustDuration, sheltered: gustSheltered });
        } else {
          if (gustSurvivedLatch) stats.gustsSurvived++;
          gustState = 'calm';
          const baseWait = act.weather === 'blizzard' ? 13 : 24;
          const spanWait = act.weather === 'blizzard' ? 6 : 9;
          gustDuration = baseWait + nextGustRand() * spanWait;
          gustTimer = gustDuration;
          emit('gust-calm', {});
        }
      }

      if (gustState === 'warning') {
        gustIntensity = 0.25 + 0.35 * (1 - clamp(gustTimer / gustDuration, 0, 1));
        gustPushX = 0;
        gustPushZ = 0;
      } else if (gustState === 'active') {
        const env = Math.sin(clamp(1 - gustTimer / gustDuration, 0, 1) * Math.PI);
        gustIntensity = 0.65 + 0.35 * env;
        if (gustSheltered) {
          gustSurvivedLatch = true;
          gustPushX = 0;
          gustPushZ = 0;
        } else {
          const spineNow = safeAt(lastStationM);
          const pushMag = (act.weather === 'blizzard' ? 0.78 : 0.44) * gustIntensity;
          gustPushX = Math.cos(spineNow.yaw) * pushMag;
          gustPushZ = -Math.sin(spineNow.yaw) * pushMag;
          if (session?.body) {
            const coldRate = act.weather === 'blizzard' ? 3.5 : 1.9;
            const stamRate = act.weather === 'blizzard' ? 2.2 : 1.2;
            session.body.cold = clamp((session.body.cold || 0) + coldRate * stepDt, 0, 100);
            session.body.stamina = clamp((session.body.stamina || 0) - stamRate * stepDt, 0, 100);
          }
        }
      } else {
        gustIntensity = 0;
        gustPushX = 0;
        gustPushZ = 0;
      }
    }

    // 9. Automatic Death-Zone O2 Regulator, Steep-Grade 4L Surge, Auto-Thermos & Passive Modifiers
    if (session?.body) {
      const b = session.body;
      const hasExtraO2 = hasPack('extra-o2');
      const inHighO2Zone = py >= 7800 || act.id === 'act4' || act.id === 'act5';

      if (inHighO2Zone && Number.isFinite(b.oxygenL) && b.oxygenL > 0.001) {
        if (!b.onOxygen) {
          b.onOxygen = true;
          oxygenHighFlow = false;
        }
        if (!autoO2Announced) {
          autoO2Announced = true;
          emit('o2-valve', {
            highFlow: oxygenHighFlow,
            flowLpm: oxygenHighFlow ? 4 : 2,
            oxygenL: b.oxygenL,
            auto: true,
            altM: Math.round(py),
          });
        }
        if (manualO2Cooldown <= 0) {
          const climbGrade = Math.max(lastGrade, moving ? cachedRouteSlope : 0);
          if (py > 8200 && b.oxygenL > 180 && moving && climbGrade >= 0.24) {
            if (!oxygenHighFlow) {
              oxygenHighFlow = true;
              recomputeFlowTier(lastGrade);
            }
          } else if (oxygenHighFlow && (py <= 8150 || b.oxygenL <= 165 || !moving || climbGrade < 0.14)) {
            oxygenHighFlow = false;
            recomputeFlowTier(lastGrade);
          }
        }
      }

      if ((b.cold || 0) >= 72 && thermosLeft > 0 && autoThermosCooldown <= 0) {
        useThermos(session, { auto: true });
      }

      if (oxygenHighFlow) {
        if (!b.onOxygen || !Number.isFinite(b.oxygenL) || b.oxygenL <= 0.001) {
          oxygenHighFlow = false;
        } else {
          const extraBurnLpm = hasExtraO2 ? 1.64 : 2.0;
          const used = (extraBurnLpm / 60) * stepDt;
          const before = b.oxygenL;
          b.oxygenL = Math.max(0, before - used);
          if (Number.isFinite(session.oxygenUsedL)) session.oxygenUsedL += before - b.oxygenL;
          b.stamina = clamp((b.stamina || 0) + (hasExtraO2 ? 7.8 : 6.2) * stepDt, 0, 100);
          b.cold = clamp((b.cold || 0) - 2.2 * stepDt, 0, 100);
          if (b.oxygenL <= 0.001) {
            b.oxygenL = 0;
            b.onOxygen = false;
            oxygenHighFlow = false;
            emit('o2-empty', { oxygenL: 0 });
          }
        }
      } else if (hasExtraO2 && b.onOxygen && !moving) {
        // Faster passive recovery when resting on oxygen with Extra O2 Dual Cylinders.
        b.stamina = clamp((b.stamina || 0) + 2.4 * stepDt, 0, 100);
      }

      // Rhythm flow stamina saving refund when walking in flowTier >= 1
      if (moving && staminaDrainMult < 0.99 && !bracing) {
        const flowRefund = (1 - staminaDrainMult) * 1.15 * stepDt;
        b.stamina = clamp((b.stamina || 0) + flowRefund, 0, 100);
      }
    }

    return getState();
  }

  // --- Expedition Summary (Ascent + Summit + Descent Celebration Card) ---

  function getExpeditionSummary(session, descentStats = null) {
    const reachedSummit = summitReached || Boolean(session?.summit) || session?.leg === 'summit';
    const completedLoop = reachedSummit && triggeredEchoes.has('base');
    const conqueredByActNum = new Map();
    for (let i = 0; i < ASCENT_ACTS.length; i++) {
      const a = ASCENT_ACTS[i];
      if (conqueredActs.has(a.id) || (reachedSummit && a.isFinal)) {
        conqueredByActNum.set(a.actNum, {
          id: a.id,
          actNum: a.actNum,
          title: a.actNum === 1 ? '第1幕·大本营与昆布冰瀑' : a.title,
          shortTitle: a.actNum === 1 ? '大本营与冰瀑' : a.shortTitle,
          elevLabel: a.actNum === 1 ? '5,256 → 5,716 m' : a.elevLabel,
        });
      }
    }
    const conqueredList = Array.from(conqueredByActNum.values()).sort((a, b) => a.actNum - b.actNum);
    const uniqueActs = conqueredList.length;
    const totalActs = 5;

    const maxSpeedKmh = Math.round(
      Math.max(
        peakDescentSpeedKmh,
        Number.isFinite(descentStats?.maxSpeedKmh) ? descentStats.maxSpeedKmh : 0,
        Number.isFinite(descentStats?.speedKmh) ? descentStats.speedKmh : 0
      )
    );
    const ascentM = Math.round(Number.isFinite(session?.ascentM) ? session.ascentM : 0);
    const descentDropM = Math.round(
      Number.isFinite(descentStats?.verticalDropM)
        ? descentStats.verticalDropM
        : Number.isFinite(session?.descentM)
          ? session.descentM
          : 0
    );
    const effectiveHighestAltM = Math.round(reachedSummit ? Math.max(highestAltM, 8848.86) : highestAltM);
    const didDescend = Boolean(
      (descentStats?.mode && descentStats.mode !== 'none') ||
      (lastDescentMode && lastDescentMode !== 'none' && (descentDropM >= 15 || maxSpeedKmh >= 12 || triggeredEchoes.size > 0))
    );

    let grade = '';
    let badge = '珠峰行者';
    if (
      reachedSummit &&
      (completedLoop ||
        (uniqueActs >= 4 && ascentM >= 120) ||
        (ascentM >= 220 && descentDropM >= 400))
    ) {
      grade = 'S';
      badge = '珠峰全程归来';
    } else if (
      reachedSummit &&
      (uniqueActs >= 2 || descentDropM >= 350 || (ascentM >= 60 && flagPlanted))
    ) {
      grade = 'A';
      badge = '8848 登顶者';
    } else if (reachedSummit || uniqueActs >= 2 || effectiveHighestAltM >= 6400) {
      grade = 'B';
      badge = reachedSummit ? '8848 登顶者' : '高海拔远征者';
    }

    const headline = completedLoop
      ? '从 5,256m 攀登至 8,848.86m 再极速归返大本营！'
      : reachedSummit
        ? '你已站上世界之巅 8,848.86m！'
        : `南坡实地探索 · 最高抵达 ${effectiveHighestAltM.toLocaleString('en-US')} m`;

    const resolvedFlagMessage = summitFlagMessage || '';
    const resolvedFlagAuthor = summitFlagAuthor || '';

    return {
      mode,
      grade,
      badge,
      headline,
      summitReached: reachedSummit,
      completedFullLoop: completedLoop,
      flagPlanted,
      summitFlagMessage: resolvedFlagMessage,
      summitFlagAuthor: resolvedFlagAuthor,
      flagMessage: resolvedFlagMessage,
      flagAuthor: resolvedFlagAuthor,
      summitFlag: {
        planted: flagPlanted,
        message: resolvedFlagMessage || (reachedSummit ? '你已站上世界之巅 8,848.86m！' : '向着雪线与风口继续攀登。'),
        author: resolvedFlagAuthor || '攀登者',
      },
      actsConquered: conqueredList,
      actsConqueredCount: uniqueActs,
      totalActs,
      packEquipped: packSelection.map((id) => PACK_BY_ID.get(id)).filter(Boolean),
      ethosChoices: { ...ethosChoices },
      ascent: {
        walkedM: Math.round(Number.isFinite(session?.distanceM) ? session.distanceM : 0),
        ascentGainM: ascentM,
        highestAltM: effectiveHighestAltM,
        elapsedSec: Math.round(Number.isFinite(session?.seconds) ? session.seconds : 0),
        oxygenUsedL: Math.round(Number.isFinite(session?.oxygenUsedL) ? session.oxygenUsedL : 0),
        pitonsPlaced: stats.pitonsPlaced,
        thermosUsed: stats.thermosUsed,
        scansPerformed: stats.scansPerformed,
        cairnsLiked: stats.cairnsLiked,
        cairnsPlaced: stats.cairnsPlaced,
        wondersDiscovered: stats.wondersDiscovered,
        totalWonders: wonders.length,
        gustsSurvived: stats.gustsSurvived,
        peakFlowTier,
      },
      descent: {
        mode: didDescend ? (descentStats?.mode && descentStats.mode !== 'none' ? descentStats.mode : (lastDescentMode || 'none')) : 'none',
        maxSpeedKmh,
        verticalDropM: descentDropM,
        score: Math.round(Number.isFinite(descentStats?.score) ? descentStats.score : 0),
        echoesTriggered: triggeredEchoRecords.map((e) => e.title),
        echoCount: triggeredEchoes.size,
      },
    };
  }

  // --- Clean JSON-Friendly State Snapshot for HUD, World FX, and Audio ---

  function getState() {
    const act = ASCENT_ACTS[currentActIndex];
    const nextAct = ASCENT_ACTS[currentActIndex + 1] || null;
    const span = Math.max(1, act.goalM - act.startM);
    const isAtSummit =
      summitReached ||
      (act.isFinal &&
        ((lastStationM >= routeLengthM - 9 && lastAcrossM < 12) ||
          (lastAltM >= 8845.2 && lastStationM >= routeLengthM - 24)));
    const distToGoalM = isAtSummit || stageReady ? 0 : Math.max(0, Math.round(act.goalM - lastStationM));
    const actProgress = isAtSummit || stageReady ? 1 : clamp((lastStationM - act.startM) / span, 0, 1);
    const goalAnchor = actGoalAnchors[currentActIndex] || actGoalAnchors[0];
    const distToPassM = Math.hypot(goalAnchor.x - lastPx, goalAnchor.z - lastPz);
    const readyForFlyover = Boolean(mode === 'curated' && stageReady && nextAct && !flyover.active);
    const nearPassForFlyover = Boolean(
      readyForFlyover && (distToPassM <= 44 || lastStationM >= act.goalM - 10)
    );
    const wayfindingLabel = isAtSummit
      ? '珠峰顶峰'
      : stageReady && nextAct
        ? `掠山 → ${nextAct.shortTitle}`
        : goalAnchor.label;
    const useOverlookBreath = !activeCrest && Boolean(activeOverlook) && overlookWeight > 0.004;
    const catalog = getWondersCatalog();
    let actWondersDiscovered = 0;
    let actWondersTotal = 0;
    for (let i = 0; i < catalog.length; i++) {
      if (catalog[i].actId === act.id) {
        actWondersTotal++;
        if (catalog[i].discovered) actWondersDiscovered++;
      }
    }

    return {
      mode,
      packSelection: _packSelectionCache,
      canEditPack: false,
      slipRiskMult: hasPack('speed-crampons') ? 0.5 : 1.0,
      actIndex: currentActIndex,
      act,
      nextAct,
      actProgress,
      distToGoalM,
      wondersDiscovered: stats.wondersDiscovered,
      wondersTotal: wonders.length,
      actWondersDiscovered,
      actWondersTotal,
      wondersCatalog: catalog,
      wayfinding: {
        goalDistM: distToGoalM,
        goalLabel: wayfindingLabel,
        goalPos: goalAnchor.pos,
        stationM: goalAnchor.stationM,
      },
      openingTitle: {
        active: openingTitleState.active,
        progress: openingTitleState.progress,
      },
      stageReady: stageReady || isAtSummit,
      readyForFlyover,
      nearPassForFlyover,
      autoFlyoverPending: false,
      autoFlyoverDelaySec: 0,
      slopeDeg: lastSlopeDeg,
      summitReached: isAtSummit,
      flagPlanted,
      summitFlagMessage,
      summitFlagAuthor,
      objectiveText: isAtSummit ? '✦ 已登顶 8,848.86 m' : '',
      readyLabel: isAtSummit ? '✦ 已登顶 8,848.86 m' : '',
      conqueredActIds: _conqueredIdsCache,
      stationM: lastStationM,
      acrossM: lastAcrossM,
      altM: lastAltM,
      highestAltM,
      recommendedSolarHour: flyover.active ? flyover.solarHour : act.solarHour,
      recommendedWeather: act.weather,
      recommendedWeatherPreset: act.weatherPreset || WEATHER_TO_PRESET[act.weather] || 'clear',
      flyover: {
        active: flyover.active,
        t: flyover.active ? clamp(flyover.elapsed / Math.max(0.1, flyover.durationSec), 0, 1) : 0,
        progress: flyover.active ? clamp(flyover.elapsed / Math.max(0.1, flyover.durationSec), 0, 1) : 0,
        title: flyover.title,
        subtitle: flyover.subtitle,
        fromActId: ASCENT_ACTS[flyover.fromActIndex]?.id || null,
        toActId: ASCENT_ACTS[flyover.toActIndex]?.id || null,
        solarHour: flyover.solarHour,
        altM: Math.round(flyover.altM),
        stationM: flyover.stationM,
      },
      scan: {
        active: scanActive,
        progress: scanActive ? 1 - clamp(scanTimer / SCAN_DURATION_SEC, 0, 1) : 0,
        radiusM: scanRadiusM,
        cooldown: scanCooldown,
        cooldownFrac: clamp(scanCooldown / SCAN_COOLDOWN_SEC, 0, 1),
        origin: [_scanOrigin[0], _scanOrigin[1], _scanOrigin[2]],
        summary: scanSummary,
      },
      cadence: {
        beatPhase,
        flowScore: Math.round(flowScore),
        flowTier,
        paceMult,
        staminaDrainMult,
        streak: cadenceStreak,
        quality: lastPulseQuality,
      },
      piton: {
        left: pitonsLeft,
        max: maxPitons,
        placed: stats.pitonsPlaced,
        lastCheckpoint: lastPitonCheckpoint,
      },
      supplies: {
        pitonsLeft,
        maxPitons,
        thermosLeft,
        maxThermos,
        warmGlow: warmGlowTimer > 0,
        oxygenHighFlow,
        oxygenFlowLpm: oxygenHighFlow ? 4 : 2,
        canToggleOxygen: lastAltM > 7300,
        bracing,
      },
      gust: {
        state: gustState,
        timer: gustTimer,
        duration: gustDuration,
        intensity: gustIntensity,
        sheltered: gustSheltered,
        shelterDistM: Number.isFinite(nearestShelterDistM) ? Math.round(nearestShelterDistM) : null,
        nearestShelter: nearestShelterRef ? { id: nearestShelterRef.id, label: nearestShelterRef.label, pos: nearestShelterRef.pos } : null,
        pushX: gustPushX,
        pushZ: gustPushZ,
      },
      overlook: {
        active: Boolean(activeOverlook),
        id: activeOverlook?.id || null,
        title: activeOverlook?.title || '',
        subtitle: activeOverlook?.subtitle || '',
        weight: overlookWeight,
      },
      crest: {
        active: Boolean(activeCrest),
        id: activeCrest?.id || null,
        title: activeCrest?.title || '',
        subtitle: activeCrest?.subtitle || '',
        trackTitle: activeCrest?.trackTitle || activeCrest?.title || '',
        trackSub: activeCrest?.trackSub || activeCrest?.subtitle || '',
        cinemaBars: Boolean(activeCrest?.cinemaBars),
        weight: activeCrest ? crestWeight : (useOverlookBreath ? overlookWeight * 0.45 : 0),
        progress: activeCrest ? clamp(crestTimer / Math.max(0.1, activeCrest.durationSec), 0, 1) : 0,
        fovBoost: activeCrest ? crestFovBoost : (useOverlookBreath ? 3.8 * overlookWeight : 0),
        zoomBoost: activeCrest ? (activeCrest.zoomBoost || 6.0) * crestWeight : (useOverlookBreath ? 2.6 * overlookWeight : 0),
        shoulderBoost: activeCrest ? (activeCrest.shoulderBoost || -2.8) * crestWeight : (useOverlookBreath ? -0.95 * overlookWeight : 0),
        pitchBoost: activeCrest ? (activeCrest.pitchBoost || 0.055) * crestWeight : (useOverlookBreath ? 0.032 * overlookWeight : 0),
      },
      radio: {
        active: Boolean(activeRadio),
        speaker: activeRadio?.speaker || '',
        text: activeRadio?.text || '',
        id: activeRadio?.id || null,
        timer: activeRadioTimer,
        prompt: null,
      },
      ethosChoices: { ...ethosChoices },
      nearbyCairn,
      nearbyWonder,
      nearbyWonderDistM: Number.isFinite(nearbyWonderDistM) ? Math.round(nearbyWonderDistM * 10) / 10 : null,
      activeWonder,
      activeWonderStory: activeWonderStory
        ? {
            id: activeWonderStory.id,
            kind: activeWonderStory.kind || 'wonder',
            title: activeWonderStory.title,
            subtitle: activeWonderStory.subtitle,
            description: activeWonderStory.description,
            altM: activeWonderStory.altM,
            timer: activeWonderStory.timer,
            explicitInspect: Boolean(activeWonderStory.explicitInspect),
          }
        : null,
      activeEcho,
      counts: {
        wondersDiscovered: stats.wondersDiscovered,
        totalWonders: wonders.length,
        actWondersDiscovered,
        actWondersTotal,
        cairnsLiked: stats.cairnsLiked,
        totalCairns: builtInCairns.length + userCairns.length,
        cairnsPlaced: stats.cairnsPlaced,
        echoesTriggered: triggeredEchoes.size,
        pitonsPlaced: stats.pitonsPlaced,
      },
    };
  }

  return {
    update,
    getMode,
    setMode,
    getPackSelection,
    setPackSelection,
    applyPackToSession,
    setOpeningTitle,
    cancelCrestCinema,
    triggerScan,
    pulseCadence,
    placePiton,
    useThermos,
    toggleOxygenFlow,
    setBrace,
    likeCairn,
    leaveCairn,
    replyRadio,
    inspectWonder,
    startFlyoverToAct,
    startNextActFlyover: advanceToNextAct,
    advanceToNextAct,
    seedFlyoverOrigin,
    getFlyoverCamera,
    skipFlyover,
    jumpToAct,
    syncToStop,
    syncToStation,
    markSummitReached,
    getWorldMarkers,
    checkDescentEcho,
    resetDescentEchoes,
    getExpeditionSummary,
    getState,
  };
}
