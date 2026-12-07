/**
 * Clean URL & History state router.
 * Preserves full deep-link compatibility with existing shared URLs:
 * - `/`                   -> Tab 1: Story Feed (default)
 * - `/?tab=world`         -> Tab 2: 3D World Stage (with multi-detent discovery sheet)
 * - `/?destination=<id>`  -> Tab 2: 3D World Stage focused on `<id>` (Full/Half Place Sheet)
 * - `/?place=<id>`        -> Alias for `?destination=<id>`
 * - `/?story=<id>`        -> Tab 1: Story Feed focused on `<id>` with reader open
 * - `/?scene=<id>`        -> Unified 3D Experience Shell for `<id>`
 * - `/?walk=stages`       -> Unified 3D Experience Shell: Everest Segmented Stages (with camp-life76)
 * - `/?walk=south-col`    -> Unified 3D Experience Shell: Everest Continuous South Col
 * - `/?tab=profile`       -> Tab 3: My Sim & Passport
 */
import {
  ALL_MOUNTAIN_PLACE_IDS,
  resolveMountainByWalkParam,
  getMountainEntry,
} from '../registries/mountain-expeditions-registry.mjs';

const VALID_FROM_KINDS = new Set(['explore', 'editorial', 'note', 'world', 'place', 'profile']);
const VALID_FEED_MODES = new Set(['live', 'discover', 'saved']);
const VALID_PROFILE_SECTIONS = new Set(['posts', 'saved', 'journals', 'stamps']);

function parseReturnToFromParams(params) {
  const from = params.get('from');
  const fromStory = params.get('fromStory') || null;
  const fromSlide = params.get('fromSlide') || null;
  const rawFeed = params.get('fromFeed');
  const fromFeed = VALID_FEED_MODES.has(rawFeed) ? rawFeed : null;
  const fromPlace = params.get('fromPlace') || null;
  const rawSec = params.get('fromSec');
  const fromSec = VALID_PROFILE_SECTIONS.has(rawSec) ? rawSec : null;

  if (VALID_FROM_KINDS.has(from)) {
    if (from === 'explore') {
      return { kind: 'explore', feedMode: 'live', storyId: fromSlide || fromStory || null };
    }
    if (from === 'editorial') {
      return { kind: 'editorial', feedMode: fromFeed === 'saved' ? 'saved' : 'discover', storyId: fromStory || null };
    }
    if (from === 'note') {
      return { kind: 'note', storyId: fromStory || null, feedMode: fromFeed || 'live' };
    }
    if (from === 'profile') {
      return { kind: 'profile', section: fromSec || 'posts' };
    }
    if (from === 'place') {
      return { kind: 'place', placeId: fromPlace || null };
    }
    if (from === 'world') {
      return { kind: 'world' };
    }
  }

  if (fromStory) {
    return { kind: 'note', storyId: fromStory, feedMode: fromFeed || 'live' };
  }
  return null;
}

function appendReturnToParams(searchParams, returnTo, fallbackStoryId = null) {
  const rt = returnTo && typeof returnTo === 'object' ? returnTo : null;
  if (rt && VALID_FROM_KINDS.has(rt.kind)) {
    searchParams.set('from', rt.kind);
    if (rt.kind === 'explore') {
      if (rt.storyId) searchParams.set('fromSlide', rt.storyId);
    } else if (rt.kind === 'editorial') {
      if (rt.feedMode && rt.feedMode !== 'discover') searchParams.set('fromFeed', rt.feedMode);
      if (rt.storyId) searchParams.set('fromStory', rt.storyId);
    } else if (rt.kind === 'note') {
      if (rt.storyId) searchParams.set('fromStory', rt.storyId);
      if (rt.feedMode && rt.feedMode !== 'live') searchParams.set('fromFeed', rt.feedMode);
    } else if (rt.kind === 'profile') {
      if (rt.section && rt.section !== 'posts') searchParams.set('fromSec', rt.section);
    } else if (rt.kind === 'place') {
      if (rt.placeId) searchParams.set('fromPlace', rt.placeId);
    }
    return;
  }
  if (fallbackStoryId) {
    searchParams.set('fromStory', fallbackStoryId);
  }
}

