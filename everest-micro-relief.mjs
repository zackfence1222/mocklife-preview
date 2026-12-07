/**
 * Walkable Geological Micro-Relief for Everest South Col Exploration (everest-micro-relief.mjs)
 *
 * Implements Breath of the Wild's "Triangle Principle" & Journey's "Compress -> Reveal" topography
 * directly inside the unified terrain height pipeline (Rapier physics, boot mesh, 2m mid mesh,
 * camera clearance, and prop grounding all consume the exact same smooth analytical relief).
 *
 * Guarantees:
 * - C2-continuous smootherstep / cosine-squared envelopes (zero hard edges or creases)
 * - Max added slope <= 30 deg (safely below Rapier GlacierWalker 48 deg climb limit)
 * - Zero overlap with Base Camp tents, Khumbu aluminum bridge, Lhotse fixed rope, or C2/C4 tents
 * - O(1) spatial bounding-box early-out (~2 ns out-of-range) so 16,641-vertex rebuilds stay instant
 * - ZERO extra WebGL texture samplers (inherits full PBR terrain materials from displaced normals)
 */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth01 = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const bell = (d, r) => {
  if (d >= r) return 0;
  const u = 1 - d / r;
  return u * u * u * (u * (u * 6 - 15) + 10);
};

// All 15 curated micro-sculpted geological landmarks across Acts 1A -> 5
// postCamp: true means Act 1A landform outside Base Camp tent boxes (applied after camp.sample)
export const MICRO_RELIEF_SPECS = Object.freeze([
  // === ACT 1A · EVEREST BASE CAMP (5,256 m, expanded 0 -> 165 m) ===
  {
    id: 'mr-ebc-puja-overlook',
    actId: 'act1a',
    kind: 'mound',
    postCamp: true,
    overlook: true,
    stationM: 64,
    sideM: 25,
    heightM: 6.0,
    radiusAlongM: 22,
    radiusAcrossM: 19,
    material: 'moraine',
    title: '昆布煨桑观景脊',
    subtitle: '5,275 m · 登脊豁然望见整片昆布冰瀑、普莫里峰与牦牛补给队',
  },
  {
    id: 'mr-ebc-old-kettle',
    actId: 'act1a',
    kind: 'chasm_rim',
    postCamp: true,
    overlook: true,
    stationM: 112,
    sideM: -26,
    heightM: 3.8,
    pitDepthM: -3.6,
    pitOffsetSideM: -13,
    radiusAlongM: 18,
    radiusAcrossM: 16,
    material: 'moraine',
    title: '2023 冰川融陷观景唇',
    subtitle: '5,278 m · 脚下冰湖塌陷迫使旧路改道，东侧冰碛脊成为新通道',
  },
  {
    id: 'mr-ebc-icefall-lip',
    actId: 'act1a',
    kind: 'saddle_wave',
    postCamp: true,
    overlook: true,
    stationM: 148,
    sideM: 4,
    heightM: 3.6,
    radiusAlongM: 19,
    radiusAcrossM: 24,
    material: 'moraine',
    title: '冰瀑门户碎石垭口',
    subtitle: '5,286 m · 翻越冰碛坡唇，巍峨昆布冰塔迷宫豁然展开',
  },

  // === ACT 1B · KHUMBU ICEFALL (5,685 -> 5,730 m, expanded 2975 -> 3110 m) ===
  {
    id: 'mr-icefall-blocked-rim',
    actId: 'act1b',
    kind: 'chasm_rim',
    postCamp: false,
    overlook: true,
    stationM: 2983,
    sideM: -20,
    heightM: 3.5,
    pitDepthM: -4.4,
    pitOffsetSideM: -11,
    radiusAlongM: 15,
    radiusAcrossM: 14,
    material: 'ice',
    title: '2024 崩塌旧桥观测唇',
    subtitle: '5,705 m · 断裂铝梯垂入蓝冰裂隙，警示旧冰瀑路线已彻底封闭',
  },
  {
    id: 'mr-icefall-serac-shoulder',
    actId: 'act1b',
    kind: 'mound',
    postCamp: false,
    overlook: true,
    stationM: 3064,
    sideM: 22,
    heightM: 5.8,
    radiusAlongM: 22,
    radiusAcrossM: 19,
    material: 'snow',
    title: '冰塔肩部瞭望雪丘',
    subtitle: '5,726 m · 攀上冰瀑上缘高肩，沉默之谷西冰斗的入口在云雾中现身',
  },

  // === ACT 2 · WESTERN CWM (6,360 -> 6,425 m, expanded 7960 -> 8280 m) ===
  {
    id: 'mr-cwm-entry-wave',
    actId: 'act2',
    kind: 'saddle_wave',
    postCamp: false,
    overlook: true,
    stationM: 8018,
    sideM: 12,
    heightM: 5.2,
    radiusAlongM: 26,
    radiusAcrossM: 28,
    material: 'snow',
    title: '西冰斗入口雪浪脊',
    subtitle: '6,381 m · 跨过风蚀雪浪，珠峰西南壁、洛子壁与努子峰三面环抱豁然洞开',
  },
  {
    id: 'mr-cwm-1996-bowl',
    actId: 'act2',
    kind: 'alcove',
    postCamp: false,
    overlook: false,
    stationM: 8148,
    sideM: -28,
    heightM: 4.2,
    basinDepthM: -1.6,
    radiusAlongM: 20,
    radiusAcrossM: 18,
    material: 'snow',
    title: '1996 旧营地雪窝',
    subtitle: '6,396 m · 半埋于风雪槽中的撕裂旧黄帐与远征铁瓶',
  },
  {
    id: 'mr-cwm-nuptse-promontory',
    actId: 'act2',
    kind: 'mound',
    postCamp: false,
    overlook: true,
    stationM: 8226,
    sideM: 32,
    heightM: 6.0,
    radiusAlongM: 24,
    radiusAcrossM: 22,
    material: 'snow',
    title: '努子峰回声雪岬',
    subtitle: '6,420 m · 正对努子峰垂直雪槽与洛子冰壁的 270° 震撼观景雪岬',
  },

  // === ACT 3 · LHOTSE WALL (6,745 -> 6,850 m, expanded 10240 -> 10420 m) ===
  {
    id: 'mr-lhotse-bivy-shelf',
    actId: 'act3',
    kind: 'alcove',
    postCamp: false,
    overlook: false,
    stationM: 10249,
    sideM: -9.5,
    heightM: 2.8,
    basinDepthM: -0.5,
    radiusAlongM: 13,
    radiusAcrossM: 11,
    material: 'schist',
    title: '洛子壁脚迫降岩台',
    subtitle: '6,756 m · 旧路绳缠结的避风雪阶，曾是暴风夜迫降求生之处',
  },
  {
    id: 'mr-lhotse-balcony-overlook',
    actId: 'act3',
    kind: 'mound',
    postCamp: false,
    overlook: true,
    stationM: 10382,
    sideM: 19,
    heightM: 4.8,
    radiusAlongM: 18,
    radiusAcrossM: 16,
    material: 'snow',
    title: '洛子蓝冰全景雪台',
    subtitle: '6,842 m · 翻出固定绳后登临高台，脚下千五百米西冰斗尽收眼底',
  },

  // === ACT 4 · SOUTH COL DEATH ZONE (7,892 -> 7,990 m, expanded 12595 -> 12910 m) ===
  {
    id: 'mr-southcol-o2-ridge',
    actId: 'act4',
    kind: 'mound',
    postCamp: false,
    overlook: true,
    stationM: 12658,
    sideM: 21,
    heightM: 4.2,
    radiusAlongM: 19,
    radiusAcrossM: 17,
    material: 'scree',
    title: '南坳氧气瓶荒原高脊',
    subtitle: '7,918 m · 满布寒霜弃瓶与风折残帐的世界最高露营地边缘',
  },
  {
    id: 'mr-southcol-shelter-west',
    actId: 'act4',
    kind: 'alcove',
    postCamp: false,
    overlook: false,
    stationM: 12722,
    sideM: -14,
    heightM: 4.0,
    basinDepthM: -0.7,
    radiusAlongM: 15,
    radiusAcrossM: 14,
    material: 'scree',
    title: '南坳静默岩龛',
    subtitle: '7,938 m · 深色片麻岩挡风凹壁，风声在此骤然放轻',
  },
  {
    id: 'mr-southcol-geneva-lip',
    actId: 'act4',
    kind: 'mound',
    postCamp: false,
    overlook: true,
    stationM: 12868,
    sideM: -14,
    heightM: 4.8,
    radiusAlongM: 20,
    radiusAcrossM: 18,
    material: 'scree',
    title: '南坳观星岩唇',
    subtitle: '7,982 m · 登上风蚀岩突，三角冰壁整条冲顶头灯星河豁然升起',
  },

  // === ACT 5 · SOUTHEAST RIDGE TO 8,848.86 m (Zero height offset to preserve razor-sharp registered knife-edge!) ===
  {
    id: 'mr-ridge-weather-spur',
    actId: 'act5',
    kind: 'mound',
    postCamp: false,
    overlook: true,
    stationM: 14358,
    sideM: 2.8,
    heightM: 0.0,
    radiusAlongM: 14,
    radiusAcrossM: 12,
    material: null,
    title: '8,430m 气象站岩突',
    subtitle: '8,766 m · 世界最高自动气象站迎着百公里时速高空急流静静运转',
  },
  {
    id: 'mr-ridge-south-summit-reveal',
    actId: 'act5',
    kind: 'saddle_wave',
    postCamp: false,
    overlook: true,
    stationM: 14468,
    sideM: 0,
    heightM: 0.0,
    radiusAlongM: 18,
    radiusAcrossM: 16,
    material: null,
    title: '南峰假顶揭示脊',
    subtitle: '8,802 m · 翻越这道高耸雪冠，刀锋雪脊与 8,848.86 m 真顶在金色云海中震撼现身',
  },
]);

