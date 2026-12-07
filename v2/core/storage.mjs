/**
 * Versioned local persistence adapter.
 * Bridges legacy saves (Everest checkpoints, saved stories, loadouts) while storing
 * the unified Passport stamps, Exploration Wishlist, and Field Photo Journals.
 */
const KEYS = Object.freeze({
  PROFILE: 'mocklife.v2.profile',
  PASSPORT: 'mocklife.v2.passport',
  WISHLIST: 'mocklife.v2.wishlist',
  JOURNALS: 'mocklife.v2.journals',
  JOURNALS_INIT: 'mocklife.v2.journals.initialized',
  SAVED_STORIES: 'mocklife.story-saves.v1',
  AUDIO_MUTED: 'mocklife-everest-muted',
  LEGACY_HISTORY: 'mocklife-history-v11',
  LEGACY_EVEREST_JOURNEY: 'mocklife-everest-journey-v3',
  LEGACY_LOADOUTS: 'mocklife-loadouts-v1',
  UGC_POSTS: 'mocklife.v3.ugc_posts',
  REACTIONS: 'mocklife.v3.reactions',
  USER_NOTES: 'mocklife.v3.user_notes',
  THEME_MODE: 'mocklife.v3.theme',
});

const MAX_JOURNALS = 24;
const MAX_UGC_POSTS = 24;
const MAX_USER_NOTES = 60;

const EVEREST_STAGE_LABELS = Object.freeze({
  camp: '大本营',
  trail: '冰瀑路口',
  bridge: '冰缝梯桥',
  climb: '昆布冰壁',
  summit: '峰顶',
});

export function formatStampDate(raw) {
  if (!raw) {
    const d = new Date();
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  }
  const m = String(raw).trim().match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) {
    return `${m[1]}.${m[2].padStart(2, '0')}.${m[3].padStart(2, '0')}`;
  }
  return String(raw).split(' ')[0] || '2026.11.26';
}

function resolveDefaultStorage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

