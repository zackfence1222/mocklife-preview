/**
 * MockLife v3.5 — Level-1 Immersive 3D Spatial Stream Engine & 3-Tier Preload Scheduler.
 *
 * Guarantees silky mobile/iPhone 15 performance while scrolling directly through live 3D worlds:
 * 1. Strict `MAX_LIVE_WEBGL_SLOTS = 1`: Never mounts 2+ live 3D WebGL iframes concurrently.
 *    Always tears down the outgoing 3D iframe (`ml-stream-dispose` -> `about:blank` -> remove)
 *    before mounting the incoming slide, preventing iOS Safari GPU OOM / WebGL context loss.
 * 2. 260ms Dwell Debounce: Fast vertical flicking stays pure 120Hz poster scrolling with 0 WebGL mounts.
 * 3. Zero-Black-Screen Cross-Fade: High-res cover stays visible until `ml-stream-ready` fires,
 *    then cross-fades cleanly to the live interactive 3D viewport.
 * 4. 3-Tier Zero-VRAM Preload Queue:
 *    - Tier 0 (Immediate): Prefetch next scene manifest & entry HTML (< 120 KB).
 *    - Tier 1 (Idle & Active-Ready): Low-priority background fetch of next scene's GLB/HDR/BIN
 *      assets into Cache API + browser HTTP cache (concurrency = 2, 0 GPU VRAM).
 *    - Instant Preemption: Immediately aborts background fetches when user swipes so 100% of
 *      bandwidth goes to the newly focused 3D slide. Respects `saveData` / `2g` / low-RAM devices.
 */

import {
  MOUNTAIN_EXPEDITIONS_LIST,
  buildMountainStreamRecipes,
} from '../registries/mountain-expeditions-registry.mjs';

const STREAM_PRELOAD_CACHE_NAME = 'mocklife-3d-stream-v2';

export const SHARED_STREAM_ENGINE_URLS = Object.freeze([
  './vendor/three/three.module.min.js',
  './scene-visits/landmarks/vendor/loaders/GLTFLoader.js',
  './scene-visits/landmarks/vendor/meshopt_decoder.module.js',
  './scene-visits/landmarks/scene-loader.js',
  './scene-visits/landmarks/viewer.js',
]);

// Ordered for instant cold-start jaw-drop: razor-sharp 6.8MB Petra first -> Osaka 8.3MB -> Rome 14.2MB -> HD 3DGS Reef!
export const STREAM_3D_ORDER = Object.freeze([
  'petra-treasury',
  'osaka-shitennoji',
  'rome-colosseum',
  'tabuhan-reef',
  'berlin-brandenburg-gate',
  'everest',
  ...MOUNTAIN_EXPEDITIONS_LIST.map((m) => m.id),
  'soneva-jani-water-villa',
]);

function makeRecipe(spec) {
  const focalAssetUrls = Object.freeze(spec.focalAssetUrls || []);
  const secondaryAssetUrls = Object.freeze(spec.secondaryAssetUrls || []);
  return Object.freeze({
    ...spec,
    focalAssetUrls,
    secondaryAssetUrls,
    assetUrls: Object.freeze([...focalAssetUrls, ...secondaryAssetUrls]),
  });
}

