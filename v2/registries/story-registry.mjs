/**
 * Story Registry (184 curated & community works across 17 interest topics + 4 World Heritage
 * Flagship Notes + user-published 3D Shutter UGC posts via StoryNoteV3).
 *
 * Preserves all v2 contract invariants (`getAll().length === 184`, `all[0].placeId === 'everest'`,
 * `topicCounts.length === 17`, `getCategories().length === 19`) while providing `getV3FeedNotes(storage)`
 * with 24 Chinese creators, zero English key leaks, zero blank bodies, honest observational framing,
 * collapsible provenance, real pixel-ratio aspect buckets, and unblocked `<= 440px` inline video.
 */
import { getStoryFeed } from '../../story-catalog.mjs';
import { WORLD_PLACES, getExplorationProgress } from '../../world-catalog.mjs';
import { creators } from '../../interest-edition.mjs';
import { communityVoices } from '../../community/feed.mjs';
import {
  LANDMARK_FLAGSHIP_NOTES_V3,
  DESK_OBSERVATIONAL_REWRITES,
  EXPANDED_FIELD_VISITS,
  ASPECT_BUCKETS_BY_URL,
} from './landmark-notes-v3.mjs';

let CURATED_POST_OVERRIDES = {};
let PLACE_INSPIRATION_V3 = {};
try {
  const curationMod = await import('./content-curation-v3.mjs');
  CURATED_POST_OVERRIDES = curationMod?.CURATED_POST_OVERRIDES || {};
  PLACE_INSPIRATION_V3 = curationMod?.PLACE_INSPIRATION_V3 || {};
} catch {
  // Optional Content Soul module; graceful empty fallback when not yet present
}

let CURATED_ATLAS_200_V3 = [];
try {
  const atlasMod = await import('./curated-atlas-200.mjs');
  if (Array.isArray(atlasMod?.CURATED_ATLAS_200_V3)) {
    CURATED_ATLAS_200_V3 = atlasMod.CURATED_ATLAS_200_V3;
  }
} catch {
  // Optional 200-entry Curated Global Atlas module
}

const HERO_PRIORITY_PLACES = [
  'everest',
  'fuji',
  'matterhorn',
  'soneva-jani-water-villa',
  'rome-colosseum',
  'paris',
  'riffelsee',
  'petra-treasury',
  'anacapa',
  'milford-sound',
];

const V3_OPENING_3D_IDS = [
  'soneva-villa-to-reef',
  'landmark-rome-colosseum',
  'everest-news-runners',
  'fuji-goraikokan-supply',
  'sport-matterhorn-hornli-ridge',
  'landmark-berlin-brandenburg-gate',
];

const V3_CURATED_LEGACY_LEAD_IDS = [
  'hida-tracks-through-the-lens',
  'landmark-petra-treasury',
  'riffelsee-two-mountain-outlines',
  'paris-inception-bridge',
  'landmark-osaka-shitennoji',
  'note-buenos-aires-balcony',
  'milford-tea-water',
  'jp-shimokitazawa-shelter-on-location',
];

const V3_DEMOTED_FROM_OPENING_IDS = new Set([
  'paris-rouelle-train',
  'anacapa-frenchys-cove',
  'seattle-ti6-comeback',
  'note-kappabashi-raspberry',
]);

const V3_LANDMARK_IDS = LANDMARK_FLAGSHIP_NOTES_V3.map((n) => n.id);

const COMMUNITY_VOICE_MAP = new Map(communityVoices.map((v) => [v.id, v]));

const VIBE_LANES = Object.freeze([
  '可钻入 3D',
  '电影巡礼',
  '二次元巡礼',
  '古迹与博物馆',
  '运动圣地',
  '山海与城市',
  '看海与潜游',
  '街巷与烟火',
  '山野与光影',
  '城市奇遇',
]);