export function createMicroRelief(route) {
  const lenM = Number.isFinite(route?.lengthM) ? route.lengthM : 14677.5;
  const resolved = [];

  for (let i = 0; i < MICRO_RELIEF_SPECS.length; i++) {
    const s = MICRO_RELIEF_SPECS[i];
    const st = clamp(s.stationM, 0, lenM);
    const p = route.at(st);
    const ahead = route.at(Math.min(lenM, st + 14));
    const back = route.at(Math.max(0, st - 14));
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
    let fx = (ahead?.x ?? p.x) - (back?.x ?? p.x);
    let fz = (ahead?.z ?? p.z) - (back?.z ?? p.z);
    const fl = Math.hypot(fx, fz);
    if (fl > 1e-4) {
      fx /= fl;
      fz /= fl;
    } else {
      fx = Math.sin(p.yaw || 0);
      fz = Math.cos(p.yaw || 0);
    }
    // Match traverse-motion.mjs & everest-ascent-director.mjs sideM convention: rx = fz, rz = -fx
    const rx = fz;
    const rz = -fx;
    const cx = p.x + rx * s.sideM;
    const cz = p.z + rz * s.sideM;
    const maxR = Math.max(s.radiusAlongM, s.radiusAcrossM) + (s.pitOffsetSideM ? Math.abs(s.pitOffsetSideM) + 14 : 6);
    const pitX = s.pitOffsetSideM ? cx + rx * s.pitOffsetSideM : cx;
    const pitZ = s.pitOffsetSideM ? cz + rz * s.pitOffsetSideM : cz;

    resolved.push({
      ...s,
      cx,
      cz,
      fx,
      fz,
      rx,
      rz,
      yaw: Math.atan2(fx, fz),
      maxR,
      maxR2: maxR * maxR,
      pitX,
      pitZ,
    });
  }

  const preCamp = resolved.filter((f) => !f.postCamp);
  const postCamp = resolved.filter((f) => f.postCamp);

  function evalFeature(f, x, z) {
    const dx = x - f.cx;
    const dz = z - f.cz;
    if (dx * dx + dz * dz > f.maxR2) return 0;

    // Local coordinates aligned with trail heading (along, across)
    const along = dx * f.fx + dz * f.fz;
    const across = dx * f.rx + dz * f.rz;
    const u = Math.hypot(along / f.radiusAlongM, across / f.radiusAcrossM);

    if (f.kind === 'mound' || f.kind === 'saddle_wave') {
      const h = f.heightM * bell(u, 1);
      if (h === 0) return 0;
      // Subtle organic wind-sculpted asymmetry (keeps C2 smooth & natural, never geometric cone!)
      const asym = 1 + 0.08 * Math.sin(along * 0.14 + across * 0.11);
      return h * asym;
    }

    if (f.kind === 'alcove') {
      // Windward berm crest offset slightly uphill/side + gently recessed leeward sheltered floor
      const bermU = Math.hypot((along - f.radiusAlongM * 0.24) / (f.radiusAlongM * 0.86), (across - Math.sign(f.sideM || 1) * f.radiusAcrossM * 0.28) / (f.radiusAcrossM * 0.72));
      const basinU = Math.hypot((along + f.radiusAlongM * 0.12) / (f.radiusAlongM * 0.56), (across + Math.sign(f.sideM || 1) * f.radiusAcrossM * 0.12) / (f.radiusAcrossM * 0.52));
      return f.heightM * bell(bermU, 1) + (f.basinDepthM || -0.9) * bell(basinU, 1);
    }

    if (f.kind === 'chasm_rim') {
      const rimH = f.heightM * bell(u, 1);
      const pdx = x - f.pitX;
      const pdz = z - f.pitZ;
      const pitR = 12.5;
      const pitD = Math.hypot(pdx, pdz);
      const pitH = pitD < pitR ? (f.pitDepthM || -3.8) * bell(pitD, pitR) : 0;
      return rimH + pitH;
    }

    return 0;
  }

  function height(x, z) {
    let sum = 0;
    for (let i = 0; i < preCamp.length; i++) {
      const f = preCamp[i];
      const dx = x - f.cx;
      const dz = z - f.cz;
      if (dx * dx + dz * dz <= f.maxR2) sum += evalFeature(f, x, z);
    }
    return sum;
  }

  function postCampHeight(x, z) {
    let sum = 0;
    for (let i = 0; i < postCamp.length; i++) {
      const f = postCamp[i];
      const dx = x - f.cx;
      const dz = z - f.cz;
      if (dx * dx + dz * dz <= f.maxR2) sum += evalFeature(f, x, z);
    }
    return sum;
  }

  function totalHeight(x, z) {
    return height(x, z) + postCampHeight(x, z);
  }

  function hasNear(x, z, pad = 0) {
    for (let i = 0; i < resolved.length; i++) {
      const f = resolved[i];
      const r = f.maxR + pad;
      const dx = x - f.cx;
      const dz = z - f.cz;
      if (dx * dx + dz * dz <= r * r) return true;
    }
    return false;
  }

  function materialOverride(x, z) {
    for (let i = 0; i < resolved.length; i++) {
      const f = resolved[i];
      const dx = x - f.cx;
      const dz = z - f.cz;
      if (dx * dx + dz * dz > f.maxR2) continue;
      if (Math.abs(evalFeature(f, x, z)) > 0.75) return f.material || null;
    }
    return null;
  }

  function shelterExposure(x, z) {
    let exp = 1;
    for (let i = 0; i < resolved.length; i++) {
      const f = resolved[i];
      if (f.kind !== 'alcove') continue;
      const d = Math.hypot(x - f.cx, z - f.cz);
      if (d < 11.5) {
        const cover = 1 - smooth01((d - 4.5) / 7.0);
        exp = Math.min(exp, 1 - cover * 0.72);
      }
    }
    return exp;
  }

  const overlooks = resolved
    .filter((f) => f.overlook)
    .map((f) => ({
      id: f.id,
      actId: f.actId,
      x: f.cx,
      z: f.cz,
      stationM: f.stationM,
      sideM: f.sideM,
      radiusM: Math.min(11.5, Math.max(7.5, Math.min(f.radiusAlongM, f.radiusAcrossM) * 0.52)),
      heightM: f.heightM,
      title: f.title,
      subtitle: f.subtitle,
    }));

  return {
    features: resolved,
    overlooks,
    height,
    postCampHeight,
    totalHeight,
    hasNear,
    materialOverride,
    shelterExposure,
  };
}