export const STREAM_3D_RECIPES = Object.freeze({
  'tabuhan-reef': makeRecipe({
    key: 'tabuhan-reef',
    placeId: 'tabuhan',
    expId: 'library-tabuhan',
    engine: 'tabuhan-reef',
    promotable: false,
    scrimRgb: '6, 18, 24',
    badgeLabel: '印度尼西亚 · 实时 3DGS',
    displayTitle: 'Tabuhan 珊瑚礁',
    displaySubtitle: '巴厘海 · 水下实景',
    focalSizeMB: 7.5,
    estSizeMB: 7.5,
    entryUrl: './scene-library/scenes/tabuhan/dive.html?embed=1&product=1&feed=1',
    manifestUrls: ['./scene-library/scenes/tabuhan/scene.json'],
    focalAssetUrls: [
      './scene-library/scenes/tabuhan/seabed-and-optics/terrain.json',
      './scene-library/scenes/tabuhan/gs/reef-resident.bin.gz',
    ],
    anchors: [],
  }),

  'petra-treasury': makeRecipe({
    key: 'petra-treasury',
    placeId: 'petra-treasury',
    expId: 'landmark-petra',
    engine: 'landmark',
    siteKey: 'petra',
    promotable: true,
    scrimRgb: '22, 13, 12',
    badgeLabel: '约旦佩特拉 · 实时 3D',
    displayTitle: '卡兹尼玫瑰神殿',
    displaySubtitle: '穿过 1.2 公里一线天峡谷 · 40 米凿崖玫瑰王陵',
    focalSizeMB: 6.8,
    estSizeMB: 6.8,
    entryUrl: './scene-visits/landmarks/index.html?scene=petra&embedded=1&preview=clean&stream=1',
    manifestUrls: Object.freeze([
      './scene-visits/landmarks/index.html',
      './scene-visits/landmarks/locations.json',
      './scene-visits/landmarks/scenes/petra/scene.json',
    ]),
    focalAssetUrls: [
      './scene-visits/landmarks/scenes/petra/forecourt.glb',
    ],
    secondaryAssetUrls: [],
    anchors: Object.freeze([
      { id: 'petra-facade', label: '01 蛇道尽头正立面', hint: '40 米高的玫瑰砂岩神殿直接雕凿在悬崖峭壁中' },
      { id: 'petra-urn', label: '02 顶部实心砂岩石瓮', hint: '仰望穹顶 3.5 米高的石瓮与当年游牧民弹痕' },
      { id: 'petra-columns', label: '03 下层科林斯巨柱', hint: '贴近前庭仰看玫瑰砂岩柱廊与门楣刻痕' },
    ]),
  }),

  'osaka-shitennoji': makeRecipe({
    key: 'osaka-shitennoji',
    placeId: 'osaka-shitennoji',
    expId: 'landmark-osaka',
    engine: 'landmark',
    siteKey: 'osaka',
    promotable: true,
    scrimRgb: '20, 12, 12',
    badgeLabel: '日本大阪 · 实时 3D',
    displayTitle: '四天王寺五重塔',
    displaySubtitle: '公元 593 年飞鸟伽蓝 · 白砂庭院与朱漆飞檐',
    focalSizeMB: 8.3,
    estSizeMB: 18,
    entryUrl: './scene-visits/landmarks/index.html?scene=osaka&embedded=1&preview=clean&stream=1',
    manifestUrls: Object.freeze([
      './scene-visits/landmarks/index.html',
      './scene-visits/landmarks/locations.json',
      './scene-visits/landmarks/scenes/osaka/scene.json',
    ]),
    focalAssetUrls: [
      './scene-visits/landmarks/scenes/osaka/distant-courtyard.jpg',
      './scene-visits/landmarks/scenes/osaka/pagoda.glb',
    ],
    secondaryAssetUrls: [],
    anchors: Object.freeze([
      { id: 'osaka-pagoda', label: '01 五重塔中轴仰视', hint: '飞鸟时代南北中轴线，五层朱漆檐角直指晴空' },
      { id: 'osaka-eaves', label: '02 飞鸟斗拱与熏瓦飞檐', hint: '近看白灰泥墙、红桧木柱与熏银陶瓷瓦' },
      { id: 'osaka-court', label: '03 白砂回廊庭院', hint: '转角回望静谧白砂庭院与中门斜影' },
    ]),
  }),

  'rome-colosseum': makeRecipe({
    key: 'rome-colosseum',
    placeId: 'rome-colosseum',
    expId: 'landmark-rome',
    engine: 'landmark',
    siteKey: 'rome',
    promotable: true,
    scrimRgb: '20, 16, 12',
    badgeLabel: '意大利罗马 · 实时 3D',
    displayTitle: '罗马斗兽场',
    displaySubtitle: '二层石券侧廊 · 午后四点的拱廊斜光与地下迷宫',
    focalSizeMB: 14.2,
    estSizeMB: 17.7,
    entryUrl: './scene-visits/landmarks/index.html?scene=rome&embedded=1&preview=clean&stream=1',
    manifestUrls: Object.freeze([
      './scene-visits/landmarks/index.html',
      './scene-visits/landmarks/locations.json',
      './scene-visits/landmarks/scene.json',
    ]),
    focalAssetUrls: [
      './scene-visits/landmarks/assets/rome-ground-ao.png',
      './scene-visits/landmarks/assets/01-ground.glb',
      './scene-visits/landmarks/assets/03-arcades.glb',
      './scene-visits/landmarks/assets/02-arena-edge.glb',
    ],
    secondaryAssetUrls: [
      './scene-visits/landmarks/assets/07-distant-cavea.glb',
    ],
    anchors: Object.freeze([
      { id: 'rome-arch-light', label: '01 二层拱廊斜光位', hint: '石券把下午四点的阳光切成明暗琴键' },
      { id: 'rome-hypogeum', label: '02 地下兽栏纵深俯角', hint: '贴近护栏俯瞰两千年前石砌升降梯迷宫' },
      { id: 'rome-travertine', label: '03 凝灰岩外墙蜂巢孔洞', hint: '回身抬头看高耸外墙与青铜铆钉遗痕' },
    ]),
  }),

  'berlin-brandenburg-gate': makeRecipe({
    key: 'berlin-brandenburg-gate',
    placeId: 'berlin-brandenburg-gate',
    expId: 'landmark-berlin',
    engine: 'landmark',
    siteKey: 'berlin',
    promotable: true,
    scrimRgb: '12, 14, 20',
    badgeLabel: '德国柏林 · 实时 3D',
    displayTitle: '勃兰登堡门',
    displaySubtitle: '巴黎广场正轴 · 六根多立克巨柱与胜利女神战车',
    focalSizeMB: 24.2,
    estSizeMB: 37.7,
    entryUrl: './scene-visits/landmarks/index.html?scene=berlin&embedded=1&preview=clean&stream=1',
    manifestUrls: Object.freeze([
      './scene-visits/landmarks/index.html',
      './scene-visits/landmarks/locations.json',
      './scene-visits/landmarks/scenes/berlin/scene.json',
    ]),
    focalAssetUrls: [
      './scene-visits/landmarks/scenes/berlin/sky.jpg',
      './scene-visits/landmarks/scenes/berlin/roofs.glb',
      './scene-visits/landmarks/scenes/berlin/gate.glb',
    ],
    secondaryAssetUrls: [
      './scene-visits/landmarks/scenes/berlin/quadriga.glb',
      './scene-visits/landmarks/scenes/berlin/ground.glb',
    ],
    anchors: Object.freeze([
      { id: 'berlin-axis', label: '01 巴黎广场正轴仰角', hint: '六根多立克柱列与顶部四马战车同框' },
      { id: 'berlin-relief', label: '02 门洞砂岩浮雕仰视', hint: '走进高耸柱廊细看赫拉克勒斯浮雕' },
      { id: 'berlin-linden', label: '03 穿门回望林荫大道', hint: '穿过门洞回望巴黎广场与林荫中轴' },
    ]),
  }),

  everest: makeRecipe({
    key: 'everest',
    placeId: 'everest',
    expId: 'everest-south-col',
    engine: 'everest-camp',
    promotable: false,
    scrimRgb: '10, 15, 22',
    badgeLabel: '珠峰 8,848.86m · 实时 3D',
    displayTitle: '珠峰南坡全线',
    displaySubtitle: '5,256→8,848m · 攀登 / 滑雪 / 翼伞',
    focalSizeMB: 16,
    estSizeMB: 24,
    entryUrl: './scene-visits/everest/camp/index.html?stream=1',
    manifestUrls: Object.freeze([
      './scene-visits/everest/camp/index.html',
      './scene-visits/everest/camp/assets/survey.json',
      './scene-visits/everest/camp/assets/v05/ASSET-MANIFEST.json',
    ]),
    focalAssetUrls: [
      './scene-visits/everest/camp/assets/elevation.bin',
      './scene-visits/everest/camp/assets/central.webp',
      './scene-visits/everest/camp/assets/mountains.webp',
      './scene-visits/everest/camp/assets/mountains.bin',
      './scene-visits/everest/camp/assets/v05/props.glb',
    ],
    secondaryAssetUrls: [
      './scene-visits/everest/camp/assets/v05/dome.glb',
      './scene-visits/everest/camp/assets/v05/mess.glb',
      './scene-visits/everest/camp/assets/v05/ground-height-grid.bin.gz',
    ],
    anchors: Object.freeze([
      { id: 'camp-overview', label: '01 大本营全景营帐', viewIndex: 0, hint: '5,256 米冰川谷地与高海拔营帐群' },
      { id: 'camp-icefall', label: '02 昆布冰瀑山口视角', viewIndex: 1, hint: '直望通往一号营地的冰瀑路线入口' },
      { id: 'camp-ridge', label: '03 雪线山脊仰望', viewIndex: 2, hint: '喜马拉雅高耸岩壁与经幡风口' },
    ]),
  }),

  ...buildMountainStreamRecipes(makeRecipe),

  'soneva-jani-water-villa': makeRecipe({
    key: 'soneva-jani-water-villa',
    placeId: 'soneva-jani-water-villa',
    expId: 'tabuhan-dive',
    engine: 'villa',
    promotable: false,
    scrimRgb: '7, 18, 22',
    badgeLabel: '马尔代夫水屋 · 实时 3D',
    displayTitle: '诺努环礁水屋',
    displaySubtitle: '碧蓝泻湖阳光甲板 · 玻璃地板与出海潜具台',
    focalSizeMB: 48,
    estSizeMB: 52,
    entryUrl: './scene-library/scenes/maldives-r03/journey/villa/index.html?stream=1',
    manifestUrls: Object.freeze([
      './scene-library/scenes/maldives-r03/journey/villa/index.html',
      './scene-library/scenes/maldives-r03/journey/villa/runtime/walking.json',
      './scene-library/scenes/maldives-r03/journey/villa/runtime/r03-lighting.json',
    ]),
    focalAssetUrls: [
      './scene-library/scenes/maldives-r03/journey/villa/runtime/lagoon-sky.png',
      './scene-library/scenes/maldives-r03/journey/villa/runtime/lagoon-wave-field.png',
      './scene-library/scenes/maldives-r03/journey/villa/runtime/r03-envelope.png',
      './scene-library/scenes/maldives-r03/journey/villa/runtime/r03-furniture-light.png',
      './scene-library/scenes/maldives-r03/journey/villa/runtime/gear.glb',
      './scene-library/scenes/maldives-r03/journey/villa/runtime/villa.glb',
    ],
    secondaryAssetUrls: [],
    anchors: Object.freeze([
      { id: 'villa-deck', label: '01 玻璃海露台全景', pose: { yaw: 0.42, pitch: -0.04 }, hint: '正对碧蓝泻湖与阳光甲板' },
      { id: 'villa-gear', label: '02 潜具装备台视角', pose: { yaw: -0.58, pitch: -0.18 }, hint: '查看面镜、脚蹼与水下相机' },
    ]),
  }),
});