export function parseRouteFromLocation(loc = globalThis.location) {
  const params = new URLSearchParams(loc?.search || '');
  const pose = params.get('pose') || null;
  const start = params.get('start') || null;
  const returnTo = parseReturnToFromParams(params);
  const direct = params.get('direct');
  const walk = params.get('walk') || (direct === 'everest' ? 'south-col' : (direct && ALL_MOUNTAIN_PLACE_IDS.has(direct) ? direct : null));
  if (walk === 'stages') {
    return {
      surface: 'experience',
      tab: returnTo?.kind === 'profile' ? 'profile' : (returnTo?.kind === 'explore' || returnTo?.kind === 'editorial' || returnTo?.kind === 'note' ? 'story' : 'world'),
      placeId: 'everest',
      experienceId: 'everest-stages',
      storyId: params.get('fromStory') || null,
      returnTo,
      ...(pose ? { pose } : {}),
      sheetDetent: 'half',
    };
  }
  const mountainMatch = resolveMountainByWalkParam(walk, start);
  if (mountainMatch) {
    const { entry, initialStop, experienceId } = mountainMatch;
    return {
      surface: 'experience',
      tab: returnTo?.kind === 'profile' ? 'profile' : (returnTo?.kind === 'explore' || returnTo?.kind === 'editorial' || returnTo?.kind === 'note' ? 'story' : 'world'),
      placeId: entry.placeId,
      experienceId,
      storyId: params.get('fromStory') || null,
      returnTo,
      ...(initialStop ? { start: initialStop } : {}),
      ...(pose ? { pose } : {}),
      sheetDetent: 'half',
    };
  }
  if (walk === 'south-col' || walk === 'ski' || walk === 'glide' || walk === 'paraglide') {
    const normStart = start === 'paraglide' ? 'glide' : start;
    const effStart = walk === 'ski' ? 'ski' : (walk === 'glide' || walk === 'paraglide') ? 'glide' : normStart;
    const expId = effStart === 'ski'
      ? 'everest-summit-ski'
      : effStart === 'glide'
        ? 'everest-summit-glide'
        : 'everest-south-col';
    return {
      surface: 'experience',
      tab: returnTo?.kind === 'profile' ? 'profile' : (returnTo?.kind === 'explore' || returnTo?.kind === 'editorial' || returnTo?.kind === 'note' ? 'story' : 'world'),
      placeId: 'everest',
      experienceId: expId,
      storyId: params.get('fromStory') || null,
      returnTo,
      ...(effStart ? { start: effStart } : {}),
      ...(pose ? { pose } : {}),
      sheetDetent: 'half',
    };
  }

  const scenePlace = params.get('scene');
  if (scenePlace) {
    return {
      surface: 'experience',
      tab: returnTo?.kind === 'profile' ? 'profile' : (returnTo?.kind === 'explore' || returnTo?.kind === 'editorial' || returnTo?.kind === 'note' ? 'story' : 'world'),
      placeId: scenePlace,
      experienceId: params.get('mode') || null,
      storyId: params.get('fromStory') || null,
      returnTo,
      ...(pose ? { pose } : {}),
      sheetDetent: 'half',
    };
  }

  const destination = params.get('destination') || params.get('place');
  if (destination) {
    return {
      surface: 'main',
      tab: 'world',
      placeId: destination,
      experienceId: null,
      storyId: params.get('fromStory') || null,
      returnTo,
      sheetDetent: 'half',
    };
  }

  const storyId = params.get('story');
  if (storyId) {
    return {
      surface: 'main',
      tab: 'story',
      placeId: null,
      experienceId: null,
      storyId,
      storyReaderOpen: true,
      returnTo,
      ...(pose ? { pose } : {}),
      sheetDetent: 'peek',
    };
  }

  const view = params.get('view');
  if (view === 'directory') {
    return {
      surface: 'main',
      tab: 'world',
      placeId: null,
      experienceId: null,
      storyId: null,
      returnTo: null,
      sheetDetent: 'full',
    };
  }
  if (view === 'passport') {
    return {
      surface: 'main',
      tab: 'profile',
      placeId: null,
      experienceId: null,
      storyId: null,
      profileSection: null,
      returnTo: null,
      sheetDetent: 'half',
    };
  }

  const tab = params.get('tab');
  const feedParam = params.get('feed');
  const feedMode = VALID_FEED_MODES.has(feedParam) ? feedParam : 'live';

  if (tab === 'world' || tab === 'profile') {
    const rawSec = params.get('sec');
    return {
      surface: 'main',
      tab,
      placeId: null,
      experienceId: null,
      storyId: null,
      profileSection: tab === 'profile' && VALID_PROFILE_SECTIONS.has(rawSec) ? rawSec : null,
      returnTo: null,
      sheetDetent: 'peek',
    };
  }

  return {
    surface: 'main',
    tab: 'story',
    feedMode,
    placeId: null,
    experienceId: null,
    storyId: null,
    storyReaderOpen: false,
    returnTo: null,
    sheetDetent: 'peek',
  };
}