function classifyStoryVideo(videoUrl) {
  if (!videoUrl) return { videoKind: null, videoBadgeLabel: null, maxInlineWidthPx: undefined };
  const normalized = String(videoUrl);
  if (normalized.includes('/field-edition/')) {
    return { videoKind: 'field-clip', videoBadgeLabel: '实拍短片', maxInlineWidthPx: 440 };
  }
  if (normalized.includes('paris-airport')) {
    return { videoKind: 'archival-motion', videoBadgeLabel: '历史构想短片', maxInlineWidthPx: 440 };
  }
  return { videoKind: 'portrait-loop', videoBadgeLabel: '现场动图', maxInlineWidthPx: 440 };
}

export function resolveAuthor(raw, curatedCreator = null) {
  if (curatedCreator && typeof curatedCreator === 'object' && curatedCreator.name) {
    return {
      id: curatedCreator.id || 'curated',
      name: curatedCreator.name,
      bio: curatedCreator.bio || curatedCreator.about || '',
      isEditorialDesk: false,
    };
  }
  const curatedKey = typeof curatedCreator === 'string' ? curatedCreator.trim() : '';
  const isRawDeskOrEmpty = !raw?.creator || raw.creator === 'desk';
  const hasKnownCuratedCreator = Boolean(
    curatedKey
    && curatedKey !== 'desk'
    && (COMMUNITY_VOICE_MAP.has(curatedKey) || Object.hasOwn(creators, curatedKey)),
  );
  const overrideCreator = hasKnownCuratedCreator
    ? curatedKey
    : (isRawDeskOrEmpty ? DESK_OBSERVATIONAL_REWRITES[raw?.id]?.creator : null);
  const rawKey = typeof (overrideCreator || raw?.creator) === 'string'
    ? (overrideCreator || raw?.creator).trim()
    : '';
  if (!overrideCreator && raw?.communityAuthor?.name) {
    return {
      id: raw.communityAuthor.id || rawKey || 'community',
      name: raw.communityAuthor.name,
      bio: raw.communityAuthor.bio || raw.communityAuthor.about || '',
      isEditorialDesk: false,
    };
  }
  if (rawKey && COMMUNITY_VOICE_MAP.has(rawKey)) {
    const v = COMMUNITY_VOICE_MAP.get(rawKey);
    return {
      id: v.id,
      name: v.name,
      bio: v.bio || '',
      isEditorialDesk: false,
    };
  }
  if (rawKey && Object.hasOwn(creators, rawKey) && rawKey !== 'desk') {
    const c = creators[rawKey];
    return {
      id: rawKey,
      name: c.name,
      bio: c.about || '',
      isEditorialDesk: false,
    };
  }
  return {
    id: 'desk',
    name: creators.desk.name,
    bio: creators.desk.about,
    isEditorialDesk: true,
  };
}

function resolveAspectBucket(url, isVideo = false) {
  if (isVideo) return '3:4';
  if (!url) return '4:3';
  return ASPECT_BUCKETS_BY_URL[url] || '4:3';
}

function resolveVibeLane({ id, category, format, title, place, has3DScene, explicitLane }) {
  if (explicitLane && VIBE_LANES.includes(explicitLane)) return explicitLane;
  const hay = `${category || ''} ${format || ''} ${title || ''}`;
  if (['paris-inception-bridge', 'rocky-follow-the-camera'].includes(id) || /电影|银幕/.test(hay)) {
    return '电影巡礼';
  }
  if (
    String(id || '').startsWith('jp-')
    || /影视与动漫|巡礼|动漫|动画/.test(hay)
    || id === 'hida-tracks-through-the-lens'
  ) {
    return '二次元巡礼';
  }
  if (/古迹|博物馆|世界遗产/.test(hay) || String(id || '').startsWith('landmark-')) {
    return '古迹与博物馆';
  }
  if (
    /海洋与潜水|海岛与度假/.test(category || '')
    || place?.category === 'diving'
    || place?.category === 'island'
  ) {
    return '看海与潜游';
  }
  if (
    /山野与攀登|自然观察/.test(category || '')
    || ['mountain', 'hiking', 'wilderness', 'polar'].includes(place?.category)
  ) {
    return '山野与光影';
  }
  if (/味道与餐桌|手艺与设计|茶馆|书店|市集|小吃/.test(hay)) {
    return '街巷与烟火';
  }
  if (has3DScene) {
    return '可钻入 3D';
  }
  return '城市奇遇';
}