export function createStorageAdapter(providedStorage = undefined) {
  const backingStorage = providedStorage === undefined ? resolveDefaultStorage() : providedStorage;
  const memoryFallback = new Map();

  function safeGet(key) {
    try {
      const val = backingStorage?.getItem?.(key);
      if (val != null) return val;
    } catch {
      // Restricted / private mode SecurityError -> fall back to in-memory map
    }
    return memoryFallback.has(key) ? memoryFallback.get(key) : null;
  }

  function safeSet(key, value) {
    const str = String(value);
    memoryFallback.set(key, str);
    try {
      if (backingStorage?.setItem) {
        backingStorage.setItem(key, str);
      }
      return true;
    } catch {
      return false;
    }
  }

  function readJSON(key, fallback) {
    try {
      const raw = safeGet(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      return safeSet(key, JSON.stringify(value));
    } catch {
      return false;
    }
  }

  const storage = { getItem: safeGet, setItem: safeSet };

  function loadProfile() {
    const base = readJSON(KEYS.PROFILE, null);
    const savedLoadouts = readJSON(KEYS.LEGACY_LOADOUTS, []);
    return {
      bodyId: base?.bodyId === 'endurance' ? 'endurance' : 'agile',
      techniqueId: base?.techniqueId === 'practiced' ? 'practiced' : 'guided',
      everestVariant: base?.everestVariant === 'winter' ? 'winter' : 'summer',
      everestPreset: ['warm', 'light', 'grip'].includes(base?.everestPreset) ? base.everestPreset : 'warm',
      everestLoadout: base?.everestLoadout || null,
      diveLoadout: base?.diveLoadout || { mask: 'clear', fins: 'agile', camera: true },
      savedLoadouts: Array.isArray(savedLoadouts) ? savedLoadouts : [],
    };
  }

  function saveProfile(profile) {
    const clean = {
      bodyId: profile.bodyId === 'endurance' ? 'endurance' : 'agile',
      techniqueId: profile.techniqueId === 'practiced' ? 'practiced' : 'guided',
      everestVariant: profile.everestVariant === 'winter' ? 'winter' : 'summer',
      everestPreset: profile.everestPreset || 'warm',
      everestLoadout: profile.everestLoadout || null,
      diveLoadout: profile.diveLoadout || { mask: 'clear', fins: 'agile', camera: true },
    };
    if (Array.isArray(profile.savedLoadouts)) {
      writeJSON(KEYS.LEGACY_LOADOUTS, profile.savedLoadouts);
    }
    return writeJSON(KEYS.PROFILE, clean);
  }

  function loadWishlist() {
    const list = readJSON(KEYS.WISHLIST, []);
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : [];
  }

  function toggleWishlist(placeId) {
    const current = new Set(loadWishlist());
    const added = !current.has(placeId);
    if (added) current.add(placeId);
    else current.delete(placeId);
    const next = [...current];
    writeJSON(KEYS.WISHLIST, next);
    return { added, wishlist: next };
  }

  function loadSavedStories() {
    const raw = readJSON(KEYS.SAVED_STORIES, []);
    return Array.isArray(raw) ? raw.filter((id) => typeof id === 'string') : [];
  }

  function toggleSavedStory(storyId) {
    const current = new Set(loadSavedStories());
    const saved = !current.has(storyId);
    if (saved) current.add(storyId);
    else current.delete(storyId);
    const next = [...current];
    writeJSON(KEYS.SAVED_STORIES, next);
    return { saved, savedStories: next };
  }

  function loadJournals() {
    const rows = readJSON(KEYS.JOURNALS, null);
    if (Array.isArray(rows) && (rows.length > 0 || storage.getItem(KEYS.JOURNALS_INIT) === '1')) {
      return rows;
    }

    // Seed once from legacy Everest history or checkpoint so returning players see their history
    const legacy = readJSON(KEYS.LEGACY_HISTORY, []);
    const seeded = [];
    if (Array.isArray(legacy)) {
      for (const item of legacy.slice(0, 8)) {
        if (!item || typeof item !== 'object') continue;
        seeded.push({
          id: item.id || `legacy-${seeded.length}`,
          placeId: item.locationId || 'everest',
          placeName: '珠穆朗玛峰',
          countryName: '中国 / 尼泊尔边境',
          region: 'asia',
          mode: item.mode || 'everest-3d',
          title: item.title || (item.summit ? '登顶珠穆朗玛峰' : '珠峰南坡探索记录'),
          summary: item.endReason || (Array.isArray(item.facts) ? item.facts[0] : '完成一段高海拔实地探索'),
          elevationM: item.summit ? 8848.86 : 5256,
          completed: Boolean(item.summit || item.outcome === 'complete'),
          createdAt: item.time || '2026-11-25',
          imageDataUrl: null,
          coverUrl: './assets/photography/everest-card.webp',
        });
      }
    }
    const checkpoint = readJSON(KEYS.LEGACY_EVEREST_JOURNEY, null);
    if (checkpoint?.stage && !seeded.length) {
      const stageLabel = EVEREST_STAGE_LABELS[checkpoint.stage] || '南坡营地';
      seeded.push({
        id: 'everest-checkpoint',
        placeId: 'everest',
        placeName: '珠穆朗玛峰',
        countryName: '中国 / 尼泊尔边境',
        region: 'asia',
        mode: 'everest-3d',
        title: checkpoint.finished ? '成功登顶珠峰 · 8,848.86m' : `抵达珠峰 · ${stageLabel}`,
        summary: checkpoint.finished ? '从大本营跨越冰瀑，完成固定绳冲顶。' : '已保存远征阶段进度，可随时续玩。',
        elevationM: checkpoint.finished ? 8848.86 : 5256,
        completed: Boolean(checkpoint.finished),
        createdAt: '2026.11.25',
        imageDataUrl: null,
        coverUrl: './assets/photography/everest-card.webp',
      });
    }
    return seeded;
  }

  function mergePassportStampRecord(prev, entry) {
    const elev = Number.isFinite(entry.elevationM) ? Number(entry.elevationM) : null;
    const prevMax = Number.isFinite(prev?.maxElevationM) ? prev.maxElevationM : null;
    const prevMin = Number.isFinite(prev?.minElevationM) ? prev.minElevationM : null;
    const nextMax = elev != null ? (prevMax != null ? Math.max(prevMax, elev) : elev) : prevMax;
    const nextMin = elev != null ? (prevMin != null ? Math.min(prevMin, elev) : elev) : prevMin;
    const visitDate = formatStampDate(entry.lastVisitedAt || entry.createdAt);

    return {
      placeId: entry.placeId,
      placeName: entry.placeName || prev?.placeName || entry.placeId,
      countryName: entry.countryName || prev?.countryName || '',
      region: entry.region || prev?.region || 'asia',
      everCompleted: Boolean(prev?.everCompleted || prev?.completed || entry.everCompleted || entry.completed),
      maxElevationM: nextMax,
      minElevationM: nextMin,
      firstVisitedAt: prev?.firstVisitedAt || formatStampDate(entry.firstVisitedAt || entry.createdAt),
      lastVisitedAt: visitDate,
      visitCount: (Number.isFinite(prev?.visitCount) ? prev.visitCount : 0) + 1,
    };
  }

  function loadPassportStamps() {
    const stored = readJSON(KEYS.PASSPORT, null);
    if (Array.isArray(stored)) {
      return stored;
    }
    if (stored && typeof stored === 'object') {
      return Object.values(stored);
    }

    // Backfill once from existing or legacy-seeded journals so returning explorers keep all earned stamps
    const initialJournals = loadJournals();
    if (!initialJournals.length) return [];
    const byPlace = {};
    for (const j of [...initialJournals].reverse()) {
      if (!j?.placeId) continue;
      byPlace[j.placeId] = mergePassportStampRecord(byPlace[j.placeId], j);
    }
    const list = Object.values(byPlace).reverse();
    writeJSON(KEYS.PASSPORT, list);
    return list;
  }

  function recordPassportStamp(entry) {
    if (!entry?.placeId) return loadPassportStamps();
    const existing = loadPassportStamps();
    const prev = existing.find((s) => s.placeId === entry.placeId) || null;
    const updated = mergePassportStampRecord(prev, entry);
    const next = [updated, ...existing.filter((s) => s.placeId !== entry.placeId)];
    writeJSON(KEYS.PASSPORT, next);
    return next;
  }

  function addJournal(entry) {
    const existing = loadJournals();
    const nowStamp = `${formatStampDate()} ${new Date().toTimeString().slice(0, 5)}`;
    const record = {
      id: entry.id || `jnl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      placeId: entry.placeId,
      placeName: entry.placeName || entry.placeId,
      countryName: entry.countryName || '',
      region: entry.region || 'asia',
      coordinates: entry.coordinates || null,
      mode: entry.mode || 'scenic-roam',
      title: entry.title || `${entry.placeName} · 现场手记`,
      summary: entry.summary || '亲自走进三维现场，留下此刻观察。',
      elevationM: Number.isFinite(entry.elevationM) ? entry.elevationM : null,
      durationSec: Number.isFinite(entry.durationSec) ? entry.durationSec : null,
      completed: Boolean(entry.completed),
      createdAt: entry.createdAt ? String(entry.createdAt) : nowStamp,
      imageDataUrl: entry.imageDataUrl || null,
      coverUrl: entry.coverUrl || null,
    };
    // Ensure existing/seeded journals are stamped into independent Passport store before modifying ring buffer
    loadPassportStamps();
    recordPassportStamp(record);
    const next = [record, ...existing.filter((item) => item.id !== record.id)].slice(0, MAX_JOURNALS);
    storage.setItem(KEYS.JOURNALS_INIT, '1');
    if (!writeJSON(KEYS.JOURNALS, next)) {
      // Quota fallback: trim older base64 snapshots while preserving metadata
      const compact = next.map((item, idx) => (idx > 6 ? { ...item, imageDataUrl: null } : item));
      writeJSON(KEYS.JOURNALS, compact);
      return { record, journals: compact };
    }
    return { record, journals: next };
  }

  function deleteJournal(journalId) {
    // Ensure Passport stamps are materialized before deleting any Polaroid photo from the 24-card buffer
    loadPassportStamps();
    const existing = loadJournals();
    const index = existing.findIndex((item) => item.id === journalId);
    const removed = index >= 0 ? existing[index] : null;
    const next = existing.filter((item) => item.id !== journalId);
    storage.setItem(KEYS.JOURNALS_INIT, '1');
    writeJSON(KEYS.JOURNALS, next);
    return { removed, index, journals: next };
  }

  function restoreJournal(record, index = 0) {
    if (!record || typeof record !== 'object' || !record.id) return { journals: loadJournals() };
    const existing = loadJournals().filter((item) => item.id !== record.id);
    const insertAt = Math.max(0, Math.min(existing.length, Number.isFinite(index) ? index : 0));
    const next = [...existing.slice(0, insertAt), record, ...existing.slice(insertAt)].slice(0, MAX_JOURNALS);
    storage.setItem(KEYS.JOURNALS_INIT, '1');
    writeJSON(KEYS.JOURNALS, next);
    return { restored: record, journals: next };
  }

  function loadEverestCheckpoint() {
    return readJSON(KEYS.LEGACY_EVEREST_JOURNEY, null);
  }

  function isMuted() {
    return storage.getItem(KEYS.AUDIO_MUTED) === '1';
  }

  function setMuted(muted) {
    storage.setItem(KEYS.AUDIO_MUTED, muted ? '1' : '0');
    return Boolean(muted);
  }

  function loadUgcPosts() {
    const raw = readJSON(KEYS.UGC_POSTS, []);
    return Array.isArray(raw) ? raw.filter((item) => item && typeof item === 'object' && item.id) : [];
  }

  function publishUgcPost(post) {
    if (!post || typeof post !== 'object') return { post: null, posts: loadUgcPosts() };
    const existing = loadUgcPosts();
    const cleanTags = Array.isArray(post.tags)
      ? [...new Set(post.tags.map((t) => String(t || '').replace(/^#/, '').trim()).filter(Boolean))].slice(0, 6)
      : [];
    const record = {
      id: String(post.id || `ugc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`),
      sourceKind: 'user-published',
      placeId: String(post.placeId || 'everest'),
      placeName: String(post.placeName || post.placeId || '探索现场'),
      countryName: String(post.countryName || ''),
      experienceId: post.experienceId ? String(post.experienceId) : null,
      title: String(post.title || `${post.placeName || '现场'} · 快门手记`).trim().slice(0, 60),
      voiceNote: String(post.voiceNote || post.note || post.body || post.summary || '在三维现场留下的这一刻取景。').trim(),
      tags: cleanTags.length ? cleanTags : ['现场实拍', '同款机位'],
      vibeLane: String(post.vibeLane || '可钻入 3D'),
      imageDataUrl: post.imageDataUrl || post.mediaUrl || null,
      coverUrl: post.coverUrl || null,
      aspectBucket: ['3:4', '1:1', '4:3', '16:10'].includes(post.aspectBucket) ? post.aspectBucket : '4:3',
      focalPoint: String(post.focalPoint || '50% 44%'),
      fieldVisit: post.fieldVisit && typeof post.fieldVisit === 'object' ? { ...post.fieldVisit } : null,
      spatialPortal: post.spatialPortal && typeof post.spatialPortal === 'object'
        ? { ...post.spatialPortal }
        : {
            placeId: String(post.placeId || 'everest'),
            experienceId: post.experienceId ? String(post.experienceId) : null,
            entryMode: post.fieldVisit ? 'direct-match' : 'aperture-portal',
            ctaLabel: post.fieldVisit ? '钻进同款机位' : '走进 3D 现场',
            ...(post.fieldVisit ? { fieldVisit: { ...post.fieldVisit } } : {}),
          },
      stageLabel: String(post.stageLabel || ''),
      elevationM: Number.isFinite(post.elevationM) ? post.elevationM : null,
      createdAt: post.createdAt ? String(post.createdAt) : new Date().toISOString(),
    };
    const next = [record, ...existing.filter((item) => item.id !== record.id)].slice(0, MAX_UGC_POSTS);
    if (writeJSON(KEYS.UGC_POSTS, next)) {
      return { post: record, posts: next };
    }
    // Quota-safe eviction: strip older base64 snapshots, then shrink buffer if needed
    const strippedOlder = next.map((item, idx) => (idx > 3 ? { ...item, imageDataUrl: null } : item));
    if (writeJSON(KEYS.UGC_POSTS, strippedOlder)) {
      return { post: record, posts: strippedOlder };
    }
    const compact = [record, ...strippedOlder.slice(1, 6).map((item) => ({ ...item, imageDataUrl: null }))];
    if (writeJSON(KEYS.UGC_POSTS, compact)) {
      return { post: record, posts: compact };
    }
    const metadataOnly = [{ ...record, imageDataUrl: null }];
    writeJSON(KEYS.UGC_POSTS, metadataOnly);
    return { post: record, posts: next };
  }

  function deleteUgcPost(id) {
    const existing = loadUgcPosts();
    const removed = existing.find((item) => item.id === id) || null;
    const next = existing.filter((item) => item.id !== id);
    writeJSON(KEYS.UGC_POSTS, next);
    return { removed, posts: next };
  }

  function loadReactions() {
    const raw = readJSON(KEYS.REACTIONS, null);
    const savedLegacy = loadSavedStories();
    const likes = Array.isArray(raw?.likes)
      ? [...new Set(raw.likes.filter((id) => typeof id === 'string'))]
      : [];
    const bookmarks = Array.isArray(raw?.bookmarks)
      ? [...new Set(raw.bookmarks.filter((id) => typeof id === 'string'))]
      : savedLegacy;
    return { likes, bookmarks };
  }

  function toggleReaction(storyId, kind = 'like') {
    if (!storyId || typeof storyId !== 'string') {
      const current = loadReactions();
      return { active: false, kind, ...current, reactions: current };
    }
    const normalizedKind = kind === 'bookmark' ? 'bookmark' : 'like';
    const current = loadReactions();
    const targetKey = normalizedKind === 'bookmark' ? 'bookmarks' : 'likes';
    const set = new Set(current[targetKey]);
    const active = !set.has(storyId);
    if (active) set.add(storyId);
    else set.delete(storyId);
    const nextReactions = {
      ...current,
      [targetKey]: [...set],
    };
    writeJSON(KEYS.REACTIONS, nextReactions);
    if (normalizedKind === 'bookmark') {
      writeJSON(KEYS.SAVED_STORIES, nextReactions.bookmarks);
    }
    return {
      active,
      kind: normalizedKind,
      likes: nextReactions.likes,
      bookmarks: nextReactions.bookmarks,
      reactions: nextReactions,
    };
  }

  function loadUserNotes(placeId = null) {
    const raw = readJSON(KEYS.USER_NOTES, []);
    const all = Array.isArray(raw) ? raw.filter((item) => item && typeof item === 'object' && item.id) : [];
    if (!placeId) return all;
    return all.filter((item) => item.placeId === placeId || item.storyId === placeId);
  }

  function addUserNote(note) {
    const text = String(note?.text || note?.body || '').trim();
    if (!text) return { note: null, notes: loadUserNotes(note?.placeId || null) };
    const existing = loadUserNotes();
    const record = {
      id: String(note.id || `unote-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`),
      placeId: note.placeId ? String(note.placeId) : null,
      storyId: note.storyId ? String(note.storyId) : null,
      authorName: String(note.authorName || '我').trim(),
      text: text.slice(0, 400),
      fieldVisit: note.fieldVisit && typeof note.fieldVisit === 'object' ? { ...note.fieldVisit } : null,
      createdAt: note.createdAt ? String(note.createdAt) : new Date().toISOString(),
    };
    const next = [record, ...existing.filter((item) => item.id !== record.id)].slice(0, MAX_USER_NOTES);
    if (!writeJSON(KEYS.USER_NOTES, next)) {
      writeJSON(KEYS.USER_NOTES, next.slice(0, 20));
    }
    return { note: record, notes: loadUserNotes(record.placeId || null) };
  }

  function loadThemeMode() {
    const val = storage.getItem(KEYS.THEME_MODE);
    return val === 'nocturne' ? 'nocturne' : 'light';
  }

  function saveThemeMode(mode) {
    const normalized = mode === 'nocturne' ? 'nocturne' : 'light';
    storage.setItem(KEYS.THEME_MODE, normalized);
    return normalized;
  }

  return {
    KEYS,
    loadProfile,
    saveProfile,
    loadWishlist,
    toggleWishlist,
    loadSavedStories,
    toggleSavedStory,
    loadJournals,
    addJournal,
    deleteJournal,
    restoreJournal,
    loadPassportStamps,
    recordPassportStamp,
    loadEverestCheckpoint,
    isMuted,
    setMuted,
    loadUgcPosts,
    publishUgcPost,
    deleteUgcPost,
    loadReactions,
    toggleReaction,
    loadUserNotes,
    addUserNote,
    loadThemeMode,
    saveThemeMode,
  };
}