export function buildUrlForRoute(route, baseHref = globalThis.location?.href || 'http://127.0.0.1:8765/') {
  const url = new URL(baseHref);
  url.search = '';
  if (route.surface === 'experience') {
    if (route.experienceId === 'everest-stages') {
      url.searchParams.set('walk', 'stages');
      appendReturnToParams(url.searchParams, route.returnTo, route.storyId);
      if (route.pose) url.searchParams.set('pose', route.pose);
    } else if (route.experienceId === 'everest-south-col' || route.experienceId === 'everest-summit-ski' || route.experienceId === 'everest-summit-glide') {
      url.searchParams.set('walk', 'south-col');
      const startParam = route.experienceId === 'everest-summit-ski' ? 'ski' : route.experienceId === 'everest-summit-glide' ? 'glide' : route.start;
      if (startParam) url.searchParams.set('start', startParam);
      appendReturnToParams(url.searchParams, route.returnTo, route.storyId);
      if (route.pose) url.searchParams.set('pose', route.pose);
    } else if (getMountainEntry(route.experienceId)) {
      const mEntry = getMountainEntry(route.experienceId);
      url.searchParams.set('walk', mEntry.id);
      const startParam = route.experienceId === mEntry.experiences.ski
        ? 'ski'
        : route.experienceId === mEntry.experiences.glide
          ? 'glide'
          : route.start;
      if (startParam) url.searchParams.set('start', startParam);
      appendReturnToParams(url.searchParams, route.returnTo, route.storyId);
      if (route.pose) url.searchParams.set('pose', route.pose);
    } else if (route.placeId) {
      url.searchParams.set('scene', route.placeId);
      if (route.experienceId) url.searchParams.set('mode', route.experienceId);
      appendReturnToParams(url.searchParams, route.returnTo, route.storyId);
      if (route.pose) url.searchParams.set('pose', route.pose);
    }
    return url.pathname + url.search;
  }

  if (route.tab === 'world') {
    if (route.placeId) {
      url.searchParams.set('destination', route.placeId);
      appendReturnToParams(url.searchParams, route.returnTo, route.storyId);
    } else {
      url.searchParams.set('tab', 'world');
    }
    return url.pathname + url.search;
  }

  if (route.tab === 'profile') {
    url.searchParams.set('tab', 'profile');
    if (route.profileSection && VALID_PROFILE_SECTIONS.has(route.profileSection) && route.profileSection !== 'posts') {
      url.searchParams.set('sec', route.profileSection);
    }
    return url.pathname + url.search;
  }

  if (route.storyId && route.storyReaderOpen) {
    url.searchParams.set('story', route.storyId);
    appendReturnToParams(url.searchParams, route.returnTo, null);
    if (route.pose) url.searchParams.set('pose', route.pose);
  } else if (route.feedMode === 'discover' || route.feedMode === 'saved') {
    url.searchParams.set('feed', route.feedMode);
  }
  return url.pathname + url.search;
}

export function createRouter({ onRoute, win = globalThis.window } = {}) {
  let current = parseRouteFromLocation(win?.location);

  function navigate(nextPartial, { replace = false, silent = false } = {}) {
    const next = { ...current, ...nextPartial };
    if (nextPartial.pose === undefined && (
      (next.surface === 'main' && current.surface === 'experience')
      || (next.surface === 'main' && next.tab !== 'story')
      || (next.tab === 'story' && nextPartial.storyReaderOpen === false)
    )) {
      next.pose = null;
    }
    if (nextPartial.returnTo === undefined && next.surface === 'main' && (
      (next.tab === 'story' && !next.storyReaderOpen)
      || (next.tab === 'world' && !next.placeId)
      || next.tab === 'profile'
    )) {
      next.returnTo = null;
    }
    current = next;
    const url = buildUrlForRoute(next, win?.location?.href);
    try {
      const statePayload = { mocklifeV2: next };
      if (replace) win?.history?.replaceState(statePayload, '', url);
      else win?.history?.pushState(statePayload, '', url);
    } catch {}
    if (!silent) onRoute?.(current);
    return current;
  }

  function handlePopState(event) {
    const restored = event?.state?.mocklifeV2 || parseRouteFromLocation(win?.location);
    current = restored;
    onRoute?.(current, { fromHistory: true });
  }

  win?.addEventListener('popstate', handlePopState);

  return {
    getCurrent: () => current,
    navigate,
    back() {
      if (win?.history?.length > 1) win.history.back();
      else navigate({ surface: 'main', tab: 'story', feedMode: 'live', placeId: null, experienceId: null, returnTo: null }, { replace: true });
    },
    destroy() {
      win?.removeEventListener('popstate', handlePopState);
    },
  };
}