function cleanDisplayTags(rawTags, { title, placeName, category, vibeLane, has3DScene, format }) {
  const candidates = Array.isArray(rawTags) ? rawTags : [];
  const cleaned = [];
  const seen = new Set();
  const normalizedTitle = String(title || '').trim();
  const isPureAsciiSlug = (s) => /^[a-z0-9_.-]+$/i.test(s);

  for (const tag of candidates) {
    const t = String(tag || '').replace(/^#/, '').trim();
    if (!t || t === normalizedTitle || isPureAsciiSlug(t)) continue;
    if (t.length > 14) continue;
    if (!seen.has(t)) {
      seen.add(t);
      cleaned.push(t);
    }
  }

  const fallbacks = [
    placeName ? String(placeName).split('·')[0].trim() : '',
    has3DScene ? '3D 现场' : '',
    category || '',
    vibeLane || '',
    format || '',
  ];
  for (const fb of fallbacks) {
    if (cleaned.length >= 3) break;
    const t = String(fb || '').trim();
    if (!t || t === normalizedTitle || isPureAsciiSlug(t) || t.length > 14 || seen.has(t)) continue;
    seen.add(t);
    cleaned.push(t);
  }
  return cleaned.slice(0, 4);
}

function reorderFrames(frames, curation) {
  if (!curation) return frames;
  let result = [...frames];
  if (Array.isArray(curation.frameOrder) && curation.frameOrder.length > 0) {
    const ordered = [];
    const used = new Set();
    for (const ref of curation.frameOrder) {
      const idx = typeof ref === 'number'
        ? ref
        : result.findIndex((f) => f.url === ref);
      if (idx >= 0 && idx < result.length && !used.has(idx)) {
        used.add(idx);
        ordered.push(result[idx]);
      }
    }
    for (let i = 0; i < result.length; i++) {
      if (!used.has(i)) ordered.push(result[i]);
    }
    result = ordered;
  }
  if (curation.coverUrl && typeof curation.coverUrl === 'string') {
    const existingIdx = result.findIndex((f) => f.url === curation.coverUrl);
    if (existingIdx > 0) {
      const [picked] = result.splice(existingIdx, 1);
      result.unshift(picked);
    } else if (existingIdx === -1) {
      result.unshift({
        url: curation.coverUrl,
        alt: result[0]?.alt || '',
        caption: result[0]?.caption || '',
        position: curation.focalPoint || result[0]?.position || '50% 44%',
        credit: result[0]?.credit || '',
      });
    }
  }
  return result;
}

export function createStoryRegistry(destinationRegistry, defaultStorage = null) {
  const unlockedWorld = getExplorationProgress([], { passport: true, highAltitudeMeters: 8000 });
  const rawStories = getStoryFeed(unlockedWorld.places || WORLD_PLACES);

  function buildNormalizedNote(raw, index, { isFlagshipLandmark = false } = {}) {
    const place = destinationRegistry.getById(raw.placeId);
    const curation = CURATED_POST_OVERRIDES[raw.id] || null;
    const deskRewrite = DESK_OBSERVATIONAL_REWRITES[raw.id] || null;
    const authorMeta = resolveAuthor(raw, curation?.creator);

    let frames = [];
    if (Array.isArray(raw.feedFrames) && raw.feedFrames.length > 0) {
      for (const f of raw.feedFrames) {
        if (f?.image) {
          frames.push({
            url: f.image,
            alt: f.imageAlt || raw.title,
            caption: f.text || f.caption || raw.caption || '',
            position: f.position || raw.imagePosition || '50% 44%',
            credit: f.credit || raw.imageCredit || '',
          });
        }
      }
    }
    if (!frames.length) {
      const leadUrl = raw.photoLead?.image || raw.image || place?.hero?.url || '';
      if (leadUrl) {
        frames.push({
          url: leadUrl,
          alt: raw.photoLead?.imageAlt || raw.imageAlt || raw.title,
          caption: raw.photoLead?.caption || raw.imageCaption || raw.caption || '',
          position: raw.imagePosition || place?.hero?.position || '50% 44%',
          credit: raw.photoLead?.imageCredit || raw.imageCredit || place?.hero?.credit || '',
        });
      }
      if (Array.isArray(raw.beats)) {
        for (const beat of raw.beats) {
          if (beat?.image && !frames.some((existing) => existing.url === beat.image)) {
            frames.push({
              url: beat.image,
              alt: beat.imageAlt || beat.title || raw.title,
              caption: beat.caption || beat.frameLabel || beat.title || '',
              position: '50% 44%',
              credit: beat.imageCredit || '',
            });
          }
        }
      }
    }
    frames = reorderFrames(frames, curation);
    const isSyntheticOrSvg = (u) => {
      const s = String(u || '').toLowerCase();
      return s.includes('/story-issue/walk-') || s.endsWith('.svg');
    };
    frames = frames.filter((f) => f?.url && !isSyntheticOrSvg(f.url));
    if (!frames.length && place?.hero?.url) {
      frames.push({
        url: place.hero.url,
        alt: place.shortName || place.name || raw.title,
        caption: raw.caption || place.teaser || '',
        position: place.hero.position || '50% 46%',
        credit: place.hero.credit || '',
      });
    }

    // Strip empty beats (`!(b.title || b.text)`) and always surface body text
    const rawBeats = Array.isArray(raw.beats) ? raw.beats : (Array.isArray(raw.deepBeats) ? raw.deepBeats : []);
    const nonEmptyBeats = rawBeats
      .filter((b) => Boolean((b?.title && String(b.title).trim()) || (b?.text && String(b.text).trim())))
      .map((b) => {
        const cleanImg = b.image && !isSyntheticOrSvg(b.image) ? b.image : null;
        return {
          title: String(b.title || '').trim(),
          text: String(b.text || '').trim(),
          ...(cleanImg ? { image: cleanImg } : {}),
          ...(cleanImg && b.caption ? { caption: b.caption } : {}),
          ...(cleanImg && b.imageAlt ? { imageAlt: b.imageAlt } : {}),
          ...(cleanImg && b.imageCredit ? { imageCredit: b.imageCredit } : {}),
        };
      });

    const authorNote = String(raw.authorNote || raw.communityPost?.body || '').trim();
    const isRawDesk = !raw.communityPost && (!raw.creator || raw.creator === 'desk');
    const rewrittenVoice = (isRawDesk ? deskRewrite?.voiceNote : null) || null;
    const voiceNote = String(
      curation?.voiceNote
      || rewrittenVoice
      || raw.voiceNote
      || authorNote
      || raw.lead
      || raw.dek
      || nonEmptyBeats[0]?.text
      || place?.description
      || '走进实地场景，对照影像记录观察此刻的空间与光影。'
    ).trim();

    const beats = nonEmptyBeats.length > 0
      ? nonEmptyBeats
      : [
          {
            title: raw.format || '现场手记',
            text: voiceNote,
          },
        ];

    const expandedVisit = EXPANDED_FIELD_VISITS[raw.id] || null;
    const rawFieldVisit = raw.fieldVisit || expandedVisit || null;
    const routeId = rawFieldVisit?.routeId || raw.routeId || null;
    const normalizedFieldVisit = rawFieldVisit && typeof rawFieldVisit === 'object'
      ? Object.freeze({
          ...rawFieldVisit,
          routeId: rawFieldVisit.routeId || raw.routeId || null,
          token: String(rawFieldVisit.token || rawFieldVisit.storyId || raw.id || `visit-${index}`),
        })
      : null;

    const matchedExperience = raw.experienceId
      ? place?.experiences?.find((e) => e.id === raw.experienceId)
      : routeId
        ? place?.experiences?.find((e) => e.trailId === routeId || e.id === `trail-${routeId}` || e.id === routeId)
        : null;
    const targetExperience = matchedExperience || place?.primaryExperience || null;
    const has3DScene = Boolean(place?.has3DScene);
    const { videoKind, videoBadgeLabel, maxInlineWidthPx } = classifyStoryVideo(raw.video);

    const displayTitle = String(curation?.title || (authorMeta.isEditorialDesk && deskRewrite?.title) || raw.title || '').trim();
    const displayDek = String(curation?.voiceNote || rewrittenVoice || authorNote || raw.dek || raw.lead || raw.articleCaptions?.[0] || place?.teaser || voiceNote).trim();
    const placeName = raw.placeName || place?.shortName || place?.name || '探索现场';
    const category = raw.category || '自然观察';
    const format = raw.format || (raw.communityPost ? '行者手记' : '现场特写');
    const vibeLane = resolveVibeLane({
      id: raw.id,
      category,
      format,
      title: displayTitle,
      place,
      has3DScene,
      explicitLane: raw.vibeLane || curation?.vibeLane,
    });

    const tags = cleanDisplayTags(
      curation?.tags || [...(deskRewrite?.tags || []), ...(Array.isArray(raw.tags) ? raw.tags : [])],
      { title: displayTitle, placeName, category, vibeLane, has3DScene, format }
    );

    const focalPoint = curation?.focalPoint || deskRewrite?.focalPoint || raw.focalPoint || frames[0]?.position || place?.hero?.position || '50% 44%';
    const media = [];
    if (raw.video) {
      media.push({
        kind: 'video',
        url: raw.video,
        posterUrl: frames[0]?.url || place?.hero?.url || '',
        aspectBucket: '3:4',
        focalPoint,
        maxInlineWidthPx: maxInlineWidthPx || 440,
        alt: frames[0]?.alt || displayTitle,
        caption: frames[0]?.caption || '',
        credit: frames[0]?.credit || raw.imageCredit || '',
      });
    }
    for (const f of frames) {
      media.push({
        kind: 'image',
        url: f.url,
        aspectBucket: raw.aspectBucket || resolveAspectBucket(f.url, false),
        focalPoint: f.position || focalPoint,
        alt: f.alt || displayTitle,
        caption: f.caption || '',
        credit: f.credit || '',
      });
    }

    const ctaLabel = String(
      curation?.ctaLabel
      || deskRewrite?.ctaLabel
      || normalizedFieldVisit?.actionLabel
      || targetExperience?.entryLabel
      || '走进 3D 现场'
    ).trim();

    const spatialPortal = has3DScene && targetExperience
      ? Object.freeze({
          placeId: raw.placeId,
          experienceId: targetExperience.id,
          entryMode: normalizedFieldVisit ? 'direct-match' : 'aperture-portal',
          ctaLabel,
          ...(normalizedFieldVisit ? { fieldVisit: normalizedFieldVisit } : {}),
        })
      : null;

    const provenance = Object.freeze({
      credit: String(
        curation?.provenance?.credit
        || raw.provenance?.credit
        || raw.imageCredit
        || raw.source?.name
        || place?.hero?.credit
        || ''
      ).trim(),
      sourceUrl: String(
        curation?.provenance?.sourceUrl
        || raw.provenance?.sourceUrl
        || raw.source?.url
        || raw.imageSource?.url
        || place?.hero?.sourceUrl
        || ''
      ).trim(),
      historyNote: String(
        curation?.provenance?.historyNote
        || raw.provenance?.historyNote
        || ''
      ).trim(),
    });

    const spotCheats = Array.isArray(curation?.spotCheats)
      ? curation.spotCheats
      : normalizedFieldVisit
        ? [{ label: ctaLabel, fieldVisit: normalizedFieldVisit }]
        : [];

    const sourceKind = isFlagshipLandmark || !authorMeta.isEditorialDesk ? 'curated-ugc' : 'editorial-archive';

    const countryName = String(raw.countryName || place?.countryName || '').trim();
    const region = String(raw.region || place?.region || 'asia').trim();
    const lat = Number.isFinite(raw.lat) ? raw.lat : (place?.lat ?? 27.988);
    const lon = Number.isFinite(raw.lon) ? raw.lon : (place?.lon ?? 86.925);

    const searchBlob = [
      displayTitle,
      raw.title,
      displayDek,
      raw.dek,
      raw.lead,
      voiceNote,
      authorMeta.name,
      placeName,
      place?.name,
      countryName,
      category,
      vibeLane,
      ...tags,
      ...(Array.isArray(raw.tags) ? raw.tags : []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return Object.freeze({
      id: raw.id || `story-${index}`,
      index,
      sourceKind,
      isCommunityNote: !authorMeta.isEditorialDesk || isFlagshipLandmark,
      placeId: raw.placeId,
      routeId,
      fieldVisit: normalizedFieldVisit,
      placeName,
      countryName,
      region,
      lat,
      lon,
      has3DScene,
      primaryExperienceId: targetExperience?.id || null,
      primaryExperienceLabel: ctaLabel,
      category,
      format,
      vibeLane,
      title: displayTitle,
      dek: displayDek,
      voiceNote,
      authorNote: voiceNote,
      authorId: authorMeta.id,
      authorName: authorMeta.name,
      authorBio: authorMeta.bio,
      author: Object.freeze({
        id: authorMeta.id,
        name: authorMeta.name,
        bio: authorMeta.bio,
        avatarSeed: authorMeta.id,
        ...(authorMeta.isEditorialDesk ? { badge: '档案考据' } : {}),
      }),
      tags: Object.freeze(tags),
      aspectBucket: media[0]?.aspectBucket || '4:3',
      focalPoint,
      media: Object.freeze(media),
      spatialPortal,
      spotCheats: Object.freeze(spotCheats),
      frames: Object.freeze(frames),
      beats: Object.freeze(beats),
      deepBeats: Object.freeze(beats),
      provenance,
      videoUrl: raw.video || null,
      videoKind,
      videoBadgeLabel,
      maxInlineWidthPx: maxInlineWidthPx || null,
      feedFilm: Boolean(raw.feedFilm || raw.video),
      sourceName: provenance.credit,
      sourceUrl: provenance.sourceUrl,
      searchBlob,
    });
  }

  const rawMapped = rawStories.map((raw, index) => buildNormalizedNote(raw, index));
  const landmarkNotes = LANDMARK_FLAGSHIP_NOTES_V3.map((raw, idx) =>
    buildNormalizedNote(raw, rawMapped.length + idx, { isFlagshipLandmark: true })
  );
  const curatedAtlasNotes = CURATED_ATLAS_200_V3.map((raw, idx) =>
    buildNormalizedNote(raw, rawMapped.length + landmarkNotes.length + idx, { isFlagshipLandmark: true })
  );

  // Build curated editorial rhythm for v2 `getAll()` (preserving exact 184-story contract & Everest [0])
  const pickedIds = new Set();
  const leadEditorial = [];
  for (const heroPlaceId of HERO_PRIORITY_PLACES) {
    const match = rawMapped.find((s) => s.placeId === heroPlaceId && s.frames[0]?.url && !pickedIds.has(s.id));
    if (match) {
      pickedIds.add(match.id);
      leadEditorial.push(match);
    }
  }
  const stories = [...leadEditorial, ...rawMapped.filter((s) => !pickedIds.has(s.id))];

  const byId = new Map([...stories, ...landmarkNotes, ...curatedAtlasNotes].map((s) => [s.id, s]));
  const byPlace = new Map();
  for (const s of [...landmarkNotes, ...curatedAtlasNotes, ...stories]) {
    if (!s.placeId) continue;
    if (!byPlace.has(s.placeId)) byPlace.set(s.placeId, []);
    byPlace.get(s.placeId).push(s);
  }

  const categoryCounts = new Map();
  for (const s of stories) {
    categoryCounts.set(s.category, (categoryCounts.get(s.category) || 0) + 1);
  }
  const sortedTopics = [...categoryCounts.entries()]
    .sort((a, b) => b[1] - a[1]);

  const categories = ['全部', '可进 3D 现场', ...sortedTopics.map(([cat]) => cat)];

  function mapUserPostToStoryNoteV3(ugc, idx) {
    const place = destinationRegistry.getById(ugc.placeId);
    const exp = (ugc.experienceId && place?.experiences?.find((e) => e.id === ugc.experienceId))
      || place?.primaryExperience
      || null;
    const mediaUrl = ugc.imageDataUrl || ugc.coverUrl || place?.hero?.url || './assets/photography/everest-card.webp';
    const aspectBucket = ugc.aspectBucket || resolveAspectBucket(mediaUrl, false);
    const focalPoint = ugc.focalPoint || '50% 44%';
    const fieldVisit = ugc.fieldVisit && typeof ugc.fieldVisit === 'object'
      ? Object.freeze({ ...ugc.fieldVisit, token: ugc.fieldVisit.token || ugc.id })
      : null;
    const ctaLabel = fieldVisit ? '钻进同款机位' : (exp?.entryLabel || '走进 3D 现场');
    const has3DScene = Boolean(place?.has3DScene);
    const cleanTags = cleanDisplayTags(ugc.tags, {
      title: ugc.title,
      placeName: ugc.placeName || place?.shortName || place?.name,
      category: '实地快门',
      vibeLane: ugc.vibeLane || '可钻入 3D',
      has3DScene,
      format: '我的实拍',
    });

    const frames = Object.freeze([
      {
        url: mediaUrl,
        alt: ugc.title || '3D 现场实拍',
        caption: ugc.stageLabel || ugc.placeName || '',
        position: focalPoint,
        credit: '本地取景器实拍',
      },
    ]);

    const beats = Object.freeze([
      {
        title: ugc.stageLabel ? `机位 · ${ugc.stageLabel}` : '现场快门记录',
        text: ugc.voiceNote || '在三维现场留下的这一刻取景。',
      },
    ]);

    return Object.freeze({
      id: ugc.id,
      index: -1 - idx,
      sourceKind: 'user-published',
      isCommunityNote: true,
      placeId: ugc.placeId,
      routeId: fieldVisit?.routeId || null,
      fieldVisit,
      placeName: ugc.placeName || place?.shortName || place?.name || '探索现场',
      countryName: ugc.countryName || place?.countryName || '',
      lat: place?.lat ?? 27.988,
      lon: place?.lon ?? 86.925,
      has3DScene,
      primaryExperienceId: exp?.id || null,
      primaryExperienceLabel: ctaLabel,
      category: '可进 3D 现场',
      format: '我的实拍',
      vibeLane: ugc.vibeLane || '可钻入 3D',
      title: ugc.title,
      dek: ugc.voiceNote,
      voiceNote: ugc.voiceNote,
      authorNote: ugc.voiceNote,
      authorId: 'local-user',
      authorName: '我（现场实拍）',
      authorBio: '来自 3D 现场取景器的即时实拍记录',
      author: Object.freeze({
        id: 'local-user',
        name: '我（现场实拍）',
        bio: '来自 3D 现场取景器的即时实拍记录',
        avatarSeed: 'local-user',
        badge: '我的实拍',
      }),
      tags: Object.freeze(cleanTags),
      aspectBucket,
      focalPoint,
      media: Object.freeze([
        {
          kind: 'image',
          url: mediaUrl,
          aspectBucket,
          focalPoint,
          alt: ugc.title,
          caption: ugc.stageLabel || '',
          credit: '本地取景器实拍',
        },
      ]),
      spatialPortal: has3DScene && exp
        ? Object.freeze({
            placeId: ugc.placeId,
            experienceId: exp.id,
            entryMode: fieldVisit ? 'direct-match' : 'aperture-portal',
            ctaLabel,
            ...(fieldVisit ? { fieldVisit } : {}),
          })
        : null,
      spotCheats: Object.freeze(fieldVisit ? [{ label: ctaLabel, fieldVisit }] : []),
      frames,
      beats,
      deepBeats: beats,
      provenance: Object.freeze({
        credit: 'MockLife 3D 现场取景器实拍（本机存储）',
        sourceUrl: '',
        historyNote: '',
      }),
      videoUrl: null,
      videoKind: null,
      videoBadgeLabel: null,
      maxInlineWidthPx: null,
      feedFilm: false,
      sourceName: '本机 3D 快门实拍',
      sourceUrl: '',
      createdAt: ugc.createdAt || null,
      searchBlob: [ugc.title, ugc.voiceNote, ugc.placeName, place?.name, ...cleanTags]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
    });
  }

  function getUserNotesV3(storageOverride = defaultStorage) {
    const rawPosts = storageOverride?.loadUgcPosts?.() || [];
    return rawPosts.map((post, idx) => mapUserPostToStoryNoteV3(post, idx));
  }

  function getV3FeedNotes(storageOverride = defaultStorage) {
    const userNotes = getUserNotesV3(storageOverride);
    const poolById = new Map([...stories, ...landmarkNotes, ...curatedAtlasNotes].map((s) => [s.id, s]));
    const placedIds = new Set();
    const pushUnique = (target, note) => {
      if (note && !placedIds.has(note.id)) {
        placedIds.add(note.id);
        target.push(note);
      }
    };

    // 1. Opening showcase: weave the 4 ready 3D flagships with the first 16 diverse Curated Atlas 200 posts
    const opening = [];
    const opening3D = V3_OPENING_3D_IDS.map((id) => poolById.get(id)).filter(Boolean);
    const atlasLead = curatedAtlasNotes.slice(0, 16);
    for (let i = 0; i < Math.max(opening3D.length, Math.ceil(atlasLead.length / 4)); i++) {
      if (opening3D[i]) pushUnique(opening, opening3D[i]);
      for (const note of atlasLead.slice(i * 4, i * 4 + 4)) {
        pushUnique(opening, note);
      }
    }

    // 2. Remaining Curated Atlas 200 interleaved with upgraded legacy leads & remaining landmarks
    const legacyLeads = [
      ...V3_CURATED_LEGACY_LEAD_IDS.map((id) => poolById.get(id)).filter(Boolean),
      ...V3_LANDMARK_IDS.map((id) => poolById.get(id)).filter(Boolean),
    ].filter((n) => !placedIds.has(n.id));
    const atlasRest = curatedAtlasNotes.filter((n) => !placedIds.has(n.id));
    const restPrimary = stories.filter((s) => !placedIds.has(s.id) && !V3_DEMOTED_FROM_OPENING_IDS.has(s.id));
    const restDemoted = stories.filter((s) => !placedIds.has(s.id) && V3_DEMOTED_FROM_OPENING_IDS.has(s.id));
    const legacyStream = [...legacyLeads, ...restPrimary];

    const braided = [];
    let aIdx = 0;
    let lIdx = 0;
    while (aIdx < atlasRest.length || lIdx < legacyStream.length) {
      for (let k = 0; k < 4 && aIdx < atlasRest.length; k++) {
        pushUnique(braided, atlasRest[aIdx++]);
      }
      if (lIdx < legacyStream.length) {
        pushUnique(braided, legacyStream[lIdx++]);
      }
    }
    for (const d of restDemoted) {
      pushUnique(braided, d);
    }

    return [...userNotes, ...opening, ...braided];
  }

  function filter({ category = '全部', query = '', savedIds = null } = {}) {
    const q = String(query || '').trim().toLowerCase();
    const savedSet = savedIds ? new Set(savedIds) : null;
    return stories.filter((s) => {
      if (savedSet && !savedSet.has(s.id)) return false;
      if (category === '可进 3D 现场' && !s.has3DScene) return false;
      if (category && category !== '全部' && category !== '可进 3D 现场' && s.category !== category) return false;
      if (q && !s.searchBlob.includes(q)) return false;
      return true;
    });
  }

  return {
    getAll: () => stories,
    getV3FeedNotes,
    getFlagshipLandmarkNotes: () => landmarkNotes,
    getVibeLanes: () => VIBE_LANES,
    getPlaceInspiration: (placeId) => (
      placeId && Object.hasOwn(PLACE_INSPIRATION_V3, placeId)
        ? PLACE_INSPIRATION_V3[placeId]
        : null
    ),
    getById: (id, storageOverride = defaultStorage) => {
      if (!id) return null;
      const found = byId.get(id);
      if (found) return found;
      return getUserNotesV3(storageOverride).find((n) => n.id === id) || null;
    },
    getByPlace: (placeId, storageOverride = defaultStorage) => {
      if (!placeId) return [];
      const userMatches = getUserNotesV3(storageOverride).filter((n) => n.placeId === placeId);
      const baseMatches = byPlace.get(placeId) || [];
      return [...userMatches, ...baseMatches];
    },
    getCategories: () => categories,
    getTopicCounts: () => sortedTopics,
    getPlayableStoryCount: () => stories.filter((s) => s.has3DScene).length,
    filter,
  };
}
