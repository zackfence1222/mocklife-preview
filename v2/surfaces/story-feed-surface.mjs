import { createDisposableScope } from '../core/disposable.mjs';
import { icon, esc } from '../design-system/icons.mjs';
import { showToast } from '../design-system/lightbox.mjs';
import {
  getThemeMode,
  toggleThemeMode,
  sampleSceneScrimRgb,
  renderProgressiveVeil,
  renderNakedTabRail,
  renderLiquidPill,
} from '../design-system/v3/v3-primitives.mjs';
import {
  getSceneReadiness,
  getSceneReadinessForPlace,
  loadSceneReadinessIndex,
} from '../destinations/scene-readiness.mjs';
import {
  STREAM_3D_ORDER,
  resolveStream3DRecipe as resolveLegacyStream3DRecipe,
} from '../core/spatial-stream-engine.mjs';
import { renderMiniGlobeSvg } from './mini-globe.mjs';
import { createSharpFeedViewer } from '../core/sharp-stage.mjs';
import { getSharpPosterURL } from '../core/photo-space-assets.mjs';
import { createSpatialPhotoStageManager, resolveSpatialPhotoRecipe } from '../core/spatial-photo-stage.mjs';
import { openStoryNoteDetail, openCreatorDrawer, buildPoseShareUrl } from './story-note-detail.mjs';
import { MOUNTAIN_EXPEDITIONS_LIST } from '../registries/mountain-expeditions-registry.mjs';
import { comparisons as ALL_COMPARISONS } from '../../field-atlas/media/comparisons.mjs';
import { pilgrimagePairs } from '../../field-atlas/media/pilgrimage-pairs.mjs';

const PILGRIMAGE_STREAM_META = Object.freeze([
  {
    placeId: 'jp-kamakura-crossing',
    eyebrow: '灌篮高手 · 圣地巡礼',
    displayTitle: '镰仓高校前道口',
    displaySubtitle: '江之电绿皮列车驶过湘南海平线的经典一瞬',
    focalPoint: '48% 50%',
    scrimRgb: '12, 18, 24',
  },
  {
    placeId: 'jp-suga-shrine',
    eyebrow: '你的名字。· 圣地巡礼',
    displayTitle: '须贺神社男坂石阶',
    displaySubtitle: '四谷红色栏杆尽头 · 暮色里回望东京天际线',
    focalPoint: '46% 52%',
    scrimRgb: '20, 15, 16',
  },
  {
    placeId: 'jp-shimokitazawa-shelter',
    eyebrow: '孤独摇滚！· 圣地巡礼',
    displayTitle: '下北泽 SHELTER',
    displaySubtitle: '通往地下 Livehouse 的狭窄铁阶与摇滚涂鸦墙',
    focalPoint: '50% 50%',
    scrimRgb: '16, 14, 18',
  },
  {
    placeId: 'hida-furukawa-station',
    eyebrow: '你的名字。· 圣地巡礼',
    displayTitle: '飞驒古川跨线天桥',
    displaySubtitle: '高山本线双站台 · 远山晨雾与木窗铁轨交汇',
    focalPoint: '50% 50%',
    scrimRgb: '14, 18, 20',
  },
  {
    placeId: 'jp-chichibu-bridge',
    eyebrow: '未闻花名 · 圣地巡礼',
    displayTitle: '秩父荒川旧桥',
    displaySubtitle: '穿过混凝土拱桥栏杆 · 盛夏午后吹过河谷的风',
    focalPoint: '62% 50%',
    scrimRgb: '12, 18, 16',
  },
  {
    placeId: 'jp-koan-camp',
    eyebrow: '摇曳露营△ · 圣地巡礼',
    displayTitle: '本栖湖浩庵营地',
    displaySubtitle: '千元纸币同款视角 · 拂晓平湖映出逆富士',
    focalPoint: '56% 48%',
    scrimRgb: '10, 16, 22',
  },
]);

const PILGRIMAGE_META_BY_PLACE = new Map(PILGRIMAGE_STREAM_META.map((m) => [m.placeId, m]));

// Homepage visual quality gate: exclude low-poly 3D previews (Swan Island / Inspiration Point)
// and sub-600px low-res thumbnails until replaced with high-definition photography or >=85pt 3D.
const HOMEPAGE_QUALITY_GATED_IDS = new Set([
  'paris-rouelle-train',
  'anacapa-frenchys-cove',
  'paris-airport-on-paper',
  'a-dragon-drain',
  'a-summer-hours',
  'b-lofoten-stockfish',
  'a-rope',
  'a-thunder-gate',
  'a-folding-paintings',
  'a-gate-crescent',
  'b-praslin-coco-de-mer',
  'a-lunar-stone',
  'a-totem-family',
  'a-bridge-street',
  'a-shade',
  'b-huanchaco-reed-boats',
  'a-home-win',
  'a-lighthouse-lens',
  'b-fernandina-cormorant',
  'a-two-rivers',
  'a-draw-sheet',
  'a-correr-wing',
  'b-taveuni-flower-lake',
  'b-palau-moorish-idol',
  'b-iguazu-swift-return',
  'b-hermosa-turtle-tracks',
  'c-ice-bowl',
  'b-lobos-cactus-stems',
  'a-bridge-rooster',
]);

const FLAGSHIP_3D_PORTALS = Object.freeze([
  {
    placeId: 'soneva-jani-water-villa',
    expId: 'tabuhan-dive',
    name: '马尔代夫水屋',
    sub: '玻璃地板 · 出海潜礁',
    cover: './scene-visits/covers/r03-water-villa.webp',
  },
  {
    placeId: 'rome-colosseum',
    expId: 'landmark-rome',
    name: '罗马斗兽场',
    sub: '石券侧廊 · 日光流转',
    cover: './scene-visits/covers/rome-colosseum.webp',
  },
  {
    placeId: 'everest',
    expId: 'everest-south-col',
    name: '珠穆朗玛峰',
    sub: '南坡攀登 · 粉雪速降与翼伞',
    cover: './assets/photography/everest-card.webp',
  },
  ...MOUNTAIN_EXPEDITIONS_LIST.map((m) => ({
    placeId: m.placeId,
    expId: m.experiences.climb,
    name: m.name,
    sub: m.feedBanner.sub,
    cover: m.coverUrl,
  })),
  {
    placeId: 'berlin-brandenburg-gate',
    expId: 'landmark-berlin',
    name: '勃兰登堡门',
    sub: '六柱门洞 · 蓝调天光',
    cover: './scene-visits/covers/berlin-brandenburg-gate.webp',
  },
]);

function splitCardTitle(story) {
  const raw = String(story?.title || '').trim();
  const idx = raw.indexOf('：');
  if (idx > 0 && idx <= 18 && raw.length - idx > 6) {
    return { kicker: raw.slice(0, idx), headline: raw.slice(idx + 1).trim() };
  }
  return { kicker: '', headline: raw };
}

const BLOCKED_LOW_QUALITY_VIDEO_PATTERNS = [
  '/story-issue/paris.mp4',
  '/story-issue/island-strait.mp4',
  '/story-issue/paris-airport.mp4',
  '/field-edition/crissy.mp4',
  '/field-edition/holei.mp4',
];

function getPlayableVideoUrl(story) {
  const url = story?.videoUrl ? String(story.videoUrl) : '';
  if (!url) return null;
  if (BLOCKED_LOW_QUALITY_VIDEO_PATTERNS.some((pat) => url.includes(pat))) return null;
  return url;
}

function getDisplayAspectBucket(story) {
  if (getPlayableVideoUrl(story)) return story.aspectBucket || '3:4';
  const imgMedia = Array.isArray(story?.media) ? story.media.find((m) => m?.kind === 'image' && m.aspectBucket) : null;
  return imgMedia?.aspectBucket || story?.aspectBucket || '4:3';
}

function hasImageComparison(placeId) {
  const list = placeId ? ALL_COMPARISONS[placeId] : null;
  return Boolean(Array.isArray(list) && list.some((c) => c?.work?.type === 'image' && c?.work?.src && (c?.real?.src || c?.real?.url)));
}

const DESIRE_LANES = [
  '推荐',
  '可钻入 3D',
  '电影巡礼',
  '二次元巡礼',
  '古迹与博物馆',
  '运动圣地',
  '山海与城市',
];

const QUICK_SEARCH_TAGS = ['爱乐之城', '海贼王', '秒速五厘米', '末日种子库', '圣诞老人村', '马特洪峰', '滑雪', '潜水'];
const AVATAR_TONES = ['#6d7f74', '#8b6f5c', '#5b6f86', '#7d687b', '#6c7560', '#8c6b5d'];
const RATIO_WEIGHT = { '3:4': 1.33, '1:1': 1.0, '4:3': 0.75, '16:10': 0.625 };