/**
 * Resolves a live 3D stream recipe for any story/slide, including Co-Create UGC worlds.
 */
export function resolveStream3DRecipe(story) {
  if (!story) return null;
  if (story.streamRecipeKey && STREAM_3D_RECIPES[story.streamRecipeKey]) {
    return STREAM_3D_RECIPES[story.streamRecipeKey];
  }
  if (story.placeId && STREAM_3D_RECIPES[story.placeId]) {
    return STREAM_3D_RECIPES[story.placeId];
  }
  const ugcUrl = story.spatialPortal?.entryUrl || story.fieldVisit?.entryUrl || '';
  if (story.placeId && String(story.placeId).startsWith('ugc-')) {
    const base = ugcUrl || './scene-visits/landmarks/index.html?scene=rome&embedded=1&preview=clean';
    const sep = base.includes('?') ? '&' : '?';
    const entryUrl = base.includes('stream=1') ? base : `${base}${sep}stream=1`;
    const siteMatch = entryUrl.match(/[?&]scene=([a-z0-9_-]+)/i);
    const siteKey = siteMatch?.[1] || 'rome';
    return {
      key: story.placeId,
      placeId: story.placeId,
      expId: story.primaryExperienceId || `${story.placeId}-roam`,
      engine: 'landmark',
      siteKey,
      promotable: true,
      scrimRgb: '12, 14, 18',
      badgeLabel: `${story.placeName || '共创世界'} · 实时 3D`,
      displayTitle: story.placeName || story.title || '共创三维现场',
      displaySubtitle: story.dek || '社区共创实时三维空间',
      focalSizeMB: 14,
      estSizeMB: 18,
      entryUrl,
      manifestUrls: ['./scene-visits/landmarks/index.html', './scene-visits/landmarks/locations.json'],
      focalAssetUrls: [],
      secondaryAssetUrls: [],
      assetUrls: [],
      anchors: [],
    };
  }
  return null;
}

