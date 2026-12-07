// Single Source of Truth (SSOT) Registry for ALL Mountain-Forge 1:1 Expeditions in MockLife.
// Adding a new mountain built with `mountain-expedition-forge` requires ONE declarative entry here
// (plus its editorial card in `featured-3d.manifest.mjs` / `content-curation-v3.mjs`) —
// router, direct walk bootstrap, spatial transition, spatial stream, readiness, view-mode policy,
// experience shell, and mountain-expedition-driver ALL consume this registry automatically!

export const MOUNTAIN_FORGE_BUILD = 'mountain-forge-14';

export const MOUNTAIN_EXPEDITIONS_REGISTRY = Object.freeze({
  fuji: Object.freeze({
    id: 'fuji',
    placeId: 'fuji',
    name: '富士山',
    shortName: '富士山',
    subtitle: '日本 · 吉田路线 3,776m',
    region: '山梨 · 静冈',
    elevation: '3,776 m',
    walkAliases: Object.freeze(['fuji', 'fuji-ski', 'fuji-glide', 'fuji-paraglide']),
    skiAliases: Object.freeze(['fuji-ski']),
    glideAliases: Object.freeze(['fuji-glide', 'fuji-paraglide']),
    freerideAliases: Object.freeze([
      'yoshida-snow-gully',
      'hoei-crater-bowl',
      'subashiri-sand-chute',
      'fuji-five-lakes-glide',
    ]),
    experiences: Object.freeze({
      climb: 'fuji-yoshida',
      ski: 'fuji-summit-ski',
      glide: 'fuji-summit-glide',
    }),
    packExport: 'FUJI_PACK',
    packRelativeUrl: '../scenes/fuji/fuji-pack.mjs',
    assetBase: './assets/mountains/fuji',
    coverUrl: './assets/editorial-covers/global/fuji-1120.webp',
    coverThumb: './assets/editorial-covers/global/fuji-640.webp',
    defaultLoadoutPreset: 'warm',
    lightingPresets: Object.freeze([
      { id: 'dawn', label: '日出御来光' },
      { id: 'alpenglow', label: '赤富士晨辉' },
    ]),
    stream: Object.freeze({
      title: '富士山 · 1:1 吉田登顶线',
      region: '山梨 · 静冈',
      elevation: '3,776 m',
      tagline: '五合目冷杉林 → 八合五勺云海绝壁 → 剑峰火口缘，全线 1:1 实测地貌登顶与速降',
      entryUrl: './?walk=fuji&stream=1',
      hotspots: Object.freeze([
        { id: 'fuji-5th', label: '01 五合目朱漆鸟居', viewIndex: 0, hint: '2,295m 亚高山冷杉林与小御岳神社鸟居' },
        { id: 'fuji-goraiko', label: '02 八合五勺赤富士', viewIndex: 1, hint: '3,465m 御来光馆云海绝壁与东京湾远眺' },
        { id: 'fuji-kengamine', label: '03 剑峰 3,776m 御来光', viewIndex: 2, hint: '大内院火口缘、东京都市圈与太平洋日出' },
      ]),
    }),
    feedBanner: Object.freeze({
      badge: '1:1 实测 3D',
      title: '富士山 · 吉田全线登顶',
      sub: '五合目冷杉林 → 八合五勺云海 → 剑峰 3,776m 滑雪 / 滑翔伞',
    }),
  }),

  matterhorn: Object.freeze({
    id: 'matterhorn',
    placeId: 'matterhorn',
    name: '马特洪峰',
    shortName: '马特洪峰',
    subtitle: '瑞士 · 赫恩利山脊 4,478m',
    region: '瑞士瓦莱州 · 采尔马特',
    elevation: '4,478 m',
    walkAliases: Object.freeze(['matterhorn', 'matterhorn-ski', 'matterhorn-glide', 'matterhorn-paraglide']),
    skiAliases: Object.freeze(['matterhorn-ski']),
    glideAliases: Object.freeze(['matterhorn-glide', 'matterhorn-paraglide']),
    freerideAliases: Object.freeze([
      'hornli-north-couloir',
      'furgg-glacier-chute',
      'theodul-ice-bowl',
      'zermatt-valley-glide',
    ]),
    experiences: Object.freeze({
      climb: 'matterhorn-hornli',
      ski: 'matterhorn-summit-ski',
      glide: 'matterhorn-summit-glide',
    }),
    packExport: 'MATTERHORN_PACK',
    packRelativeUrl: '../scenes/matterhorn/matterhorn-pack.mjs',
    assetBase: './assets/mountains/matterhorn',
    coverUrl: './assets/editorial-covers/global/matterhorn-1120.webp',
    coverThumb: './assets/editorial-covers/global/matterhorn-640.webp',
    defaultLoadoutPreset: 'warm',
    lightingPresets: Object.freeze([
      { id: 'alpengluhen', label: '阿尔卑斯红晖' },
      { id: 'morning', label: '瓦莱晴雪' },
    ]),
    stream: Object.freeze({
      title: '马特洪峰 · 赫恩利山脊',
      region: '瑞士瓦莱州 · 采尔马特',
      elevation: '4,478 m',
      tagline: '黑湖牧场礼拜堂 → 赫恩利山屋 → 索尔维崖棚 → 瑞意双峰刀刃峰顶，全线 2m 激光雷达地貌',
      entryUrl: './?walk=matterhorn&stream=1',
      hotspots: Object.freeze([
        { id: 'mh-schwarzsee', label: '01 黑湖高山草甸', viewIndex: 0, hint: '2,583m 圣母雪地礼拜堂、冰碛湖与瓦莱落叶松林' },
        { id: 'mh-hornli', label: '02 赫恩利山屋 3,260m', viewIndex: 1, hint: '戈尔纳冰川裂隙俯瞰、罗莎峰群峰剧场与东壁旗云' },
        { id: 'mh-summit', label: '03 瑞意双峰 4,478m', viewIndex: 2, hint: '圣伯纳德青铜十字架、360° 奔宁阿尔卑斯与勃朗峰远眺' },
      ]),
    }),
    feedBanner: Object.freeze({
      badge: '1:1 实测 3D · 2m LiDAR',
      title: '马特洪峰 · 赫恩利山脊登顶',
      sub: '黑湖礼拜堂 → 赫恩利山屋 → 4,478m 刀刃峰顶滑雪 / 滑翔伞',
    }),
  }),
});

