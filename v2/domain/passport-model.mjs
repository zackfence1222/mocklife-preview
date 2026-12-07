import { formatStampDate } from '../core/storage.mjs';

/**
 * Pure Passport, Stamps, and Exploration Achievement Domain Model.
 * Aggregates independent Passport Stamps (`mocklife.v2.passport`), visited countries,
 * highest elevation / deepest dive, Field Photo Journals, and Wishlist.
 */
export function computePassportSummary({
  stamps: persistedStamps = [],
  passportStamps = [],
  journals = [],
  wishlist = [],
  placesById = new Map(),
} = {}) {
  const byPlaceId = new Map();
  const orderedIds = [];
  const stampRecords = Array.isArray(persistedStamps) && persistedStamps.length
    ? persistedStamps
    : (Array.isArray(passportStamps) ? passportStamps : []);

  function foldVisit(raw) {
    if (!raw?.placeId) return;
    const placeId = raw.placeId;
    if (!byPlaceId.has(placeId)) {
      orderedIds.push(placeId);
    }
    const prev = byPlaceId.get(placeId);
    const place = placesById.get(placeId);
    const maxCand = Number.isFinite(raw.maxElevationM) ? raw.maxElevationM : (Number.isFinite(raw.elevationM) ? raw.elevationM : null);
    const minCand = Number.isFinite(raw.minElevationM) ? raw.minElevationM : (Number.isFinite(raw.elevationM) ? raw.elevationM : null);
    const nextMax = maxCand != null
      ? (prev?.maxElevationM != null ? Math.max(prev.maxElevationM, maxCand) : maxCand)
      : (prev?.maxElevationM ?? null);
    const nextMin = minCand != null
      ? (prev?.minElevationM != null ? Math.min(prev.minElevationM, minCand) : minCand)
      : (prev?.minElevationM ?? null);
    const rawDate = raw.lastVisitedAt || raw.createdAt || raw.date || '';

    const formattedDate = prev?.date || formatStampDate(rawDate);
    byPlaceId.set(placeId, {
      placeId,
      name: place?.shortName || raw.placeName || raw.name || prev?.name || placeId,
      country: place?.countryName || raw.countryName || raw.country || prev?.country || '全球现场',
      date: formattedDate,
      dateText: formattedDate,
      firstVisitedAt: raw.firstVisitedAt ? formatStampDate(raw.firstVisitedAt) : (prev?.firstVisitedAt || formatStampDate(rawDate)),
      completed: Boolean(prev?.completed || raw.everCompleted || raw.completed),
      maxElevationM: nextMax,
      minElevationM: nextMin,
      elevationM: nextMax != null && nextMax >= 0 ? nextMax : nextMin,
      visitCount: Math.max(prev?.visitCount || 0, Number.isFinite(raw.visitCount) ? raw.visitCount : 1),
    });
  }

  for (const s of stampRecords) foldVisit(s);
  for (const j of journals) foldVisit(j);

  const visitedPlaceIds = new Set(orderedIds);
  const countries = new Set();
  let highestElevationM = 0;
  let deepestDiveM = 0;

  const stamps = orderedIds.map((id) => {
    const st = byPlaceId.get(id);
    const place = placesById.get(id);
    const countryKey = place?.countryName || place?.country || st.country;
    if (countryKey && countryKey !== '全球现场') countries.add(countryKey);
    if (Number.isFinite(st.maxElevationM) && st.maxElevationM > highestElevationM) {
      highestElevationM = st.maxElevationM;
    }
    if (Number.isFinite(st.minElevationM) && st.minElevationM < deepestDiveM) {
      deepestDiveM = st.minElevationM;
    }
    return st;
  });

  const wishlistPlaces = wishlist
    .map((id) => placesById.get(id))
    .filter(Boolean);

  const explorerRank = visitedPlaceIds.size >= 8
    ? '无界行者 · Lv.4'
    : visitedPlaceIds.size >= 4
      ? '山海勘探家 · Lv.3'
      : visitedPlaceIds.size >= 1
        ? '现场出发者 · Lv.2'
        : '初抵地球 · Lv.1';

  return {
    explorerRank,
    visitedCount: visitedPlaceIds.size,
    countryCount: countries.size,
    journalCount: journals.length,
    highestElevationM,
    deepestDiveM,
    stamps,
    wishlistPlaces,
    visitedPlaceIds,
  };
}