export function getNetworkPreloadPolicy(nav = globalThis.navigator) {
  const conn = nav?.connection || nav?.mozConnection || nav?.webkitConnection || null;
  const saveData = Boolean(conn?.saveData);
  const effectiveType = String(conn?.effectiveType || '').toLowerCase();
  const slowNet = effectiveType === 'slow-2g' || effectiveType === '2g';
  const lowMem = Number.isFinite(nav?.deviceMemory) && nav.deviceMemory <= 2;
  const is3g = effectiveType === '3g';

  if (saveData || slowNet) {
    return {
      allowManifestPrefetch: true,
      allowAssetPreload: false,
      maxLookaheadScenes: 0,
      maxAssetBytesPerScene: 0,
      concurrency: 1,
      reason: saveData ? 'save-data' : 'slow-network',
    };
  }
  if (lowMem || is3g) {
    return {
      allowManifestPrefetch: true,
      allowAssetPreload: true,
      maxLookaheadScenes: 1,
      maxAssetBytesPerScene: 18 * 1024 * 1024,
      concurrency: 1,
      reason: lowMem ? 'low-memory' : '3g-network',
    };
  }
  return {
    allowManifestPrefetch: true,
    allowAssetPreload: true,
    maxLookaheadScenes: 3,
    maxAssetBytesPerScene: 60 * 1024 * 1024,
    concurrency: 2,
    reason: 'full',
  };
}

/**
 * 3-Tier Zero-VRAM Preload Scheduler.
 * Downloads upcoming 3D scene binary assets only while the active slide is ready & idle,
 * and aborts immediately when the user swipes to avoid bandwidth contention.
 */