function pickAvatarTone(seed = '') {
  let hash = 0;
  const s = String(seed || 'ml');
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

function viewToggleGlyphSvg(isLive) {
  return icon(isLive ? 'viewColumns' : 'viewSingle', 18);
}

function themeGlyphSvg(isNocturne) {
  return icon(isNocturne ? 'sun' : 'moon', 18);
}

function ratioClassFor(bucket) {
  if (bucket === '3:4') return 'is-3x4';
  if (bucket === '1:1') return 'is-1x1';
  if (bucket === '16:10') return 'is-16x10';
  return 'is-4x3';
}

function escSel(id) {
  return typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(String(id)) : String(id);
}

function getColumnCount(viewportWidth) {
  if (viewportWidth >= 1280) return 5;
  if (viewportWidth >= 1000) return 4;
  if (viewportWidth >= 720) return 3;
  return 2;
}

export function mountStoryFeedSurface(host, {
  destinationRegistry = null,
  storyRegistry,
  storage,
  initialStoryId = null,
  initialReaderOpen = false,
  initialReaderScrollTop = 0,
  initialReaderBackLabel = '返回',
  initialFeedMode = 'live',
  onFeedModeChange,
  onActiveStoryChange,
  onReaderRouteChange,
  onOpenPlaceOnGlobe,
  onEnterScene,
} = {}) {
  const scope = createDisposableScope();
  const root = document.createElement('section');
  root.className = 'ml-story-surface v3-feed-surface';
  root.setAttribute('aria-label', '寰行探索社区');

  let feedMode = ['discover', 'live', 'saved'].includes(initialFeedMode) ? initialFeedMode : 'live';
  let activeLane = '推荐';
  let searchQuery = '';
  let activeTag = '';
  let searchOpen = false;
  let activeStoryId = initialStoryId || null;
  let currentReaderBackLabel = initialReaderBackLabel || '返回';
  let deferInitialLive3D = Boolean(initialStoryId && initialReaderOpen);
  let noteDetailCtrl = null;
  let inlineDrawerCtrl = null;
  let currentOpenStoryId = null;
  let savedScrollTop = 0;
  let colCount = getColumnCount(typeof window !== 'undefined' ? window.innerWidth : 390);
  let suppressClickUntil = 0;
  let streamObserver = null;
  let videoObserver = null;
  let streamNoteMap = new Map();
  let streamSlideOrder = [];
  let activeStreamIdx = 0;
  let disposed = false;
  const sharpViewer = createSharpFeedViewer();
  const spatialPhotoManager = createSpatialPhotoStageManager();
  const portraitComparison = window.matchMedia('(max-width: 719px) and (orientation: portrait)');

  function isConstrainedDevice() {
    if (typeof navigator === 'undefined') return false;
    if (navigator.connection?.saveData) return true;
    const mem = Number(navigator.deviceMemory);
    return Number.isFinite(mem) && mem > 0 && mem <= 2;
  }

  function clearActiveSpatialViewers() {
    sharpViewer.clear();
    spatialPhotoManager.teardownAll();
  }

  function formatStreamPlaceLabel(recipe, story = null) {
    const raw = String(recipe?.badgeLabel || '').trim();
    const cleaned = raw.replace(/\s*·\s*实时\s*3D(?:GS)?$/i, '').trim();
    if (cleaned) return cleaned;
    return story?.placeName || '三维现场';
  }

  function resolveStream3DRecipe(story) {
    const place = destinationRegistry?.getById(story?.placeId);
    const experience = place?.primaryExperience;
    if (!experience || experience.driver === 'sharp-photo') return null;
    const legacy = resolveLegacyStream3DRecipe(story);
    if (experience?.driver !== 'published-scene' || story.streamRecipeKey === 'tabuhan-reef'
      || experience.librarySceneId === 'tabuhan') return legacy;
    if (legacy) return legacy;
    const rawBadge = String(place.area || place.countryName || '').trim();
    const displayTitle = String(place.shortName || place.name || '').trim();
    const badgeLabel = (rawBadge && rawBadge !== displayTitle) ? rawBadge : (place.countryName || '三维现场');
    return {
      badgeLabel,
      displayTitle,
      displaySubtitle: place.teaser || (place.regionLabel ? `${place.regionLabel} · 可漫游 3D 现场` : '可漫游三维实景现场'),
    };
  }

  function getStoryReadiness(story) {
    if (!story) return { ready: false, show3DBadge: false, includeInLiveFeed: false, statusLabel: '3D 制作中' };
    const place = destinationRegistry?.getById(story.placeId);
    if (!place?.has3DScene) return { ready: false, show3DBadge: false, includeInLiveFeed: false, statusLabel: '' };
    if (story.streamRecipeKey || (story.placeId && String(story.placeId).startsWith('ugc-'))) {
      return { ready: true, show3DBadge: true, isFull3DScene: true, includeInLiveFeed: true, statusLabel: '3D 现场' };
    }
    if (story.sourceKind === 'user-published' && story.fieldVisit) {
      return { ready: true, show3DBadge: true, isFull3DScene: true, includeInLiveFeed: true, statusLabel: '3D 现场' };
    }
    const expId = story.spatialPortal?.experienceId || story.primaryExperienceId || '';
    const placeId = story.placeId || '';
    const expRec = expId ? getSceneReadiness(expId) : null;
    const placeRec = placeId ? getSceneReadinessForPlace(placeId) : null;
    const rec = (expRec && (expRec.isProtectedFlagship || expRec.sceneId || expRec.ready))
      ? expRec
      : (placeRec || expRec);
    if (rec) return rec;
    return {
      ready: false,
      show3DBadge: false,
      includeInLiveFeed: false,
      statusLabel: story.has3DScene ? '3D 制作中' : '',
    };
  }

  function fullSceneFor(story) {
    const place = destinationRegistry?.getById(story?.placeId);
    const experiences = place?.experiences.filter(experience => experience.driver !== 'sharp-photo') || [];
    if (!experiences.length) return null;
    const matched = experiences.find(experience => experience.id === story.primaryExperienceId) || experiences[0];
    if (!matched) return null;
    const readiness = getSceneReadiness(matched.id);
    if (readiness && readiness.ready === false && !story.streamRecipeKey && !String(story.placeId || '').startsWith('ugc-')) {
      return null;
    }
    return matched;
  }

  function sharpPairFor(story, comparison) {
    const pair = destinationRegistry?.getById(story?.placeId)?.sharpComparison;
    if (!pair || !comparison || pair.anchorId !== comparison.anchorId) return null;
    for (const side of ['work', 'real']) {
      if (pair[side].landscape.sourcePhoto !== comparison[side].src?.replace(/^\.\//, '') ||
          pair[side].portrait?.sourcePhoto !== comparison[side].portraitSrc?.replace(/^\.\//, '')) return null;
    }
    return pair;
  }

  function activateDepthBowlFallback(slide, story) {
    if (!slide || disposed || slide.dataset.slideKind === 'pilgrimage') return;
    const recipe = resolveSpatialPhotoRecipe(story);
    if (!recipe) return;
    const posterImg = slide.querySelector('.v3-stream-column img');
    const colorUrl = posterImg?.getAttribute('src')
      || posterImg?.dataset?.lazySrc
      || story?.frames?.[0]?.url
      || story?.media?.[0]?.posterUrl
      || '';
    if (!colorUrl) return;
    spatialPhotoManager.focusSlide(slide, {
      storyId: slide.dataset.storyId,
      colorUrl,
      recipe,
    });
  }

  function showSharp(slide) {
    spatialPhotoManager.teardownAll();
    const story = lookupStory(slide?.dataset.storyId);
    const place = destinationRegistry?.getById(story?.placeId);
    const pair = slide?.hasAttribute('data-pair-splats') && place?.sharpComparison;
    const asset = slide?.hasAttribute('data-photo-splats') && place?.sharpAsset;
    const constrained = isConstrainedDevice();
    if (!constrained && pair) {
      const usePortrait = portraitComparison.matches && pair?.work?.portrait && pair?.real?.portrait;
      sharpViewer.show(slide, { pair, orientation: usePortrait ? 'portrait' : 'landscape' });
      return;
    }
    if (!constrained && asset) {
      sharpViewer.show(slide, {
        asset,
        onError: () => activateDepthBowlFallback(slide, story),
      });
      return;
    }
    sharpViewer.clear();
    activateDepthBowlFallback(slide, story);
  }

  function is3DReady(story) {
    if (!fullSceneFor(story)) return false;
    const r = getStoryReadiness(story);
    return Boolean(r.ready && r.show3DBadge);
  }

  function getAllNotes() {
    return typeof storyRegistry.getV3FeedNotes === 'function'
      ? storyRegistry.getV3FeedNotes(storage)
      : storyRegistry.getAll();
  }

  function isHomepageQualified(story) {
    if (!story) return false;
    if (story.sourceKind === 'user-published') return true;
    return !HOMEPAGE_QUALITY_GATED_IDS.has(story.id);
  }

  const COMBINED_NATURE_CITY_LANES = new Set(['山海与城市', '看海与潜游', '街巷与烟火', '山野与光影', '城市奇遇']);

  function getFilteredDiscoverNotes() {
    const all = getAllNotes();
    const q = searchQuery.trim().toLowerCase();
    const tagLower = activeTag.trim().toLowerCase();
    return all.filter((s) => {
      if (!isHomepageQualified(s)) return false;
      if (activeLane === '可钻入 3D' && !is3DReady(s)) return false;
      if (activeLane === '山海与城市') {
        if (!COMBINED_NATURE_CITY_LANES.has(s.vibeLane)) return false;
      } else if (activeLane !== '推荐' && activeLane !== '可钻入 3D' && s.vibeLane !== activeLane) {
        return false;
      }
      if (tagLower) {
        const hasTag = (s.tags || []).some((t) => String(t).toLowerCase() === tagLower)
          || (s.searchBlob || '').includes(tagLower);
        if (!hasTag) return false;
      }
      if (q && !(s.searchBlob || '').includes(q)) return false;
      return true;
    });
  }

  function buildTabuhanReefSlide(place) {
    return {
      id: 'stream-tabuhan-reef-3dgs',
      placeId: place.id,
      placeName: place.name,
      countryName: place.countryName,
      region: place.region,
      lat: place.lat,
      lon: place.lon,
      primaryExperienceId: place.primaryExperience.id,
      primaryExperienceLabel: '进入珊瑚礁自由潜游',
      streamRecipeKey: 'tabuhan-reef',
      has3DScene: true,
      title: 'Tabuhan 珊瑚礁：在巴厘海看阳光穿过水面',
      dek: '水下 3D 高斯重建珊瑚群落，阳光透过海浪落成流动光网，拖动画面即可环视海底。',
      voiceNote: '在印度尼西亚 Tabuhan 礁区，阳光穿过海面照亮珊瑚和游鱼。可拖动环视海底，或进入场景自由潜游。',
      authorId: 'mocklife-field',
      authorName: 'MockLife',
      authorBio: '用实时三维重建与实拍记录地球上的每一处光影角落',
      tags: ['3DGS 珊瑚礁', '印度尼西亚', '自由潜'],
      frames: [{ url: place.hero.url, position: '50% 48%' }],
      spatialPortal: { experienceId: place.primaryExperience.id, ctaLabel: '进入 3D 现场' },
    };
  }

  function buildFallbackTabuhanReefSlide(baseVillaStory) {
    return {
      ...(baseVillaStory || {}),
      id: 'stream-tabuhan-reef-3dgs',
      sourceStoryId: baseVillaStory?.id || 'soneva-villa-to-reef',
      placeId: 'soneva-jani-water-villa',
      placeName: '马尔代夫 · Tabuhan 珊瑚礁',
      countryName: '马尔代夫',
      region: 'asia',
      lat: 5.72,
      lon: 73.414,
      primaryExperienceId: 'tabuhan-dive',
      primaryExperienceLabel: '进入珊瑚礁自由潜游',
      streamRecipeKey: 'tabuhan-reef',
      has3DScene: true,
      title: 'Tabuhan 珊瑚礁：潜入 -8.5 米阳光焦散与热带鱼群',
      dek: '水下 3D 高斯重建珊瑚群落，阳光透过海浪落成流动光网，拖动画面即可环视海底。',
      voiceNote: '从诺努环礁水屋乘船驶向外礁，潜下 8.5 米的清澈水体。实测 3D 高斯重建的珊瑚礁群与游鱼在丁达尔光束中穿梭，可原地拖动环视海底，或点右下角步入完整潜游现场。',
      authorId: baseVillaStory?.authorId || 'mocklife-field',
      authorName: baseVillaStory?.authorName || '寰行海洋测绘组',
      authorBio: '用实时三维重建与实拍记录地球上的每一处光影角落',
      tags: ['3DGS 珊瑚礁', '马尔代夫', '自由潜'],
      frames: [{ url: './scene-visits/covers/tabuhan-reef.webp', position: '50% 48%' }],
      fieldVisit: { chapter: 'reef' },
      spatialPortal: { experienceId: 'tabuhan-dive', ctaLabel: '进入 3D 现场' },
    };
  }

  function buildUgcStreamSlides() {
    if (!destinationRegistry?.getAll) return [];
    const ugcPlaces = destinationRegistry.getAll().filter((p) => String(p.id).startsWith('ugc-'));
    return ugcPlaces.map((p) => ({
      id: `stream-${p.id}`,
      placeId: p.id,
      placeName: p.shortName || p.name,
      countryName: p.countryName || '',
      region: p.region || 'asia',
      lat: p.lat,
      lon: p.lon,
      primaryExperienceId: p.primaryExperience?.id || `${p.id}-roam`,
      primaryExperienceLabel: '进入 3D 现场',
      has3DScene: true,
      title: `${p.name} · 社区共创三维现场`,
      dek: p.teaser || p.description || '由寰行创作者上传实拍并经审核发布的实时 3D 空间。',
      voiceNote: p.description || p.teaser || '',
      authorId: 'ugc-creator',
      authorName: '共创世界作者',
      authorBio: '参与寰行地球 3D 世界共创计划',
      tags: ['社区共创', '实时 3D'],
      frames: [{ url: p.hero?.url || './scene-visits/covers/rome-colosseum.webp', position: p.hero?.position || '50% 46%' }],
      spatialPortal: {
        experienceId: p.primaryExperience?.id || `${p.id}-roam`,
        entryUrl: p.primaryExperience?.entryUrl || '',
        ctaLabel: '进入 3D 现场',
      },
    }));
  }

  function getLiveStreamNotes() {
    const all = getAllNotes().filter(isHomepageQualified);
    const byPlace = new Map();
    const byId = new Map();
    for (const s of all) {
      if (s.id && !byId.has(s.id)) byId.set(s.id, s);
      if (s.placeId && !byPlace.has(s.placeId)) byPlace.set(s.placeId, s);
    }

    const ordered3D = [];
    const seenIds = new Set();
    for (const recipeKey of STREAM_3D_ORDER) {
      if (recipeKey === 'tabuhan-reef') {
        const place = destinationRegistry?.getById('tabuhan');
        const reefSlide = place?.primaryExperience
          ? buildTabuhanReefSlide(place)
          : (destinationRegistry?.getById('soneva-jani-water-villa')?.has3DScene
            ? buildFallbackTabuhanReefSlide(byPlace.get('soneva-jani-water-villa'))
            : null);
        if (reefSlide) {
          ordered3D.push(reefSlide);
          seenIds.add(reefSlide.id);
        }
        continue;
      }
      const match = byPlace.get(recipeKey);
      if (match && !seenIds.has(match.id)) {
        ordered3D.push({ ...match, streamRecipeKey: recipeKey });
        seenIds.add(match.id);
      }
    }

    for (const ugcSlide of buildUgcStreamSlides()) {
      if (!seenIds.has(ugcSlide.id)) {
        ordered3D.push(ugcSlide);
        seenIds.add(ugcSlide.id);
      }
    }

    // Also promote any newly mounted walkable 3D scenes from /scene-library/ right after flagship 3D slides,
    // prioritizing photoreal 3DGS/photogrammetry scenes before rougher blockout scenes.
    const PUBLISHED_3D_RANK = new Map([
      ['poland-jastrzebia-gora', -5],
      ['sf-coit-tower', -4],
      ['nz-hobbiton-matamata', -3],
      ['shenzhen-skyline', -2],
      ['los-angeles-basin', -1],
      ['abbey-road-crossing', 0],
      ['nanchang', 1],
      ['ludlow', 2],
      ['fish-quay', 3],
      ['enger', 4],
      ['windberg', 5],
      ['bryga', 80],
      ['nanjing-east-road', 90],
    ]);
    const allEarthForPublished = [...(destinationRegistry?.getAll?.() || [])]
      .filter((p) => p?.id && !String(p.id).startsWith('ugc-') && (
        p.primaryExperience?.driver === 'published-scene' ||
        (p.primaryExperience?.driver === 'autonomous-scene' && !PILGRIMAGE_META_BY_PLACE.has(p.id))
      ))
      .sort((a, b) => (PUBLISHED_3D_RANK.get(a.id) ?? 40) - (PUBLISHED_3D_RANK.get(b.id) ?? 40));
    const covered3DPlaceIds = new Set(ordered3D.map((s) => s.placeId).filter(Boolean));
    for (const p of allEarthForPublished) {
      if (covered3DPlaceIds.has(p.id)) continue;
      const existing = byPlace.get(p.id);
      if (existing && !seenIds.has(existing.id)) {
        ordered3D.push(existing);
        seenIds.add(existing.id);
        covered3DPlaceIds.add(p.id);
      } else {
        const synthId = `scene-lib-${p.id}`;
        if (seenIds.has(synthId)) continue;
        const heroUrl = p.hero?.url || p.hero?.thumb || './assets/photography/everest-card.webp';
        ordered3D.push({
          id: synthId,
          placeId: p.id,
          placeName: p.shortName || p.name,
          countryName: p.countryName || '',
          region: p.region || 'asia',
          category: p.category || 'city',
          lat: p.lat,
          lon: p.lon,
          has3DScene: true,
          primaryExperienceId: p.primaryExperience.id,
          primaryExperienceLabel: p.primaryExperience.entryLabel || '进入 3D 现场',
          title: p.shortName || p.name,
          dek: p.teaser || p.area || '可漫游三维实景现场',
          voiceNote: p.description || p.teaser || '走进真实三维空间，自由环视与漫步。',
          authorId: 'mocklife-field',
          authorName: 'MockLife',
          authorBio: '用实时三维重建与实拍记录地球上的每一处光影角落',
          tags: ['3D 现场', p.countryName || '真实坐标'].filter(Boolean),
          frames: [{ url: heroUrl, position: p.hero?.position || '50% 48%' }],
          focalPoint: p.hero?.position || '50% 48%',
          spatialPortal: { experienceId: p.primaryExperience.id, ctaLabel: '进入 3D 现场' },
        });
        seenIds.add(synthId);
        covered3DPlaceIds.add(p.id);
      }
    }

    // Tier 2: Iconic Anime & Film Pilgrimage Comparison Stages (full-bleed diptych <-> curtain scrub)
    const pilgrimageSlides = [];
    for (const meta of PILGRIMAGE_STREAM_META) {
      const compRow = ALL_COMPARISONS[meta.placeId]?.[0];
      const match = byPlace.get(meta.placeId);
      if (match && compRow?.work?.src && compRow?.real?.src && !seenIds.has(match.id)) {
        pilgrimageSlides.push(match);
        seenIds.add(match.id);
      }
    }

    // Remaining places use photo or comparison covers.
    const coveredPlaceIds = new Set();
    for (const s of [...ordered3D, ...pilgrimageSlides]) {
      if (s?.placeId) coveredPlaceIds.add(s.placeId);
    }
    const allStoriesByPlace = new Map();
    for (const s of getAllNotes()) {
      if (s?.placeId && !allStoriesByPlace.has(s.placeId)) allStoriesByPlace.set(s.placeId, s);
    }
    const worldAtlasSlides = [];
    const allEarthPlaces = destinationRegistry?.getAll?.() || [];
    for (const p of allEarthPlaces) {
      if (!p?.id || coveredPlaceIds.has(p.id) || String(p.id).startsWith('ugc-')) continue;
      const existing = allStoriesByPlace.get(p.id);
      if (existing && !seenIds.has(existing.id)) {
        const heroUrl = p.hero?.url || p.hero?.thumb || existing.frames?.[0]?.url || './assets/photography/everest-card.webp';
        const heroPos = p.hero?.position || existing.focalPoint || '50% 46%';
        const extraFrames = (existing.frames || []).filter((f) => f?.url && f.url !== heroUrl);
        const normalized = {
          ...existing,
          coverUrl: heroUrl,
          focalPoint: heroPos,
          frames: [{ url: heroUrl, position: heroPos, alt: p.shortName || p.name }, ...extraFrames],
        };
        worldAtlasSlides.push(normalized);
        seenIds.add(normalized.id);
        coveredPlaceIds.add(p.id);
      } else {
        const synthId = `place-stream-${p.id}`;
        if (seenIds.has(synthId)) continue;
        const heroUrl = p.hero?.url || p.hero?.thumb || './assets/photography/everest-card.webp';
        worldAtlasSlides.push({
          id: synthId,
          placeId: p.id,
          placeName: p.shortName || p.name,
          countryName: p.countryName || '',
          region: p.region || 'asia',
          category: p.category || 'culture',
          lat: p.lat,
          lon: p.lon,
          has3DScene: Boolean(p.has3DScene),
          primaryExperienceId: p.primaryExperience?.id || '',
          primaryExperienceLabel: p.has3DScene ? '进入 3D 现场' : '在地球上查看',
          title: p.shortName || p.name,
          dek: p.teaser || p.description || '',
          voiceNote: p.description || p.teaser || '站在真实坐标的立体空间里感受这一处风物与尺度。',
          authorId: 'mocklife-atlas',
          authorName: '寰行风物志',
          authorBio: '寰行地球真实坐标田野档案',
          tags: [p.categoryLabel || '真实坐标'].filter(Boolean),
          frames: [{ url: heroUrl, position: p.hero?.position || '50% 46%' }],
          focalPoint: p.hero?.position || '50% 46%',
        });
        seenIds.add(synthId);
        coveredPlaceIds.add(p.id);
      }
    }

    const merged = [...ordered3D, ...pilgrimageSlides, ...worldAtlasSlides];
    streamNoteMap = new Map(merged.map((s) => [s.id, s]));
    return merged;
  }

  function lookupStory(storyId) {
    if (!storyId) return null;
    return streamNoteMap.get(storyId) || storyRegistry.getById(storyId, storage) || null;
  }

  root.innerHTML = `
    <header class="v3-feed-topbar" data-v3-topbar>
      <div class="v3-feed-topbar-inner">
        <div class="v3-topbar-brand-group">
          <span class="v3-brand-wordmark" aria-label="寰行 MockLife">寰行</span>
        </div>
        <div class="v3-feed-top-actions">
          <button type="button" class="v3-topbar-return-live" data-action="go-live" data-return-live hidden>
            ${icon('back', 14)}
            <span>返回沉浸流</span>
          </button>
          <span class="v3-stream-index-readout" data-stream-counter aria-live="polite" hidden>01 / 21</span>
        </div>
      </div>
    </header>
    <div class="v3-feed-scroll" data-v3-feed-scroll data-feed-body></div>
    <div class="v3-live-stream" data-v3-live-stream data-v3-scene-stream hidden></div>
  `;

  const feedBody = root.querySelector('[data-feed-body]');
  const liveStreamEl = root.querySelector('[data-v3-live-stream]');
  const streamCounterEl = root.querySelector('[data-stream-counter]');
  const returnLiveBtn = root.querySelector('[data-return-live]');

  function syncVideoAttributes(container) {
    for (const vid of container.querySelectorAll('video[data-story-video]')) {
      vid.muted = true;
      vid.defaultMuted = true;
      vid.volume = 0;
      vid.loop = true;
      vid.playsInline = true;
      vid.setAttribute('playsinline', '');
      vid.setAttribute('webkit-playsinline', '');
      vid.setAttribute('x5-video-player-type', 'h5');
      if (feedMode === 'discover') {
        vid.play().catch(() => {});
      }
    }
  }

  function observeDiscoverVideos() {
    videoObserver?.disconnect();
    const vids = [...feedBody.querySelectorAll('video[data-story-video]')];
    if (!vids.length || typeof IntersectionObserver === 'undefined') return;
    videoObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const vid = entry.target;
        vid.muted = true;
        vid.volume = 0;
        if (entry.isIntersecting) vid.play().catch(() => {});
        else if (!vid.paused) vid.pause();
      }
    }, { root: feedBody, threshold: 0.15 });
    for (const v of vids) videoObserver.observe(v);
  }

  function renderFlagship3DStripHtml() {
    if (activeLane !== '推荐' || searchQuery.trim() || activeTag) return '';
    return `
      <section class="v3-flagship-portal-strip" aria-label="即刻进入 3D 现场">
        <div class="v3-flagship-strip-head">
          <span><span class="v3-portal-dot"></span>即刻进入 3D 现场</span>
          <small>一键走入实景漫游</small>
        </div>
        <div class="v3-flagship-strip-rail">
          ${FLAGSHIP_3D_PORTALS.map((fp) => `
            <button type="button" class="v3-flagship-portal-card" data-action="enter-3d" data-direct-place-id="${esc(fp.placeId)}" data-direct-exp-id="${esc(fp.expId)}" data-direct-cover="${esc(fp.cover)}" aria-label="进入 ${esc(fp.name)} 3D 现场">
              <img src="${esc(fp.cover)}" alt="${esc(fp.name)}" loading="eager" decoding="async">
              <div class="v3-flagship-portal-scrim">
                <span class="v3-flagship-portal-pill">◎ 进入 3D</span>
                <div class="v3-flagship-portal-text">
                  <strong>${esc(fp.name)}</strong>
                  <small>${esc(fp.sub)}</small>
                </div>
              </div>
            </button>
          `).join('')}
        </div>
      </section>
    `;
  }

  function renderCardHtml(story, { spotlight = false, likedSet }) {
    const leadUrl = story.frames?.[0]?.url || story.media?.[0]?.posterUrl || './assets/photography/everest-card.webp';
    const focalPoint = story.focalPoint || story.frames?.[0]?.position || '50% 44%';
    const ready3D = is3DReady(story);
    const hasCompare = !ready3D && hasImageComparison(story.placeId);
    const isInteractiveSpatial = ready3D || hasCompare;
    const playableVideo = getPlayableVideoUrl(story);
    const hasVideo = Boolean(playableVideo) && !spotlight;
    const isLiked = likedSet.has(story.id);
    const initial = (story.authorName || '寰').slice(0, 1);
    const tone = pickAvatarTone(story.authorId || story.authorName);
    const ratioCls = spotlight ? 'is-16x10' : ratioClassFor(getDisplayAspectBucket(story));
    const excerpt = spotlight ? String(story.voiceNote || story.dek || '').trim() : '';
    const eyebrow = spotlight ? (ready3D ? '◎ 可钻入 3D 现场' : (hasCompare ? '⇄ 实景 × 原画对照' : (story.placeName || story.vibeLane || '编辑精选'))) : '';
    const { kicker, headline } = spotlight ? { kicker: '', headline: story.title } : splitCardTitle(story);

    return `
      <article class="v3-spatial-portal-card v3-feed-card ${spotlight ? 'v3-card-spotlight' : ''} ${isInteractiveSpatial ? 'is-l1-window' : ''}" data-v3-feed-card="${esc(story.id)}" data-story-id="${esc(story.id)}" data-place-id="${esc(story.placeId)}" data-has-3d="${ready3D ? 'true' : 'false'}" ${isInteractiveSpatial ? 'data-l1-parallax' : ''}>
        <div class="v3-spatial-portal-media v3-card-media ${ratioCls}">
          ${hasVideo ? `
            <video data-story-video src="${esc(playableVideo)}" ${leadUrl ? `poster="${esc(leadUrl)}"` : ''} muted playsinline webkit-playsinline x5-video-player-type="h5" loop autoplay preload="auto" style="object-position:${esc(focalPoint)}"></video>
          ` : `
            <img src="${esc(leadUrl)}" alt="${esc(story.title)}" loading="lazy" decoding="async" style="object-position:${esc(focalPoint)}">
          `}
          ${ready3D ? `
            <button type="button" class="v3-card-3d-badge" data-action="enter-3d" data-v3-express-3d data-place-id="${esc(story.placeId)}" aria-label="直达 ${esc(story.placeName)} 3D 现场">
              <span class="v3-card-3d-chip"><span class="v3-chip-amber" aria-hidden="true">◎</span><span>3D</span></span>
            </button>
          ` : hasCompare ? `
            <span class="v3-card-l1-badge" aria-label="可拖动原画与实景对照">⇄ 对照</span>
          ` : ''}
        </div>
        ${spotlight ? `<div class="v3-spotlight-copy"><span class="v3-etched-meta-line">${esc(eyebrow)}</span>` : ''}
        ${kicker ? `<span class="v3-card-kicker">${esc(kicker)}</span>` : ''}
        <h2 class="v3-card-title" data-title data-action="read-story">${esc(headline)}</h2>
        ${spotlight && excerpt ? `<p class="v3-spotlight-excerpt">${esc(excerpt)}</p>` : ''}
        <div class="v3-card-meta">
          <span class="v3-card-author-wrap v3-creator-trigger" data-action="open-creator">
            <span class="v3-avatar-mini" style="background:${tone}" aria-hidden="true">${esc(initial)}</span>
            <span class="v3-card-author" data-author>${esc(story.authorName)}</span>
          </span>
        </div>
        ${spotlight ? `</div>` : ''}
      </article>
    `;
  }

  function renderMasonryBandsHtml(notes, likedSet) {
    const allowSpotlight = activeLane === '推荐' && !searchQuery.trim() && !activeTag && notes.length >= 12;
    const minBand = colCount >= 4 ? colCount * 2 : colCount * 3;
    const maxBand = minBand + colCount * 2;
    const htmlParts = [];
    let bandCols = Array.from({ length: colCount }, () => []);
    let bandHeights = new Array(colCount).fill(0);
    let bandCount = 0;

    const flushBand = () => {
      if (!bandCount) return;
      htmlParts.push(`
        <div class="v3-masonry-cols">
          ${bandCols.map((col) => `
            <div class="v3-masonry-col">
              ${col.map((st) => renderCardHtml(st, { spotlight: false, likedSet })).join('')}
            </div>
          `).join('')}
        </div>
      `);
      bandCols = Array.from({ length: colCount }, () => []);
      bandHeights = new Array(colCount).fill(0);
      bandCount = 0;
    };

    const pushToBand = (item) => {
      let minIdx = 0;
      for (let c = 1; c < colCount; c++) {
        if (bandHeights[c] < bandHeights[minIdx]) minIdx = c;
      }
      bandCols[minIdx].push(item);
      bandHeights[minIdx] += (RATIO_WEIGHT[getDisplayAspectBucket(item)] || 0.75) + 0.36;
      bandCount += 1;
    };

    const canSpotlight = (st) => {
      const bucket = getDisplayAspectBucket(st);
      return !getPlayableVideoUrl(st) && (bucket === '16:10' || bucket === '4:3');
    };

    for (let i = 0; i < notes.length; i++) {
      const st = notes[i];
      const spread = bandCount ? (Math.max(...bandHeights) - Math.min(...bandHeights)) : 0;
      const bandBalanced = bandCount >= minBand && (spread <= 0.65 || bandCount >= maxBand);
      if (allowSpotlight && bandBalanced && canSpotlight(st)) {
        flushBand();
        htmlParts.push(renderCardHtml(st, { spotlight: true, likedSet }));
      } else {
        pushToBand(st);
      }
    }
    flushBand();
    return htmlParts.join('');
  }

  function closeInlineDrawer() {
    if (!inlineDrawerCtrl) return;
    const ctrl = inlineDrawerCtrl;
    inlineDrawerCtrl = null;
    ctrl.close();
  }

  function recordStreamExploreStamp(story) {
    if (!story?.placeId || !storage?.recordPassportStamp) return;
    try {
      const dest = destinationRegistry?.getById?.(story.placeId) || null;
      storage.recordPassportStamp({
        placeId: story.placeId,
        placeName: dest?.shortName || story.placeName || story.title,
        countryName: dest?.countryName || story.countryName || '',
        region: dest?.region || story.region || 'asia',
        elevationM: dest?.elevationM ?? null,
        completed: false,
      });
    } catch {}
  }

  function scrollStreamBy(delta) {
    const deck = liveStreamEl.querySelector('[data-stream-deck]');
    if (!deck) return;
    const slides = [...deck.querySelectorAll('[data-v3-stream-slide]')];
    if (!slides.length) return;
    const targetIdx = Math.max(0, Math.min(slides.length - 1, activeStreamIdx + delta));
    slides[targetIdx]?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }

  function openInlineEditorialDrawer(storyId) {
    const story = lookupStory(storyId);
    if (!story) return;
    closeInlineDrawer();

    const recipe = resolveStream3DRecipe(story);
    const pilgrimMeta = !recipe ? PILGRIMAGE_META_BY_PLACE.get(story.placeId) || null : null;
    const pilgrimComp = pilgrimMeta ? (ALL_COMPARISONS[story.placeId]?.[0] || null) : null;

    const anchors = recipe?.anchors || [];
    const reactions = storage.loadReactions?.() || { likes: [], bookmarks: [] };
    const isSaved = reactions.bookmarks.includes(story.id) || (storage.loadSavedStories?.() || []).includes(story.id);
    const displayTitle = recipe?.displayTitle
      || pilgrimMeta?.displayTitle
      || splitCardTitle(story).headline
      || story.title;
    const placeKicker = (recipe && formatStreamPlaceLabel(recipe, story))
      || pilgrimMeta?.eyebrow
      || [story.countryName, story.placeName].filter(Boolean).join(' · ');
    const leadNote = pilgrimComp?.caption || '';
    const bodyText = story.voiceNote || story.body || story.dek || story.teaser || '站在真实三维空间里感受这一处坐标的光影与尺度。';
    const firstHint = anchors[0]?.hint || '';

    const backdrop = document.createElement('div');
    backdrop.className = 'v3-inline-drawer-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'false');
    backdrop.setAttribute('aria-label', `${displayTitle} · 现场手记`);

    backdrop.innerHTML = `
      <div class="v3-inline-drawer-scrim" data-inline-drawer-close></div>
      <section class="v3-inline-drawer">
        <div class="v3-inline-drawer-handle-row" data-inline-drawer-drag>
          <div class="v3-inline-drawer-grab" aria-hidden="true"></div>
        </div>

        <header class="v3-inline-drawer-head">
          <div class="v3-inline-drawer-heading">
            ${placeKicker ? `<span class="v3-inline-kicker">${esc(placeKicker)}</span>` : ''}
            <h2 class="v3-inline-drawer-title">${esc(displayTitle)}</h2>
          </div>
          <div class="v3-inline-drawer-actions">
            <button type="button" class="v3-inline-icon-btn ${isSaved ? 'is-liked' : ''}" data-inline-bookmark aria-pressed="${isSaved}" aria-label="${isSaved ? '取消收藏' : '收藏'}">
              ${icon(isSaved ? 'bookmarkFilled' : 'bookmark', 17)}
            </button>
            <button type="button" class="v3-inline-icon-btn" data-inline-drawer-close aria-label="收起手记">
              ${icon('close', 16)}
            </button>
          </div>
        </header>

        <div class="v3-inline-drawer-body" data-inline-drawer-body>
          ${anchors.length ? `
            <div class="v3-inline-anchors" data-inline-anchors>
              <div class="v3-inline-anchor-rail" role="tablist" aria-label="切换观景机位">
                ${anchors.map((a, idx) => {
                  const rawLabel = String(a.label || '').trim();
                  const numMatch = rawLabel.match(/^(\d{2})\s+(.+)$/);
                  const numText = numMatch ? numMatch[1] : String(idx + 1).padStart(2, '0');
                  const cleanTitle = numMatch ? numMatch[2] : rawLabel;
                  return `
                    <button type="button" class="v3-inline-anchor-pill ${idx === 0 ? 'is-active' : ''}" data-inline-anchor-idx="${idx}" role="tab" aria-selected="${idx === 0}">
                      <span class="v3-inline-anchor-num">${esc(numText)}</span>
                      <span>${esc(cleanTitle)}</span>
                    </button>
                  `;
                }).join('')}
              </div>
              <p class="v3-inline-anchor-note" data-inline-anchor-note ${firstHint ? '' : 'hidden'}>${esc(firstHint)}</p>
            </div>
          ` : ''}

          ${leadNote ? `<p class="v3-inline-anchor-note">${esc(leadNote)}</p>` : ''}
          <p class="v3-inline-drawer-text">${esc(bodyText)}</p>

          <footer class="v3-inline-colophon">
            <span class="v3-inline-credit">手记 · ${esc(story.authorName || '寰行编辑部')}</span>
            <div class="v3-inline-colophon-actions" style="display:inline-flex;align-items:center;gap:10px">
              ${story.hasLive3D || story.spatialPortal || story.placeId === 'everest' ? `
                <button type="button" class="v3-inline-subtle-link is-3d-cta" data-inline-enter-3d style="color:var(--v3-signal-3d);font-weight:600">
                  <span>进入 3D 现场</span>
                  ${icon('arrowUpRight', 13)}
                </button>
              ` : ''}
              <button type="button" class="v3-inline-subtle-link" data-inline-locate-globe>
                <span>地球坐标</span>
                ${icon('chevronRight', 13)}
              </button>
            </div>
          </footer>
        </div>
      </section>
    `;

    liveStreamEl.classList.add('has-drawer-open');
    document.body.append(backdrop);

    const sheetEl = backdrop.querySelector('.v3-inline-drawer');
    const syncDrawerStageHeight = () => {
      if (!sheetEl || !liveStreamEl) return;
      const h = Math.ceil(sheetEl.getBoundingClientRect().height);
      if (h > 0) liveStreamEl.style.setProperty('--v3-drawer-h', `${h}px`);
    };
    syncDrawerStageHeight();
    requestAnimationFrame(syncDrawerStageHeight);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeInlineDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);

    // Lightweight swipe-down-to-close on drag handle
    const handleEl = backdrop.querySelector('[data-inline-drawer-drag]');
    if (handleEl && sheetEl) {
      let dragY0 = null;
      let dragDy = 0;
      handleEl.addEventListener('pointerdown', (e) => {
        if (e.button && e.button !== 0) return;
        dragY0 = e.clientY;
        dragDy = 0;
        sheetEl.style.transition = 'none';
        try { handleEl.setPointerCapture(e.pointerId); } catch {}
      });
      handleEl.addEventListener('pointermove', (e) => {
        if (dragY0 == null) return;
        dragDy = Math.max(0, e.clientY - dragY0);
        sheetEl.style.transform = `translateY(${dragDy}px)`;
      });
      const finishDrag = () => {
        if (dragY0 == null) return;
        dragY0 = null;
        sheetEl.style.transition = '';
        if (dragDy > 64) {
          closeInlineDrawer();
        } else {
          sheetEl.style.transform = '';
        }
      };
      handleEl.addEventListener('pointerup', finishDrag);
      handleEl.addEventListener('pointercancel', finishDrag);
    }

    backdrop.addEventListener('click', (e) => {
      if (e.target.closest('[data-inline-drawer-close]')) {
        closeInlineDrawer();
        return;
      }
      const anchorBtn = e.target.closest('[data-inline-anchor-idx]');
      if (anchorBtn) {
        const idx = Number(anchorBtn.dataset.inlineAnchorIdx);
        const anchor = anchors[idx];
        if (anchor) {
          for (const b of backdrop.querySelectorAll('[data-inline-anchor-idx]')) {
            const active = b === anchorBtn;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-selected', String(active));
          }
          const noteEl = backdrop.querySelector('[data-inline-anchor-note]');
          if (noteEl) {
            noteEl.textContent = anchor.hint || '';
            noteEl.hidden = !anchor.hint;
          }
          recordStreamExploreStamp(story);
        }
        return;
      }
      if (e.target.closest('[data-inline-open-full]')) {
        closeInlineDrawer();
        openNote(story.id, { syncRoute: true });
        return;
      }
      if (e.target.closest('[data-inline-enter-3d]')) {
        closeInlineDrawer();
        const originSlide = liveStreamEl.querySelector(`.v3-stream-slide[data-story-id="${CSS.escape(story.id)}"]`) || liveStreamEl;
        const roamBtn = originSlide.querySelector('[data-action="enter-3d"]');
        if (roamBtn) {
          roamBtn.click();
        } else {
          onEnterExperience?.({
            placeId: story.placeId,
            storyId: story.id,
            returnTo: { kind: 'explore', slideId: story.id },
          });
        }
        return;
      }
      if (e.target.closest('[data-inline-locate-globe]')) {
        closeInlineDrawer();
        onOpenPlaceOnGlobe?.(story.placeId, {
          tab: 'story',
          storyId: story.id,
          feedMode,
          storyReaderOpen: false,
          readerScrollTop: 0,
          returnOrigin: {
            kind: feedMode === 'live' ? 'explore' : 'editorial',
            feedMode,
            storyId: story.id,
            slideIndex: activeStreamIdx,
            scrollY: feedBody ? feedBody.scrollTop : 0,
          },
          lat: story.lat,
          lon: story.lon,
        });
        return;
      }
      const bmBtn = e.target.closest('[data-inline-bookmark]');
      if (bmBtn) {
        const res = storage.toggleReaction?.(story.id, 'bookmark');
        const saved = Boolean(res?.active);
        bmBtn.classList.toggle('is-liked', saved);
        bmBtn.setAttribute('aria-pressed', String(saved));
        bmBtn.setAttribute('aria-label', saved ? '取消收藏' : '收藏');
        bmBtn.innerHTML = icon(saved ? 'bookmarkFilled' : 'bookmark', 17);
        showToast(saved ? '已收入「收藏」' : '已从「收藏」移出');
      }
    });

    let closing = false;
    inlineDrawerCtrl = {
      close({ immediate = false } = {}) {
        if (closing) return;
        closing = true;
        window.removeEventListener('keydown', onKeyDown, true);
        liveStreamEl.classList.remove('has-drawer-open');
        liveStreamEl.style.removeProperty('--v3-drawer-h');
        if (immediate) {
          backdrop.remove();
          return;
        }
        backdrop.classList.add('is-closing');
        setTimeout(() => backdrop.remove(), 200);
      },
    };
  }

  function renderDiscoverMode() {
    closeInlineDrawer();
    root.classList.remove('is-live-mode');
    feedBody.hidden = false;
    liveStreamEl.hidden = true;
    if (typeof window !== 'undefined') {
      colCount = getColumnCount(window.innerWidth);
    }

    const prevRail = feedBody.querySelector('[data-lane-rail] .v3-naked-tab-rail');
    const prevRailScroll = prevRail ? prevRail.scrollLeft : 0;

    const notes = getFilteredDiscoverNotes();
    const reactions = storage.loadReactions?.() || { likes: [], bookmarks: [] };
    const likedSet = new Set(reactions.likes);
    const laneItems = DESIRE_LANES.map((label) => ({
      id: label,
      label,
      attrs: `data-v3-lane="${esc(label)}"`,
    }));

    const hasActiveFilter = Boolean(searchQuery.trim() || activeTag);
    feedBody.innerHTML = `
      <div class="v3-lane-strip" data-lane-rail>
        ${renderNakedTabRail({ items: laneItems, activeId: activeLane })}
      </div>
      ${hasActiveFilter ? `
        <div class="v3-active-filter-bar">
          <span class="v3-etched-meta-line">${activeTag ? `#${esc(activeTag)}` : `搜索：${esc(searchQuery)}`} · ${notes.length} 篇</span>
          <button type="button" class="v3-quick-tag-btn" data-action="reset-feed-filters">清除</button>
        </div>
      ` : ''}
      <div class="v3-masonry-wrap">
        ${renderFlagship3DStripHtml()}
        ${notes.length ? renderMasonryBandsHtml(notes, likedSet) : `
          <div class="v3-companion-empty">
            <h2>${activeLane === '可钻入 3D' ? '首批 3D 现场正在加载' : '没有找到匹配的笔记'}</h2>
            <p>${activeLane === '可钻入 3D' ? '可以先去「推荐」浏览高清图鉴与巡礼对照。' : '换个关键词或回到「推荐」逛逛。'}</p>
            <button type="button" class="v3-spot-cheat-chip" data-action="reset-feed-filters">回到推荐</button>
          </div>
        `}
      </div>
    `;

    const nextRail = feedBody.querySelector('[data-lane-rail] .v3-naked-tab-rail');
    if (nextRail) {
      if (prevRailScroll > 0) nextRail.scrollLeft = prevRailScroll;
      const activeBtn = nextRail.querySelector('.v3-naked-tab.is-active');
      activeBtn?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: 'instant' });
    }

    syncVideoAttributes(feedBody);
    observeDiscoverVideos();
  }

  function renderSavedMode() {
    closeInlineDrawer();
    root.classList.remove('is-live-mode');
    feedBody.hidden = false;
    liveStreamEl.hidden = true;

    const allNotes = getAllNotes();
    const reactions = storage.loadReactions?.() || { likes: [], bookmarks: [] };
    const legacySaved = storage.loadSavedStories?.() || [];
    const likedSet = new Set(reactions.likes);
    const savedIdSet = new Set([...reactions.likes, ...reactions.bookmarks, ...legacySaved]);

    const myUgcNotes = allNotes.filter((n) => n.sourceKind === 'user-published');
    const savedNotes = allNotes.filter((n) => n.sourceKind !== 'user-published' && savedIdSet.has(n.id));
    const journals = (storage.loadJournals?.() || []).filter((j) => j.imageDataUrl || j.coverUrl);
    const totalCount = myUgcNotes.length + savedNotes.length + journals.length;

    if (totalCount === 0) {
      feedBody.innerHTML = `
        <div class="v3-masonry-wrap">
          <div class="v3-companion-empty">
            <h2>还没有收藏</h2>
            <p>在手记中收藏的地点，或在 3D 现场拍下的相纸，都会收在这里。</p>
            <button type="button" class="v3-spot-cheat-chip" data-action="go-live">回到「探索」</button>
          </div>
        </div>
      `;
      return;
    }

    feedBody.innerHTML = `
      <div class="v3-masonry-wrap">
        ${myUgcNotes.length ? `
          <div class="v3-saved-section-head"><span>我的 3D 快门发布</span><span>${myUgcNotes.length}</span></div>
          ${renderMasonryBandsHtml(myUgcNotes, likedSet)}
        ` : ''}
        ${savedNotes.length ? `
          <div class="v3-saved-section-head"><span>收藏地点与手记</span><span>${savedNotes.length}</span></div>
          ${renderMasonryBandsHtml(savedNotes, likedSet)}
        ` : ''}
        ${journals.length ? `
          <div class="v3-saved-section-head"><span>现场拍立得相纸</span><span>${journals.length}</span></div>
          <div class="v3-masonry-cols">
            ${Array.from({ length: colCount }, (_, ci) => `
              <div class="v3-masonry-col">
                ${journals.filter((__, idx) => idx % colCount === ci).map((j) => `
                  <article class="v3-spatial-portal-card v3-feed-card" data-action="locate-globe" data-place-id="${esc(j.placeId)}">
                    <div class="v3-spatial-portal-media v3-card-media is-4x3">
                      <img src="${esc(j.imageDataUrl || j.coverUrl)}" alt="${esc(j.title || j.placeName)}" loading="lazy">
                    </div>
                    <h2 class="v3-card-title">${esc(j.title || j.placeName)}</h2>
                    <div class="v3-card-meta"><span class="v3-card-author">${esc(j.placeName)} · ${esc(j.createdAt || '')}</span></div>
                  </article>
                `).join('')}
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
    syncVideoAttributes(feedBody);
  }

  function renderLiveStreamMode() {
    clearActiveSpatialViewers();
    closeInlineDrawer();
    root.classList.add('is-live-mode');
    feedBody.hidden = true;
    liveStreamEl.hidden = false;

    const streamNotes = getLiveStreamNotes();
    streamSlideOrder = streamNotes;
    const totalCount = Math.max(1, streamNotes.length);
    const isMuted = Boolean(storage.isMuted?.());

    if (streamCounterEl) {
      streamCounterEl.hidden = !streamNotes.length;
      const padLen = totalCount >= 100 ? 3 : 2;
      streamCounterEl.textContent = `${String(1).padStart(padLen, '0')} / ${String(totalCount).padStart(padLen, '0')}`;
    }

    if (!streamNotes.length) {
      liveStreamEl.innerHTML = `
        <div class="v3-companion-empty" style="padding-top:120px;color:var(--v3-cinema-ink-1)">
          <h2 style="color:var(--v3-cinema-ink-1)">暂无内容</h2>
          <p style="color:var(--v3-cinema-ink-2)">前往地球探索更多真实坐标。</p>
        </div>
      `;
      return;
    }

    const useContinuousRail = streamNotes.length > 24;
    const tickCount = Math.max(1, streamNotes.length);
    liveStreamEl.innerHTML = `
      <button type="button" class="v3-optical-action-glyph is-over-media v3-stream-mute" data-action="toggle-stream-mute" hidden aria-pressed="${isMuted}" aria-label="${isMuted ? '开启声音' : '静音'}">
        ${icon(isMuted ? 'volumeOff' : 'volumeOn', 20)}
      </button>
      <div class="v3-stream-rail-ticks${useContinuousRail ? ' is-continuous' : ''}" data-stream-rail-ticks style="--stream-progress:0" aria-hidden="true">
        ${useContinuousRail
          ? '<div class="v3-stream-rail-track"><span class="v3-stream-rail-thumb"></span></div>'
          : Array.from({ length: tickCount }, (_, i) => `<span class="v3-stream-tick${i === 0 ? ' is-active' : ''}" data-tick-idx="${i}"></span>`).join('')}
      </div>
      <div class="v3-stream-nav-arrows" aria-label="切换上下世界">
        <button type="button" class="v3-stream-nav-btn" data-action="stream-prev-slide" aria-label="上一个现场" disabled>${icon('chevronUp', 16)}</button>
        <button type="button" class="v3-stream-nav-btn" data-action="stream-next-slide" aria-label="下一个现场" ${streamNotes.length <= 1 ? 'disabled' : ''}>${icon('chevronDown', 16)}</button>
      </div>
      <div class="v3-stream-deck" data-stream-deck>
        ${streamNotes.map((story, idx) => {
          const recipe = resolveStream3DRecipe(story);
          const hasSceneCover = Boolean(recipe);
          const pilgrimMeta = !hasSceneCover ? PILGRIMAGE_META_BY_PLACE.get(story.placeId) || null : null;
          const pilgrimComp = pilgrimagePairs[story.placeId]?.[0];
          const hasPilgrimage = Boolean(story.sourceKind !== 'user-published' && pilgrimComp?.work?.src && pilgrimComp?.real?.src);
          const place = destinationRegistry?.getById(story.placeId);
          const sharpAsset = !hasPilgrimage && story.sourceKind !== 'user-published' ? place?.sharpAsset : null;
          const sharpPair = hasPilgrimage ? sharpPairFor(story, pilgrimComp) : null;
          const hasDepthFallback = !hasPilgrimage && Boolean(resolveSpatialPhotoRecipe(story));
          const hasInteractiveSpatial = Boolean(sharpAsset || hasDepthFallback);

          const fullScene = fullSceneFor(story);
          const fallbackUrl = story.frames?.[0]?.url || story.media?.[0]?.posterUrl || './assets/photography/everest-card.webp';
          const leadUrl = sharpAsset ? getSharpPosterURL(sharpAsset) : fallbackUrl;
          const fallbackAttr = leadUrl !== fallbackUrl ? ` data-fallback-src="${esc(fallbackUrl)}"` : '';
          const focalPoint = sharpAsset ? (place?.hero?.position || '50% 44%')
            : story.focalPoint || story.frames?.[0]?.position || '50% 44%';

          const rawHeadline = splitCardTitle(story).headline || story.title || '';
          const useConcisePlaceTitle = !recipe && !pilgrimMeta
            && story.placeName && rawHeadline.length > 10;
          const heroTitle = recipe?.displayTitle
            || pilgrimMeta?.displayTitle
            || (useConcisePlaceTitle ? story.placeName : rawHeadline);
          const heroSub = recipe?.displaySubtitle
            || pilgrimMeta?.displaySubtitle
            || (useConcisePlaceTitle ? rawHeadline : '')
            || story.dek
            || (story.placeName ? `${story.placeName}${story.countryName && !story.placeName.includes(story.countryName) ? ' · ' + story.countryName : ''}` : '');
          const scrimRgb = recipe?.scrimRgb || pilgrimMeta?.scrimRgb || '12, 16, 22';

          const pilgrimFocal = pilgrimMeta?.focalPoint || '50% 50%';
          const hasPortraitPair = Boolean(pilgrimComp?.work?.portraitSrc && pilgrimComp?.real?.portraitSrc);
          const workPhoto = sharpPair?.work.landscape.photo || pilgrimComp?.work?.src;
          const realPhoto = sharpPair?.real.landscape.photo || pilgrimComp?.real?.src;
          const workPortrait = sharpPair?.work.portrait?.photo || pilgrimComp?.work?.portraitSrc;
          const realPortrait = sharpPair?.real.portrait?.photo || pilgrimComp?.real?.portraitSrc;
          const workFallback = pilgrimComp?.work?.src || '';
          const realFallback = pilgrimComp?.real?.src || '';
          const workFallbackAttr = workPhoto !== workFallback && workFallback ? ` data-fallback-src="${esc(workFallback)}"` : '';
          const realFallbackAttr = realPhoto !== realFallback && realFallback ? ` data-fallback-src="${esc(realFallback)}"` : '';
          const pilgrimImgStyle = hasPortraitPair ? '' : ` style="object-position:${esc(pilgrimFocal)}"`;
          const eagerImg = idx <= 2;
          const srcAttr = (u) => (eagerImg ? `src="${esc(u)}"` : `data-lazy-src="${esc(u)}"`);
          const srcsetAttr = (u) => (eagerImg ? `srcset="${esc(u)}"` : `data-lazy-srcset="${esc(u)}"`);
          return `
            <article class="v3-stream-slide ${hasPilgrimage ? 'has-pilgrimage-stage' : 'is-still-cinema'}" data-v3-stream-slide data-slide-index="${idx}" data-story-id="${esc(story.id)}" data-slide-kind="${hasPilgrimage ? 'pilgrimage' : 'still'}" ${hasPilgrimage ? 'data-pilgrim-mode="curtain"' : ''} ${sharpAsset ? 'data-photo-splats' : ''} ${sharpPair ? 'data-pair-splats' : ''} ${fullScene ? `data-place-id="${esc(story.placeId)}"` : `data-motion-place-id="${esc(story.placeId)}"`} style="--v3-scene-scrim-rgb:${esc(scrimRgb)}">
              <div class="v3-stream-backdrop">
                ${hasPilgrimage ? `
                  <div class="v3-pilgrim-stage" data-pilgrim-stage style="--curtain-x:50%">
                    <div class="v3-pilgrim-pane is-work" data-sharp-side="work">
                      ${hasPortraitPair ? `
                        <picture class="v3-pilgrim-picture">
                          <source media="(max-width: 719px) and (orientation: portrait)" ${srcsetAttr(workPortrait)} data-fallback-srcset="${esc(pilgrimComp?.work?.portraitSrc || '')}">
                          <img data-sharp-poster ${srcAttr(workPhoto)}${workFallbackAttr} alt="${esc(heroTitle)} · 作品画面" loading="${idx <= 1 ? 'eager' : 'lazy'}" decoding="async">
                        </picture>
                      ` : `
                        <img data-sharp-poster ${srcAttr(workPhoto)}${workFallbackAttr} alt="${esc(heroTitle)} · 作品画面" loading="${idx <= 1 ? 'eager' : 'lazy'}" decoding="async"${pilgrimImgStyle}>
                      `}
                      ${sharpPair ? '<div class="v3-spatial-photo-host" data-spatial-photo-host></div>' : ''}
                      <span class="v3-pilgrim-tag is-work" data-pilgrim-tag="work" aria-hidden="true">原画</span>
                    </div>
                    <div class="v3-pilgrim-pane is-real" data-sharp-side="real">
                      ${hasPortraitPair ? `
                        <picture class="v3-pilgrim-picture">
                          <source media="(max-width: 719px) and (orientation: portrait)" ${srcsetAttr(realPortrait)} data-fallback-srcset="${esc(pilgrimComp?.real?.portraitSrc || '')}">
                          <img data-sharp-poster ${srcAttr(realPhoto)}${realFallbackAttr} alt="${esc(heroTitle)} · 实景画面" loading="${idx <= 1 ? 'eager' : 'lazy'}" decoding="async">
                        </picture>
                      ` : `
                        <img data-sharp-poster ${srcAttr(realPhoto)}${realFallbackAttr} alt="${esc(heroTitle)} · 实景画面" loading="${idx <= 1 ? 'eager' : 'lazy'}" decoding="async"${pilgrimImgStyle}>
                      `}
                      ${sharpPair ? '<div class="v3-spatial-photo-host" data-spatial-photo-host></div>' : ''}
                      <span class="v3-pilgrim-tag is-real" data-pilgrim-tag="real" aria-hidden="true">实景</span>
                    </div>
                    <div class="v3-pilgrim-curtain-bar" data-pilgrim-curtain-bar aria-hidden="true">
                      <span class="v3-pilgrim-curtain-knob">${icon('compare', 16)}</span>
                    </div>
                  </div>
                ` : `
                  <div class="v3-stream-column is-full-bleed">
                    <img ${sharpAsset ? 'data-sharp-poster' : 'class="v3-stream-kenburns"'} ${srcAttr(leadUrl)}${fallbackAttr} alt="${esc(heroTitle)}" loading="${idx <= 1 ? 'eager' : 'lazy'}" decoding="async" style="object-position:${esc(focalPoint)}">
                  </div>
                  ${hasInteractiveSpatial ? '<div class="v3-spatial-photo-host" data-spatial-photo-host></div>' : ''}

                `}
              </div>

              ${hasPilgrimage ? `
                <div class="v3-pilgrim-curtain-veil" data-pilgrim-curtain-veil data-story-id="${esc(story.id)}" role="slider" tabindex="0" aria-label="左右拖动对比原画与实景" aria-valuemin="3" aria-valuemax="97" aria-valuenow="50"></div>
              ` : ''}
              ${hasInteractiveSpatial ? '<div class="v3-stream-gesture-veil" data-sharp-gesture data-spatial-gesture-veil></div>' : ''}

              <div class="v3-stream-overlay-left">
                <div class="v3-stream-copy">
                  <div class="v3-stream-eyebrow-row">
                    <span class="v3-stream-live-badge" data-stream-badge>
                      <span class="v3-portal-dot${hasSceneCover ? '' : (hasPilgrimage ? ' is-pilgrim' : ' is-spatial')}" aria-hidden="true"></span>
                      <span data-stream-badge-text>${esc(pilgrimMeta?.eyebrow || (hasSceneCover ? formatStreamPlaceLabel(recipe, story) : story.placeName))}</span>

                    </span>

                  </div>
                  <h2 class="v3-stream-hook" data-action="open-inline-drawer" data-story-id="${esc(story.id)}">${esc(heroTitle)}</h2>
                  ${heroSub ? `<p class="v3-stream-subtitle" data-action="open-inline-drawer" data-story-id="${esc(story.id)}">${esc(heroSub)}</p>` : ''}
                </div>
                <div class="v3-stream-cta-row">
                  <button type="button" class="v3-stream-btn-story" data-action="open-inline-drawer" data-story-id="${esc(story.id)}" aria-label="现场手记" title="现场手记">
                    ${icon('note', 17)}
                  </button>
                  ${fullScene ? `
                    <button type="button" class="v3-stream-btn-roam" data-v3-portal-cta data-action="enter-3d" data-story-id="${esc(story.id)}" data-place-id="${esc(story.placeId)}" aria-label="进入 3D 现场" title="进入 3D 现场">
                      ${icon('enterSpace', 22)}
                    </button>
                  ` : `
                    <button type="button" class="v3-stream-btn-roam is-secondary-orb" data-action="locate-globe" data-globe-place-id="${esc(story.placeId)}" data-story-id="${esc(story.id)}" aria-label="在地球上查看" title="在地球上查看">
                      ${icon('globe', 19)}
                    </button>
                  `}
                </div>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;

    syncVideoAttributes(liveStreamEl);
    hydrateStreamWindow(0);
    bindStreamObservers();
    bindComparisonCurtains();
    bindSharpPhotoDrags();
  }

  function hydrateStreamWindow(centerIdx) {
    const slides = liveStreamEl.querySelectorAll('[data-v3-stream-slide]');
    const lo = Math.max(0, centerIdx - 2);
    const hi = Math.min(slides.length - 1, centerIdx + 3);
    for (let i = lo; i <= hi; i++) {
      const s = slides[i];
      if (!s || s.dataset.hydrated === '1') continue;
      for (const srcEl of s.querySelectorAll('source[data-lazy-srcset]')) {
        srcEl.setAttribute('srcset', srcEl.dataset.lazySrcset);
        srcEl.removeAttribute('data-lazy-srcset');
      }
      for (const imgEl of s.querySelectorAll('img[data-lazy-src]')) {
        imgEl.setAttribute('src', imgEl.dataset.lazySrc);
        imgEl.removeAttribute('data-lazy-src');
      }
      s.dataset.hydrated = '1';
    }
  }

  function activateStreamSlide(slide, idx) {
    if (!slide || disposed) return;
    activeStreamIdx = idx;
    hydrateStreamWindow(idx);
    showSharp(slide);
    const sid = slide.dataset.storyId;
    if (sid) {
      activeStoryId = sid;
      onActiveStoryChange?.(sid);
    }

    if (streamCounterEl) {
      const denom = Math.max(1, streamSlideOrder.length);
      const padLen = denom >= 100 ? 3 : 2;
      streamCounterEl.hidden = false;
      streamCounterEl.textContent = `${String(idx + 1).padStart(padLen, '0')} / ${String(denom).padStart(padLen, '0')}`;
    }

    const rail = liveStreamEl.querySelector('[data-stream-rail-ticks]');
    if (rail) {
      rail.hidden = false;
      if (rail.classList.contains('is-continuous')) {
        const denom = Math.max(1, streamSlideOrder.length - 1);
        rail.style.setProperty('--stream-progress', (idx / denom).toFixed(4));
      } else {
        for (const tick of rail.querySelectorAll('[data-tick-idx]')) {
          tick.classList.toggle('is-active', Number(tick.dataset.tickIdx) === idx);
        }
      }
    }

    const prevBtn = liveStreamEl.querySelector('[data-action="stream-prev-slide"]');
    const nextBtn = liveStreamEl.querySelector('[data-action="stream-next-slide"]');
    if (prevBtn) prevBtn.disabled = idx <= 0;
    if (nextBtn) nextBtn.disabled = idx >= streamSlideOrder.length - 1;

    if (slide.dataset.slideKind === 'pilgrimage' && !slide.dataset.pilgrimTouched && !slide.dataset.pilgrimNudged) {
      const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const stage = slide.querySelector('[data-pilgrim-stage]');
      if (stage && !reduced) {
        slide.dataset.pilgrimNudged = '1';
        const startAt = performance.now() + 260;
        const dur = 1150;
        const step = (now) => {
          if (disposed || slide.dataset.pilgrimTouched === '1' || activeStreamIdx !== idx || !stage.isConnected) return;
          if (now < startAt) {
            requestAnimationFrame(step);
            return;
          }
          const t = Math.min(1, (now - startAt) / dur);
          // Smooth sine breath: 50% -> 41% -> 57% -> 50%
          const offset = -Math.sin(t * Math.PI * 2) * (1 - t * 0.28) * 9;
          stage.style.setProperty('--curtain-x', `${(50 + offset).toFixed(2)}%`);
          if (t < 1) {
            requestAnimationFrame(step);
          } else {
            stage.style.setProperty('--curtain-x', '50%');
          }
        };
        requestAnimationFrame(step);
      }
    }
  }

  function scrollToStreamStory(targetStoryId, { immediate = true } = {}) {
    if (!targetStoryId || feedMode !== 'live') return false;
    const deck = liveStreamEl.querySelector('[data-stream-deck]');
    if (!deck) return false;
    const slides = [...liveStreamEl.querySelectorAll('[data-v3-stream-slide]')];
    if (!slides.length) return false;
    let targetIdx = slides.findIndex((s) => s.dataset.storyId === targetStoryId);
    if (targetIdx < 0) {
      targetIdx = streamSlideOrder.findIndex((st) => st.id === targetStoryId || st.sourceStoryId === targetStoryId);
    }
    if (targetIdx < 0 || !slides[targetIdx]) return false;
    if (slides[targetIdx].offsetTop !== deck.scrollTop) {
      deck.scrollTo({ top: slides[targetIdx].offsetTop, behavior: 'instant' });
    }
    if (targetIdx !== activeStreamIdx || immediate) {
      activateStreamSlide(slides[targetIdx], targetIdx);
    }
    return true;
  }

  function bindStreamObservers() {
    streamObserver?.disconnect();
    const deck = liveStreamEl.querySelector('[data-stream-deck]');
    const slides = [...liveStreamEl.querySelectorAll('[data-v3-stream-slide]')];
    if (!deck || !slides.length) return;

    // Restore exact slide when returning from 3D / Earth / Profile, or cold-start Slide 0 with 0ms dwell delay!
    const desiredId = activeStoryId || initialStoryId;
    let startIdx = desiredId ? slides.findIndex((s) => s.dataset.storyId === desiredId) : -1;
    if (startIdx < 0 && desiredId) {
      startIdx = streamSlideOrder.findIndex((st) => st.id === desiredId || st.sourceStoryId === desiredId);
    }
    if (startIdx < 0) startIdx = 0;
    if (startIdx > 0 && slides[startIdx]) {
      deck.scrollTo({ top: slides[startIdx].offsetTop, behavior: 'instant' });
      requestAnimationFrame(() => {
        if (!disposed && deck.isConnected && slides[startIdx]) {
          deck.scrollTo({ top: slides[startIdx].offsetTop, behavior: 'instant' });
        }
      });
    }
    if (!deferInitialLive3D) {
      activateStreamSlide(slides[startIdx], startIdx);
    } else {
      activeStreamIdx = startIdx;
    }

    if (typeof IntersectionObserver === 'undefined') return;
    streamObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const slide = entry.target;
        const vid = slide.querySelector('video[data-story-video]');
        if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
          const idx = Number(slide.dataset.slideIndex) || 0;
          activateStreamSlide(slide, idx);
          const muteBtn = liveStreamEl.querySelector('[data-action="toggle-stream-mute"]');
          if (muteBtn) muteBtn.hidden = !vid;
          if (vid) {
            vid.muted = Boolean(storage.isMuted?.());
            vid.play().catch(() => {});
          }
        } else if (vid && !vid.paused) {
          vid.pause();
        }
      }
    }, { root: deck, threshold: [0.55] });

    let scrollSyncTimer = 0;
    const syncNearestSlide = () => {
      if (disposed || !deck.isConnected) return;
      const h = deck.clientHeight || window.innerHeight || 1;
      const nearestIdx = Math.max(0, Math.min(slides.length - 1, Math.round(deck.scrollTop / h)));
      if (nearestIdx !== activeStreamIdx) {
        activateStreamSlide(slides[nearestIdx], nearestIdx);
      }
    };
    deck.addEventListener('scroll', () => {
      clearTimeout(scrollSyncTimer);
      scrollSyncTimer = setTimeout(syncNearestSlide, 120);
    }, { passive: true });

    for (const slide of slides) {
      streamObserver.observe(slide);
    }
  }

  function bindComparisonCurtains() {
    for (const veil of liveStreamEl.querySelectorAll('[data-pilgrim-curtain-veil]')) {
      const slide = veil.closest('[data-v3-stream-slide]');
      const stage = slide?.querySelector('[data-pilgrim-stage]');
      const workTag = stage?.querySelector('[data-pilgrim-tag="work"]');
      const realTag = stage?.querySelector('[data-pilgrim-tag="real"]');
      let currentPct = 50;
      let drag = null;

      const setCurtainPct = (pct, { glide = false } = {}) => {
        if (!stage) return;
        const clamped = Math.max(3, Math.min(97, pct));
        currentPct = clamped;
        stage.classList.toggle('is-gliding', glide);
        stage.style.setProperty('--curtain-x', `${clamped.toFixed(1)}%`);
        veil.setAttribute('aria-valuenow', String(Math.round(clamped)));
        if (workTag) workTag.classList.toggle('is-edge-hidden', clamped < 16);
        if (realTag) realTag.classList.toggle('is-edge-hidden', clamped > 84);
      };

      const applyScrub = (clientX, opts = {}) => {
        if (!stage) return;
        const r = stage.getBoundingClientRect();
        if (!r.width) return;
        setCurtainPct(((clientX - r.left) / r.width) * 100, opts);
      };

      veil.addEventListener('pointerdown', (e) => {
        if (e.button && e.button !== 0) return;
        if (slide) slide.dataset.pilgrimTouched = '1';
        const r = stage?.getBoundingClientRect?.();
        const seamX = r ? r.left + (r.width * currentPct) / 100 : 0;
        const nearHandle = Boolean(r && Math.abs(e.clientX - seamX) <= 44);
        drag = {
          id: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          startTime: performance.now(),
          locked: nearHandle ? 'scrub' : null,
          canOrbit: !nearHandle && slide.classList.contains('is-pair-ready'),
          moved: false,
        };
        if (nearHandle) {
          stage?.classList.remove('is-gliding');
          stage?.classList.add('is-dragging');
          veil.classList.add('is-scrubbing');
          try { veil.setPointerCapture(e.pointerId); } catch {}
          applyScrub(e.clientX, { glide: false });
        }
      });

      veil.addEventListener('pointermove', (e) => {
        if (!drag || drag.id !== e.pointerId) return;
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        const dist = Math.hypot(dx, dy);
        if (dist >= 5) drag.moved = true;
        if (!drag.locked) {
          if (dist < 5) return;
          if (Math.abs(dx) > Math.abs(dy) * 0.9 || (drag.canOrbit && e.pointerType === 'mouse')) {
            drag.locked = drag.canOrbit ? 'orbit' : 'scrub';
            if (drag.locked === 'scrub') {
              stage?.classList.remove('is-gliding');
              stage?.classList.add('is-dragging');
            }
            veil.classList.add('is-scrubbing');
            try { veil.setPointerCapture(e.pointerId); } catch {}
          } else {
            drag.locked = 'scroll';
            return;
          }
        }
        if (drag.locked === 'scrub') {
          applyScrub(e.clientX, { glide: false });
        } else if (drag.locked === 'orbit') {
          sharpViewer.drag(slide, e.clientX - drag.lastX, e.clientY - drag.lastY);
          drag.lastX = e.clientX;
          drag.lastY = e.clientY;
        }
      });

      const endScrub = (e) => {
        if (!drag || drag.id !== e.pointerId) return;
        const wasQuickTap = !drag.moved && drag.locked !== 'scroll' && (performance.now() - drag.startTime) < 280;
        if (wasQuickTap && !drag.canOrbit && e.type === 'pointerup') {
          applyScrub(e.clientX, { glide: true });
          suppressClickUntil = Date.now() + 200;
        } else if (drag.locked === 'scrub' || drag.locked === 'orbit') {
          suppressClickUntil = Date.now() + 220;
        }
        stage?.classList.remove('is-dragging');
        veil.classList.remove('is-scrubbing');
        drag = null;
      };
      veil.addEventListener('pointerup', endScrub);
      veil.addEventListener('pointercancel', endScrub);
      veil.addEventListener('lostpointercapture', endScrub);

      veil.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          if (slide) slide.dataset.pilgrimTouched = '1';
          const delta = e.key === 'ArrowLeft' ? -6 : 6;
          setCurtainPct(currentPct + delta, { glide: true });
        }
      });
    }
  }

  function bindSharpPhotoDrags() {
    for (const veil of liveStreamEl.querySelectorAll('[data-sharp-gesture]')) {
      const slide = veil.closest('[data-v3-stream-slide]');
      let drag = null;
      veil.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !slide.classList.contains('is-spatial-ready')) return;
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, orbiting: false };
      });
      veil.addEventListener('pointermove', event => {
        if (drag?.id !== event.pointerId) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (!drag.orbiting) {
          if (Math.hypot(dx, dy) < 7) return;
          if (event.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) {
            drag = null;
            return;
          }
          drag.orbiting = true;
          veil.setPointerCapture(event.pointerId);
        }
        if (sharpViewer.isActiveOn(slide)) {
          sharpViewer.drag(slide, dx, dy);
        } else {
          spatialPhotoManager.nudgeOrbit(dx, dy, veil.clientWidth || window.innerWidth);
        }
        drag.x = event.clientX;
        drag.y = event.clientY;
      });
      for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture']) {
        veil.addEventListener(type, event => {
          if (drag?.id !== event.pointerId) return;
          if (type === 'pointerleave' && drag.orbiting) return;
          if (drag.orbiting) {
            suppressClickUntil = Date.now() + 180;
            if (!sharpViewer.isActiveOn(slide)) spatialPhotoManager.endOrbit();
          }
          drag = null;
        });
      }
    }
  }

  function renderTopTabs() {
    if (streamCounterEl) {
      streamCounterEl.hidden = feedMode !== 'live';
    }
    if (returnLiveBtn) {
      returnLiveBtn.hidden = feedMode === 'live';
    }
  }

  function renderCurrentMode() {
    if (feedMode !== 'live') clearActiveSpatialViewers();
    renderTopTabs();
    if (feedMode === 'live') renderLiveStreamMode();
    else if (feedMode === 'saved') renderSavedMode();
    else renderDiscoverMode();
  }

  function switchFeedMode(nextMode) {
    if (!['discover', 'live', 'saved'].includes(nextMode) || nextMode === feedMode) return;
    if (feedMode === 'discover' && feedBody) savedScrollTop = feedBody.scrollTop;
    feedMode = nextMode;
    onFeedModeChange?.(feedMode);
    renderCurrentMode();
    if (feedMode === 'discover' && feedBody && savedScrollTop > 0) {
      requestAnimationFrame(() => {
        if (feedBody) feedBody.scrollTop = savedScrollTop;
      });
    }
  }

  function launchEnterScene(story, triggerEl = null, entryModeOverride = null) {
    if (!story) return;
    const cardEl = triggerEl?.closest?.('[data-v3-feed-card], [data-v3-stream-slide]') || triggerEl;
    const mediaEl = cardEl?.querySelector?.('video, img') || null;
    const rect = mediaEl?.getBoundingClientRect?.() || cardEl?.getBoundingClientRect?.() || null;
    const scrollY = feedBody ? feedBody.scrollTop : 0;
    const canonicalStoryId = storyRegistry.getById(story.id, storage)
      ? story.id
      : (story.sourceStoryId && storyRegistry.getById(story.sourceStoryId, storage) ? story.sourceStoryId : null);

    const experience = fullSceneFor(story);
    if (!experience) return;
    clearActiveSpatialViewers();
    const origin = feedMode === 'live'
      ? { kind: 'explore', feedMode: 'live', storyId: story.id, slideIndex: activeStreamIdx }
      : { kind: 'editorial', feedMode, storyId: canonicalStoryId || story.id, scrollY };

    onEnterScene?.(
      story.placeId,
      experience.id,
      {
        tab: 'story',
        storyId: canonicalStoryId,
        slideStoryId: story.id,
        feedMode,
        returnToExplore: true,
        returnOrigin: origin,
        storyReaderOpen: false,
        readerScrollTop: 0,
        originRect: rect,
        mediaEl,
        mediaUrl: story.frames?.[0]?.url || story.media?.[0]?.posterUrl || '',
        focalPoint: story.focalPoint || '50% 44%',
        entryMode: entryModeOverride || story.spatialPortal?.entryMode || (story.fieldVisit ? 'direct-match' : 'aperture-portal'),
        scrollY,
        originCardSelector: `[data-story-id="${story.id}"]`,
      },
      story.fieldVisit || null,
    );
  }

  function openNote(storyId, { syncRoute = true, scrollTop = 0, scrollToComments = false, sourceEl = null } = {}) {
    let story = storyRegistry.getById(storyId, storage);
    if (!story) {
      const localSlide = lookupStory(storyId);
      if (localSlide?.sourceStoryId) {
        story = storyRegistry.getById(localSlide.sourceStoryId, storage);
      }
    }
    if (!story) return;
    noteDetailCtrl?.close?.({ syncRoute: false });
    noteDetailCtrl = null;
    savedScrollTop = feedBody ? feedBody.scrollTop : 0;
    currentOpenStoryId = story.id;
    activeStoryId = story.id;
    onActiveStoryChange?.(story.id);
    if (syncRoute) onReaderRouteChange?.(story.id, true);

    const cardMedia = sourceEl?.closest?.('[data-story-id]')?.querySelector?.('.v3-spatial-portal-media, img, video')
      || root.querySelector(`[data-story-id="${escSel(story.id)}"] .v3-spatial-portal-media, [data-story-id="${escSel(story.id)}"] img`);

    noteDetailCtrl = openStoryNoteDetail({
      story,
      storyRegistry,
      storage,
      readiness: getStoryReadiness(story),
      sourceRect: cardMedia?.getBoundingClientRect?.() || null,
      originRectGetter: () => root.querySelector(`[data-story-id="${escSel(story.id)}"] .v3-spatial-portal-media`)?.getBoundingClientRect?.() || null,
      initialScrollTop: scrollTop,
      scrollToComments,
      backLabel: currentReaderBackLabel,
      onClose({ syncRoute: shouldSync, via }) {
        currentOpenStoryId = null;
        noteDetailCtrl = null;
        if (shouldSync || via === 'tag') {
          currentReaderBackLabel = '返回';
        }
        if (shouldSync) onReaderRouteChange?.(story.id, false, { via });
        if (shouldSync && via !== 'related' && via !== 'enter-3d' && via !== 'locate' && deferInitialLive3D && !disposed && root.isConnected && feedMode === 'live') {
          deferInitialLive3D = false;
          scrollToStreamStory(activeStoryId || streamSlideOrder[0]?.id, { immediate: true });
        }
        if (feedBody && savedScrollTop > 0) {
          feedBody.scrollTop = savedScrollTop;
          requestAnimationFrame(() => { if (feedBody) feedBody.scrollTop = savedScrollTop; });
        }
      },
      onOpenRelated(nextId) {
        openNote(nextId, { syncRoute: true });
      },
      onFilterTag(tag) {
        currentReaderBackLabel = '返回';
        activeTag = tag;
        activeLane = '推荐';
        switchFeedMode('discover');
        renderDiscoverMode();
      },
      onOpenPlaceOnGlobe,
      onEnterScene,
      onReactionChange() {
        renderCurrentMode();
      },
    });
  }

  // Resilient fallback if external 4K photo-spaces poster fails to load (e.g. un-pulled LFS or offline CDN)
  scope.listen(liveStreamEl, 'error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (img.dataset.fallbackApplied === '1') return;
    img.dataset.fallbackApplied = '1';
    const picture = img.closest('picture');
    if (picture) {
      for (const srcEl of picture.querySelectorAll('source')) {
        const fbSet = srcEl.dataset.fallbackSrcset;
        if (fbSet) srcEl.setAttribute('srcset', fbSet);
        else srcEl.remove();
      }
    }
    const fallbackSrc = img.dataset.fallbackSrc;
    if (fallbackSrc) img.src = fallbackSrc;
  }, true);

  // Unified click handler
  scope.listen(root, 'click', (e) => {
    if (Date.now() < suppressClickUntil) return;

    const homeTabBtn = e.target.closest('[data-v3-home-tab]');
    if (homeTabBtn) {
      switchFeedMode(homeTabBtn.dataset.tabId || homeTabBtn.dataset.v3HomeTab);
      return;
    }

    const laneBtn = e.target.closest('[data-v3-lane]');
    if (laneBtn) {
      activeLane = laneBtn.dataset.v3Lane;
      if (feedBody) feedBody.scrollTop = 0;
      renderDiscoverMode();
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      const action = actionEl.dataset.action;
      if (action === 'reset-feed-filters') {
        searchQuery = '';
        activeTag = '';
        activeLane = '推荐';
        renderDiscoverMode();
        return;
      }
      if (action === 'go-discover') {
        switchFeedMode('discover');
        return;
      }
      if (action === 'go-live') {
        switchFeedMode('live');
        return;
      }
      if (action === 'stream-prev-slide') {
        scrollStreamBy(-1);
        return;
      }
      if (action === 'stream-next-slide') {
        scrollStreamBy(1);
        return;
      }
      const actionSid = actionEl.dataset.storyId || actionEl.closest('[data-story-id]')?.dataset.storyId || '';
      if (action === 'open-inline-drawer') {
        e.stopPropagation();
        openInlineEditorialDrawer(actionSid);
        return;
      }
      if (action === 'enter-3d') {
        e.stopPropagation();
        closeInlineDrawer();
        const directPlaceId = actionEl.dataset.directPlaceId || '';
        if (directPlaceId) {
          const rect = actionEl.getBoundingClientRect?.() || null;
          const imgEl = actionEl.querySelector('img');
          const scrollY = feedBody ? feedBody.scrollTop : 0;
          onEnterScene?.(
            directPlaceId,
            actionEl.dataset.directExpId || null,
            {
              tab: 'story',
              storyId: activeStoryId,
              feedMode,
              returnToExplore: true,
              returnOrigin: feedMode === 'live'
                ? { kind: 'explore', feedMode: 'live', storyId: activeStoryId, slideIndex: activeStreamIdx }
                : { kind: 'editorial', feedMode, storyId: activeStoryId, scrollY },
              storyReaderOpen: false,
              readerScrollTop: 0,
              originRect: rect,
              mediaEl: imgEl,
              mediaUrl: actionEl.dataset.directCover || imgEl?.src || '',
              focalPoint: '50% 44%',
              entryMode: 'aperture-portal',
              scrollY,
              originCardSelector: `[data-direct-place-id="${directPlaceId}"]`,
            },
            null,
          );
          return;
        }
        const st = lookupStory(actionSid);
        if (st) recordStreamExploreStamp(st);
        launchEnterScene(st, actionEl);
        return;
      }
      if (action === 'locate-globe') {
        e.stopPropagation();
        closeInlineDrawer();
        const placeId = actionEl.dataset.globePlaceId || actionEl.dataset.placeId;
        const sid = actionSid || activeStoryId || null;
        const st = sid ? lookupStory(sid) : null;
        const scrollY = feedBody ? feedBody.scrollTop : 0;
        onOpenPlaceOnGlobe?.(placeId, {
          tab: 'story',
          storyId: sid,
          feedMode,
          storyReaderOpen: false,
          readerScrollTop: 0,
          returnOrigin: feedMode === 'live'
            ? { kind: 'explore', feedMode: 'live', storyId: sid, slideIndex: activeStreamIdx }
            : { kind: 'editorial', feedMode, storyId: sid, scrollY },
          sourceEl: actionEl.querySelector('.ml-mini-globe-svg'),
          lat: st?.lat,
          lon: st?.lon,
        });
        return;
      }
      if (action === 'toggle-like') {
        e.stopPropagation();
        const sid = actionSid;
        const res = storage.toggleReaction?.(sid, 'like');
        const liked = Boolean(res?.active);
        actionEl.classList.toggle('is-liked', liked);
        actionEl.setAttribute('aria-pressed', String(liked));
        const inStream = Boolean(actionEl.closest('[data-v3-stream-slide]'));
        actionEl.innerHTML = inStream
          ? `${icon(liked ? 'heartFilled' : 'heart', 22)}<span>${liked ? '已赞' : '赞'}</span>`
          : icon(liked ? 'heartFilled' : 'heart', 15);
        return;
      }
      if (action === 'toggle-bookmark') {
        e.stopPropagation();
        const sid = actionSid;
        const res = storage.toggleReaction?.(sid, 'bookmark');
        const saved = Boolean(res?.active);
        actionEl.classList.toggle('is-liked', saved);
        actionEl.setAttribute('aria-pressed', String(saved));
        actionEl.innerHTML = `${icon(saved ? 'bookmarkFilled' : 'bookmark', 21)}<span>${saved ? '已藏' : '收藏'}</span>`;
        showToast(saved ? '已收入「收藏」' : '已从「收藏」移出');
        return;
      }
      if (action === 'open-creator') {
        e.stopPropagation();
        const st = lookupStory(actionSid);
        if (st) {
          openCreatorDrawer({
            authorId: st.authorId,
            authorName: st.authorName,
            authorBio: st.authorBio,
            storyRegistry,
            storage,
            onOpenStory(nextId) {
              openNote(nextId, { syncRoute: true });
            },
          });
        }
        return;
      }
      if (action === 'share-story') {
        e.stopPropagation();
        const sid = actionSid;
        const st = lookupStory(sid);
        const shareUrl = st ? buildPoseShareUrl(st) : `${location.origin}${location.pathname}?story=${encodeURIComponent(sid)}`;
        navigator.clipboard?.writeText?.(shareUrl).catch(() => {});
        showToast(st?.fieldVisit ? '已复制同款机位链接' : '已复制现场分享链接');
        return;
      }
      if (action === 'filter-tag') {
        e.stopPropagation();
        activeTag = actionEl.dataset.tag || '';
        activeLane = '推荐';
        switchFeedMode('discover');
        return;
      }
      if (action === 'toggle-stream-mute') {
        const nextMuted = !storage.isMuted?.();
        storage.setMuted?.(nextMuted);
        actionEl.setAttribute('aria-pressed', String(nextMuted));
        actionEl.setAttribute('aria-label', nextMuted ? '开启声音' : '静音');
        actionEl.innerHTML = icon(nextMuted ? 'volumeOff' : 'volumeOn', 20);
        for (const v of liveStreamEl.querySelectorAll('video')) v.muted = nextMuted;
        return;
      }
      if (action === 'read-comments') {
        openNote(actionSid, { syncRoute: true, scrollToComments: true, sourceEl: actionEl });
        return;
      }
      if (action === 'read-story') {
        openNote(actionSid, { syncRoute: true, sourceEl: actionEl });
        return;
      }
    }

    // Tap card body -> open Note Detail (two-stage progression)
    const card = e.target.closest('[data-v3-feed-card]');
    if (card) {
      openNote(card.dataset.storyId, { syncRoute: true, sourceEl: card });
    }
  });

  // Subtle L1 optical depth parallax on fine-pointer hover for 3D / comparison spatial window cards
  let activeParallaxMedia = null;
  if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches) {
    scope.listen(root, 'pointermove', (e) => {
      const card = e.target.closest?.('[data-l1-parallax]');
      const media = card?.querySelector?.('.v3-card-media');
      if (activeParallaxMedia && activeParallaxMedia !== media) {
        activeParallaxMedia.style.removeProperty('--l1-rx');
        activeParallaxMedia.style.removeProperty('--l1-ry');
        activeParallaxMedia.classList.remove('is-tilting');
        activeParallaxMedia = null;
      }
      if (!media) return;
      const r = media.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      media.style.setProperty('--l1-ry', `${(nx * 7.5).toFixed(2)}deg`);
      media.style.setProperty('--l1-rx', `${(-ny * 6.5).toFixed(2)}deg`);
      media.classList.add('is-tilting');
      activeParallaxMedia = media;
    }, { passive: true });
    scope.listen(root, 'pointerleave', () => {
      if (activeParallaxMedia) {
        activeParallaxMedia.style.removeProperty('--l1-rx');
        activeParallaxMedia.style.removeProperty('--l1-ry');
        activeParallaxMedia.classList.remove('is-tilting');
        activeParallaxMedia = null;
      }
    });
  }

  scope.listen(window, 'keydown', (e) => {
    if (feedMode === 'live' && !inlineDrawerCtrl && !currentOpenStoryId) {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        scrollStreamBy(1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        scrollStreamBy(-1);
      }
    }
  });

  scope.listen(window, 'resize', () => {
    const nextCols = getColumnCount(window.innerWidth);
    if (nextCols !== colCount && feedMode !== 'live') {
      colCount = nextCols;
      renderCurrentMode();
    }
  });
  scope.listen(portraitComparison, 'change', () => {
    if (feedMode !== 'live') return;
    const slide = liveStreamEl.querySelector(`[data-slide-index="${activeStreamIdx}"]`);
    if (slide?.hasAttribute('data-pair-splats')) showSharp(slide);
  });

  host.replaceChildren(root);
  renderCurrentMode();
  if (initialStoryId && initialReaderOpen) {
    openNote(initialStoryId, { syncRoute: false, scrollTop: initialReaderScrollTop });
  }

  return {
    kind: 'story',
    getActiveStoryId: () => activeStoryId,
    syncRouteState({ storyId = null, readerOpen = false, readerScrollTop = 0, readerBackLabel = '返回', feedMode: nextFeedMode = null } = {}) {
      if (storyId) activeStoryId = storyId;
      currentReaderBackLabel = readerBackLabel || '返回';
      if (nextFeedMode && nextFeedMode !== feedMode) {
        feedMode = ['discover', 'live', 'saved'].includes(nextFeedMode) ? nextFeedMode : 'live';
        renderCurrentMode();
      }
      if (readerOpen && storyId) {
        if (currentOpenStoryId !== storyId) {
          openNote(storyId, { syncRoute: false, scrollTop: readerScrollTop });
        } else if (readerScrollTop > 0) {
          noteDetailCtrl?.scrollTo?.(readerScrollTop);
        }
      } else {
        if (currentOpenStoryId) {
          noteDetailCtrl?.close?.({ syncRoute: false });
        }
        const wasDeferred = deferInitialLive3D;
        deferInitialLive3D = false;
        if (feedMode === 'live') {
          const targetId = storyId || activeStoryId || streamSlideOrder[0]?.id || null;
          if (targetId) {
            scrollToStreamStory(targetId, { immediate: wasDeferred });
          }
        }
      }
    },
    onUgcPublished(newPost) {
      if (newPost?.id) activeStoryId = newPost.id;
      activeLane = '推荐';
      searchQuery = '';
      activeTag = '';
      renderCurrentMode();
    },
    refresh() {
      renderCurrentMode();
    },
    destroy() {
      disposed = true;
      clearActiveSpatialViewers();
      inlineDrawerCtrl?.close?.({ immediate: true });
      inlineDrawerCtrl = null;
      streamObserver?.disconnect();
      videoObserver?.disconnect();
      noteDetailCtrl?.close?.({ syncRoute: false });
      scope.dispose();
      root.remove();
    },
  };
}