export const MOUNTAIN_EXPEDITIONS_LIST = Object.freeze(Object.values(MOUNTAIN_EXPEDITIONS_REGISTRY));

export const ALL_MOUNTAIN_PLACE_IDS = Object.freeze(new Set(MOUNTAIN_EXPEDITIONS_LIST.map((m) => m.placeId)));

export const ALL_MOUNTAIN_EXPERIENCE_IDS = Object.freeze(
  new Set(MOUNTAIN_EXPEDITIONS_LIST.flatMap((m) => [m.experiences.climb, m.experiences.ski, m.experiences.glide]))
);

export const ALL_MOUNTAIN_WALK_PARAMS = Object.freeze(
  new Set(MOUNTAIN_EXPEDITIONS_LIST.flatMap((m) => [...m.walkAliases, ...m.freerideAliases]))
);

export const EXPERIENCE_TO_MOUNTAIN_PLACE = Object.freeze(
  Object.fromEntries(
    MOUNTAIN_EXPEDITIONS_LIST.flatMap((m) => [
      [m.experiences.climb, m.placeId],
      [m.experiences.ski, m.placeId],
      [m.experiences.glide, m.placeId],
    ])
  )
);

export function getMountainEntry(idOrExp) {
  if (!idOrExp) return null;
  const key = String(idOrExp).trim();
  if (MOUNTAIN_EXPEDITIONS_REGISTRY[key]) return MOUNTAIN_EXPEDITIONS_REGISTRY[key];
  const placeId = EXPERIENCE_TO_MOUNTAIN_PLACE[key];
  return placeId ? MOUNTAIN_EXPEDITIONS_REGISTRY[placeId] : null;
}

export function isMountainPlaceOrExperience(id) {
  if (!id) return false;
  const key = String(id).trim();
  return ALL_MOUNTAIN_PLACE_IDS.has(key) || ALL_MOUNTAIN_EXPERIENCE_IDS.has(key);
}

/**
 * Resolve `?walk=...` + `?start=...` into a Mountain-Forge entry, experienceId, and initialStop.
 */
export function resolveMountainByWalkParam(walkParam, startParam = null) {
  if (!walkParam) return null;
  const walk = String(walkParam).trim();
  const normStart = startParam === 'paraglide' ? 'glide' : (startParam || null);
  for (const entry of MOUNTAIN_EXPEDITIONS_LIST) {
    if (entry.walkAliases.includes(walk)) {
      const initialStop = entry.skiAliases.includes(walk)
        ? 'ski'
        : entry.glideAliases.includes(walk)
          ? 'glide'
          : normStart;
      const experienceId = initialStop === 'ski'
        ? entry.experiences.ski
        : initialStop === 'glide'
          ? entry.experiences.glide
          : entry.experiences.climb;
      return { entry, initialStop, experienceId };
    }
    if (entry.freerideAliases.includes(walk)) {
      return { entry, initialStop: walk, experienceId: entry.experiences.climb };
    }
  }
  return null;
}

export function buildMountainStreamRecipes(makeRecipe) {
  const out = {};
  for (const entry of MOUNTAIN_EXPEDITIONS_LIST) {
    out[entry.placeId] = makeRecipe({
      key: entry.placeId,
      placeId: entry.placeId,
      expId: entry.experiences.climb,
      engine: 'mountain-expedition',
      promotable: false,
      scrimRgb: '12, 16, 24',
      badgeLabel: `${entry.shortName} ${entry.elevation} · 实时 3D`,
      displayTitle: entry.stream.title,
      displaySubtitle: entry.subtitle,
      focalSizeMB: 12,
      estSizeMB: 18,
      entryUrl: entry.stream.entryUrl,
      manifestUrls: Object.freeze([
        `${entry.assetBase}/mountain-survey.json`,
      ]),
      focalAssetUrls: [
        `${entry.assetBase}/inner-heights.bin`,
        `${entry.assetBase}/inner-albedo.webp`,
        `${entry.assetBase}/outer-heights.bin`,
        `${entry.assetBase}/outer-albedo.webp`,
        `${entry.assetBase}/horizon-vista.webp`,
      ],
      secondaryAssetUrls: [],
      anchors: entry.stream.hotspots,
    });
  }
  return out;
}

async function importRetry(url, attempts = 3) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await import(url);
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 320 * (i + 1)));
    }
  }
  throw lastErr;
}

export async function loadMountainSceneEngine() {
  return importRetry(`../kits/mountain/mountain-scene.mjs?build=${MOUNTAIN_FORGE_BUILD}`);
}

export async function loadMountainPack(mountainId) {
  const entry = getMountainEntry(mountainId);
  if (!entry) throw new Error(`Unknown mountain pack: ${mountainId}`);
  const mod = await importRetry(`${entry.packRelativeUrl}?build=${MOUNTAIN_FORGE_BUILD}`);
  return mod[entry.packExport] || mod.default;
}