export function createSpatialStreamPreloader({ fetchImpl = globalThis.fetch } = {}) {
  const warmedUrls = new Set();
  const prefetchedLinks = new Set();
  const warmedScenes = new Set();
  let warmedBytes = 0;
  let activeSceneKey = null;
  let activeReady = false;
  let currentAbort = null;
  let idleTimer = 0;
  let inFlightCount = 0;
  let queuedScenes = [];
  let disposed = false;
  let cachePromise = null;
  let statusListeners = new Set();

  function getCache() {
    if (cachePromise) return cachePromise;
    if (typeof caches !== 'undefined' && typeof caches.open === 'function') {
      cachePromise = caches.open(STREAM_PRELOAD_CACHE_NAME).catch(() => null);
    } else {
      cachePromise = Promise.resolve(null);
    }
    return cachePromise;
  }

  function emitStatus() {
    const snap = getStats();
    for (const fn of statusListeners) {
      try { fn(snap); } catch {}
    }
  }

  function addLinkPrefetch(href, as = 'fetch') {
    if (!href || prefetchedLinks.has(href) || typeof document === 'undefined' || !document.head) return;
    prefetchedLinks.add(href);
    try {
      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.href = href;
      if (as && as !== 'fetch') link.as = as;
      document.head.append(link);
    } catch {}
  }

  function abortBackground() {
    if (idleTimer) {
      if (typeof cancelIdleCallback === 'function') {
        try { cancelIdleCallback(idleTimer); } catch {}
      }
      clearTimeout(idleTimer);
      idleTimer = 0;
    }
    if (currentAbort) {
      try { currentAbort.abort(); } catch {}
      currentAbort = null;
    }
    inFlightCount = 0;
  }

  function warmManifest(recipe) {
    if (!recipe || disposed) return;
    const policy = getNetworkPreloadPolicy();
    if (!policy.allowManifestPrefetch) return;
    for (const url of recipe.manifestUrls || []) {
      addLinkPrefetch(url, url.endsWith('.html') ? 'document' : 'fetch');
    }
  }

  async function prefetchAssetUrl(url, signal) {
    if (!url || warmedUrls.has(url) || disposed || signal?.aborted || typeof fetchImpl !== 'function') {
      return 0;
    }
    inFlightCount += 1;
    try {
      const isLightweight = /\.(html|json|js|mjs|css|webp|jpg|jpeg|png)$/i.test(url);
      const cache = isLightweight ? await getCache() : null;
      if (cache) {
        const hit = await cache.match(url).catch(() => null);
        if (hit) {
          warmedUrls.add(url);
          return 0;
        }
      }
      const res = await fetchImpl(url, {
        signal,
        credentials: 'same-origin',
        cache: 'force-cache',
        priority: 'low',
      });
      if (!res?.ok) return 0;

      const contentLen = Number(res.headers?.get?.('content-length') || 0);
      const shouldStoreInCacheApi = Boolean(cache && (contentLen === 0 || contentLen <= 4 * 1024 * 1024));
      let bytes = 0;

      if (shouldStoreInCacheApi) {
        const cloned = res.clone();
        const buf = await res.arrayBuffer();
        bytes = buf?.byteLength || contentLen || 0;
        cache.put(url, cloned).catch(() => {});
      } else if (res.body && typeof res.body.getReader === 'function') {
        // Zero-heap-spike streaming drain: populates browser HTTP cache in 64KB chunks without holding 50MB ArrayBuffers
        const reader = res.body.getReader();
        while (true) {
          if (disposed || signal?.aborted) {
            try { await reader.cancel(); } catch {}
            return 0;
          }
          const { done, value } = await reader.read();
          if (done) break;
          if (value) bytes += value.byteLength || value.length || 0;
        }
      } else {
        const buf = await res.arrayBuffer();
        bytes = buf?.byteLength || contentLen || 0;
      }

      warmedUrls.add(url);
      warmedBytes += bytes;
      return bytes;
    } catch {
      return 0;
    } finally {
      inFlightCount = Math.max(0, inFlightCount - 1);
    }
  }

  const warmedFocalScenes = new Set();

  async function drainUrlBatch(urls, signal, concurrency, byteLimit) {
    if (!urls.length) return { bytes: 0, aborted: false };
    let totalBytes = 0;
    let cursor = 0;
    let aborted = false;
    const worker = async () => {
      while (cursor < urls.length && !disposed && !signal.aborted) {
        if (byteLimit > 0 && totalBytes >= byteLimit) break;
        const nextUrl = urls[cursor++];
        const b = await prefetchAssetUrl(nextUrl, signal);
        totalBytes += b;
        if (signal.aborted) {
          aborted = true;
          return;
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, () => worker()));
    return { bytes: totalBytes, aborted };
  }

  async function runBackgroundQueue(recipes, signal) {
    const policy = getNetworkPreloadPolicy();
    if (!policy.allowAssetPreload || !recipes.length) return;

    const concurrency = Math.max(1, policy.concurrency);

    // Pass 0: Warm shared Three.js + GLTFLoader + MeshoptDecoder runtime once so every landmark skips JS fetch
    const sharedNeeded = SHARED_STREAM_ENGINE_URLS.filter((u) => !warmedUrls.has(u));
    if (sharedNeeded.length && !disposed && !signal.aborted) {
      await drainUrlBatch(sharedNeeded, signal, concurrency, 0);
    }

    // Pass 1 (Focal Burst): Warm ONLY Stage-1 focal assets of the next 2-3 slides FIRST
    // so swiping down reveals live 3D almost instantaneously!
    for (const recipe of recipes) {
      if (disposed || signal.aborted) return;
      if (!recipe || warmedFocalScenes.has(recipe.key)) continue;

      const focalList = recipe.focalAssetUrls?.length ? recipe.focalAssetUrls : (recipe.assetUrls || []);
      const urls = [...(recipe.manifestUrls || []), ...focalList].filter((u) => !warmedUrls.has(u));
      if (!urls.length) {
        warmedFocalScenes.add(recipe.key);
        if (!(recipe.secondaryAssetUrls?.length)) warmedScenes.add(recipe.key);
        emitStatus();
        continue;
      }

      const res = await drainUrlBatch(urls, signal, concurrency, policy.maxAssetBytesPerScene);
      if (!disposed && !signal.aborted && !res.aborted) {
        const focalDone = focalList.every((u) => warmedUrls.has(u));
        if (focalDone || res.bytes >= policy.maxAssetBytesPerScene) {
          warmedFocalScenes.add(recipe.key);
          if (!(recipe.secondaryAssetUrls?.length) && focalDone) {
            warmedScenes.add(recipe.key);
          }
        }
        emitStatus();
      }
    }

    // Pass 2 (Secondary Fill): Once upcoming Stage-1 focal scenes are warm, quietly warm Stage-2 details
    for (const recipe of recipes) {
      if (disposed || signal.aborted) return;
      if (!recipe || warmedScenes.has(recipe.key)) continue;

      const secondaryList = recipe.secondaryAssetUrls || [];
      const urls = secondaryList.filter((u) => !warmedUrls.has(u));
      if (!urls.length) {
        warmedScenes.add(recipe.key);
        emitStatus();
        continue;
      }

      const res = await drainUrlBatch(urls, signal, concurrency, policy.maxAssetBytesPerScene);
      if (!disposed && !signal.aborted && !res.aborted) {
        const allWarmed = (recipe.assetUrls || []).every((u) => warmedUrls.has(u));
        if (allWarmed || res.bytes >= policy.maxAssetBytesPerScene) {
          warmedScenes.add(recipe.key);
        }
        emitStatus();
      }
    }
  }

  function schedulePreload(nextRecipes = []) {
    abortBackground();
    const policy = getNetworkPreloadPolicy();
    const targets = nextRecipes
      .filter(Boolean)
      .slice(0, Math.max(1, policy.maxLookaheadScenes || 1));
    queuedScenes = targets.map((r) => r.key);

    // Tier 0: lightweight manifest prefetch immediately
    for (const r of targets) warmManifest(r);

    // Tier 1: defer heavy binary asset warming until active 3D scene has rendered its first frame
    if (!activeReady || !policy.allowAssetPreload || !targets.length || disposed) {
      emitStatus();
      return;
    }

    const startNow = () => {
      idleTimer = 0;
      if (disposed || !activeReady) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      currentAbort = new AbortController();
      runBackgroundQueue(targets.slice(0, policy.maxLookaheadScenes), currentAbort.signal)
        .finally(() => emitStatus());
    };

    if (typeof requestIdleCallback === 'function') {
      idleTimer = requestIdleCallback(startNow, { timeout: 220 });
    } else {
      idleTimer = setTimeout(startNow, 80);
    }
    emitStatus();
  }

  function getStats() {
    const policy = getNetworkPreloadPolicy();
    return {
      activeSceneKey,
      activeReady,
      maxLiveWebGLSlots: 1,
      warmedUrlsCount: warmedUrls.size,
      warmedBytes,
      warmedFocalScenes: [...warmedFocalScenes],
      warmedScenes: [...warmedScenes],
      queuedScenes: [...queuedScenes],
      inFlightCount,
      policy: policy.reason,
    };
  }

  const api = {
    setActiveScene(sceneKey, { ready = false, upcomingRecipes = [] } = {}) {
      const changed = sceneKey !== activeSceneKey;
      activeSceneKey = sceneKey || null;
      activeReady = Boolean(ready);
      if (changed) {
        abortBackground();
      }
      schedulePreload(upcomingRecipes);
    },
    markActiveReady(sceneKey, upcomingRecipes = []) {
      if (sceneKey && activeSceneKey && sceneKey !== activeSceneKey) return;
      activeReady = true;
      schedulePreload(upcomingRecipes);
    },
    isSceneWarmed(sceneKey) {
      return warmedScenes.has(sceneKey) || warmedFocalScenes.has(sceneKey);
    },
    abortBackground,
    onStatus(fn) {
      statusListeners.add(fn);
      return () => statusListeners.delete(fn);
    },
    getStats,
    destroy() {
      disposed = true;
      abortBackground();
      statusListeners.clear();
    },
  };

  if (typeof window !== 'undefined') {
    window.__mocklifeStreamPreloader = api;
  }
  return api;
}

/**
 * Strict Single-Slot Live 3D Stage Manager (`MAX_LIVE_WEBGL_SLOTS = 1`).
 * Ensures at most ONE live WebGL iframe exists across the entire feed at any instant.
 */
export function createSingleSlot3DStageManager({
  dwellMs = 180,
  loadTimeoutMs = 28000,
  preloader = null,
  onStateChange = null,
} = {}) {
  let activeSlot = null; // { slideEl, storyId, recipe, upcomingRecipes, frame, ready, mountToken, readyTimer, pollTimer }
  let dwellTimer = 0;
  let pendingSlideEl = null;
  let tokenSeq = 0;
  let disposed = false;

  function clearPendingDwell() {
    if (dwellTimer) {
      clearTimeout(dwellTimer);
      dwellTimer = 0;
    }
    if (pendingSlideEl && pendingSlideEl !== activeSlot?.slideEl) {
      pendingSlideEl.classList.remove('is-3d-mounting');
    }
    pendingSlideEl = null;
  }

  function scheduleStallWatchdog(slot) {
    if (!slot || slot.ready || disposed) return;
    clearTimeout(slot.readyTimer);
    slot.readyTimer = setTimeout(() => {
      if (activeSlot !== slot || slot.ready || disposed) return;
      clearInterval(slot.pollTimer);
      slot.slideEl?.classList.remove('is-3d-mounting');
      slot.slideEl?.classList.add('is-3d-fallback');
      onStateChange?.({ storyId: slot.storyId, recipe: slot.recipe, status: 'timeout' });
    }, loadTimeoutMs);
  }

  function teardownActive() {
    clearPendingDwell();
    const prev = activeSlot;
    activeSlot = null;
    if (!prev) return;
    clearTimeout(prev.readyTimer);
    clearInterval(prev.pollTimer);
    let disposedByHook = false;
    try {
      const win = prev.frame?.contentWindow;
      if (typeof win?.__mlStreamDispose === 'function') {
        win.__mlStreamDispose();
        disposedByHook = true;
      } else {
        win?.postMessage({ type: 'ml-stream-dispose' }, location.origin);
      }
      if (!disposedByHook) {
        // Fallback VRAM reclaim for embeds without synchronous __mlStreamDispose
        const doc = prev.frame?.contentDocument;
        if (doc) {
          for (const cv of doc.querySelectorAll('canvas')) {
            try {
              const gl = cv.getContext('webgl2') || cv.getContext('webgl') || cv.getContext('experimental-webgl');
              gl?.getExtension?.('WEBGL_lose_context')?.loseContext?.();
              cv.width = 1;
              cv.height = 1;
            } catch {}
          }
        }
      }
    } catch {}
    try {
      if (prev.frame) {
        prev.frame.src = 'about:blank';
        prev.frame.remove();
      }
    } catch {}
    prev.slideEl?.classList.remove('is-3d-mounting', 'is-3d-live', 'is-3d-fallback');
  }

  function markReady(slot) {
    if (!slot || activeSlot !== slot || slot.ready || disposed) return;
    slot.ready = true;
    clearTimeout(slot.readyTimer);
    clearInterval(slot.pollTimer);
    slot.frame?.classList.add('is-ready');
    slot.slideEl?.classList.remove('is-3d-mounting', 'is-3d-fallback');
    slot.slideEl?.classList.add('is-3d-live');
    preloader?.markActiveReady(slot.recipe.key, slot.upcomingRecipes || []);
    onStateChange?.({
      storyId: slot.storyId,
      recipe: slot.recipe,
      status: 'ready',
    });
  }

  function handleWindowMessage(ev) {
    if (!activeSlot || disposed) return;
    if (ev.source !== activeSlot.frame?.contentWindow) return;
    const d = ev?.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'ml-stream-ready' || d.type === 'reef-journey:villa-ready' || d.type === 'reef-journey:dive-ready') {
      markReady(activeSlot);
    } else if (d.type === 'ml-stream-progress' && !activeSlot.ready) {
      scheduleStallWatchdog(activeSlot);
      onStateChange?.({
        storyId: activeSlot.storyId,
        recipe: activeSlot.recipe,
        status: 'loading',
        loaded: d.loaded,
        total: d.total,
      });
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('message', handleWindowMessage);
  }

  function mountImmediate(slideEl, storyId, recipe, upcomingRecipes) {
    if (disposed || !slideEl || !recipe) return;
    if (activeSlot && activeSlot.slideEl === slideEl && activeSlot.recipe?.key === recipe.key) {
      return;
    }

    // Strict Single-WebGL invariant: destroy previous before creating next!
    teardownActive();

    const mountHost = slideEl.querySelector('[data-stream-3d-host]');
    if (!mountHost) return;

    const mountToken = ++tokenSeq;
    slideEl.classList.remove('is-3d-live', 'is-3d-fallback');
    slideEl.classList.add('is-3d-mounting');

    const frame = document.createElement('iframe');
    frame.className = 'v3-stream-live-frame';
    frame.title = `${recipe.badgeLabel || '三维实景'}`;
    frame.allow = 'autoplay; fullscreen';
    frame.setAttribute('loading', 'eager');
    frame.setAttribute('tabindex', '-1');
    frame.dataset.streamEngine = recipe.engine || '3d';
    frame.dataset.streamSceneKey = recipe.key;
    frame.src = recipe.entryUrl;

    mountHost.replaceChildren(frame);

    const slot = {
      slideEl,
      storyId,
      recipe,
      upcomingRecipes: upcomingRecipes || [],
      frame,
      ready: false,
      mountToken,
      readyTimer: 0,
      pollTimer: 0,
    };
    activeSlot = slot;

    preloader?.setActiveScene(recipe.key, { ready: false, upcomingRecipes });
    onStateChange?.({ storyId, recipe, status: 'loading' });

    // Belt-and-suspenders readiness polling in case an embedded viewer finishes before posting
    slot.pollTimer = setInterval(() => {
      if (activeSlot !== slot || slot.ready || disposed) {
        clearInterval(slot.pollTimer);
        return;
      }
      try {
        const win = frame.contentWindow;
        if (recipe.engine === 'published-scene') {
          const state = win?.sceneViewer?.state();
          if (state?.ready) markReady(slot);
          return;
        }
        if (recipe.engine === 'mountain-expedition') {
          const st = win?.mountainAudit?.status?.();
          if (st && Number.isFinite(st.altM)) markReady(slot);
          return;
        }
        if (win?.webPreview?.ready) {
          markReady(slot);
          return;
        }
        if (typeof win?.villaStatus === 'function' && win.villaStatus()?.ready) {
          markReady(slot);
          return;
        }
        if (typeof win?.reefStatus === 'function') {
          const rs = win.reefStatus();
          if ((rs?.frameCount || 0) >= 2 && (rs?.gaussians?.residentDrawn || rs?.gaussians?.ready || rs?.gaussians?.visibleSplats > 12000 || rs?.time > 2)) {
            markReady(slot);
            return;
          }
        }
      } catch {}
    }, 240);

    scheduleStallWatchdog(slot);
  }

  return {
    focusSlide(slideEl, { storyId, recipe, upcomingRecipes = [], immediate = false } = {}) {
      if (disposed || activeSlot?.promoted) return;
      if (!slideEl || !recipe) {
        teardownActive();
        preloader?.setActiveScene(null, { ready: true, upcomingRecipes });
        return;
      }
      if (activeSlot && activeSlot.slideEl === slideEl && activeSlot.recipe?.key === recipe.key) {
        if (activeSlot.ready) {
          preloader?.markActiveReady(recipe.key, upcomingRecipes);
        }
        return;
      }

      // Immediately abort background prefetches & release outgoing WebGL slot
      preloader?.abortBackground();
      if (activeSlot && activeSlot.slideEl !== slideEl) {
        teardownActive();
      }
      clearPendingDwell();

      if (immediate) {
        mountImmediate(slideEl, storyId, recipe, upcomingRecipes);
      } else {
        pendingSlideEl = slideEl;
        slideEl.classList.add('is-3d-mounting');
        dwellTimer = setTimeout(() => {
          dwellTimer = 0;
          pendingSlideEl = null;
          mountImmediate(slideEl, storyId, recipe, upcomingRecipes);
        }, dwellMs);
      }
    },

    retryActive(upcomingRecipes = []) {
      if (!activeSlot || activeSlot.promoted) return;
      const { slideEl, storyId, recipe } = activeSlot;
      teardownActive();
      mountImmediate(slideEl, storyId, recipe, upcomingRecipes);
    },

    canPromote(storyId = null) {
      if (disposed || !activeSlot || !activeSlot.ready || activeSlot.promoted) return false;
      if (!activeSlot.frame?.isConnected || !activeSlot.recipe?.promotable) return false;
      if (storyId && activeSlot.storyId !== storyId) return false;
      return true;
    },

    promoteActiveToRoam() {
      if (!activeSlot || !activeSlot.ready || !activeSlot.frame?.isConnected || !activeSlot.recipe?.promotable) {
        return null;
      }
      activeSlot.promoted = true;
      preloader?.abortBackground();
      activeSlot.slideEl?.classList.add('is-roam-promoted');
      try {
        activeSlot.frame.contentWindow?.postMessage({ type: 'ml-stream-promote-roam', active: true }, location.origin);
      } catch {}
      return {
        frame: activeSlot.frame,
        slideEl: activeSlot.slideEl,
        recipe: activeSlot.recipe,
        storyId: activeSlot.storyId,
      };
    },

    demoteActiveFromRoam() {
      if (!activeSlot) return false;
      activeSlot.promoted = false;
      activeSlot.slideEl?.classList.remove('is-roam-promoted');
      try {
        activeSlot.frame?.contentWindow?.postMessage({ type: 'ml-stream-promote-roam', active: false }, location.origin);
      } catch {}
      if (activeSlot.ready && activeSlot.recipe?.key) {
        preloader?.markActiveReady(activeSlot.recipe.key, activeSlot.upcomingRecipes || []);
      }
      return true;
    },

    sendParallaxHandoff(px, py) {
      if (!activeSlot?.ready || !activeSlot.frame?.contentWindow) return false;
      if (Math.abs(px) < 0.5 && Math.abs(py) < 0.5) return false;
      try {
        activeSlot.frame.contentWindow.postMessage({ type: 'ml-stream-sync-parallax', px, py }, location.origin);
        return true;
      } catch {
        return false;
      }
    },

    sendOrbit(dx, dy) {
      if (!activeSlot?.ready || !activeSlot.frame?.contentWindow) return false;
      try {
        if (activeSlot.recipe.engine === 'published-scene') {
          return activeSlot.frame.contentWindow.sceneViewer?.look(dx, dy) || false;
        }
        activeSlot.frame.contentWindow.postMessage({ type: 'ml-stream-orbit', dx, dy }, location.origin);
        return true;
      } catch {
        return false;
      }
    },

    sendAnchor(anchor) {
      if (!activeSlot?.ready || !activeSlot.frame?.contentWindow || !anchor) return false;
      try {
        activeSlot.frame.contentWindow.postMessage({
          type: 'ml-stream-anchor',
          anchorId: anchor.id,
          pose: anchor.pose || null,
          viewIndex: Number.isFinite(anchor.viewIndex) ? anchor.viewIndex : null,
        }, location.origin);
        return true;
      } catch {
        return false;
      }
    },

    getActiveFrame() {
      return activeSlot?.ready ? activeSlot.frame : null;
    },

    getLiveSlotCount() {
      return activeSlot?.frame?.isConnected ? 1 : 0;
    },

    getActiveState() {
      if (!activeSlot) return null;
      return {
        storyId: activeSlot.storyId,
        sceneKey: activeSlot.recipe?.key || null,
        ready: activeSlot.ready,
        promoted: Boolean(activeSlot.promoted),
      };
    },

    teardownAll() {
      if (activeSlot?.promoted) {
        activeSlot.slideEl?.classList.remove('is-roam-promoted');
        activeSlot.promoted = false;
      }
      teardownActive();
      preloader?.abortBackground();
    },

    destroy() {
      disposed = true;
      if (activeSlot?.promoted) {
        activeSlot.slideEl?.classList.remove('is-roam-promoted');
        activeSlot.promoted = false;
      }
      teardownActive();
      if (typeof window !== 'undefined') {
        window.removeEventListener('message', handleWindowMessage);
      }
    },
  };
}
