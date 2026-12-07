import { createDisposableScope } from '../core/disposable.mjs';
import { icon, esc } from '../design-system/icons.mjs';
import { openPhotoLightbox, showToast } from '../design-system/lightbox.mjs';
import {
  renderProgressiveVeil,
  renderLiquidPill,
  renderEtchedMetaLine,
} from '../design-system/v3/v3-primitives.mjs';
import {
  transitionCardToNote,
  bindNotePullDownDismiss,
  prefetchExperienceTier1,
} from '../core/spatial-transition.mjs';
import { renderMiniGlobeSvg } from './mini-globe.mjs';
import { comparisons as ALL_COMPARISONS } from '../../field-atlas/media/comparisons.mjs';

const AVATAR_TONES = ['#6d7f74', '#8b6f5c', '#5b6f86', '#7d687b', '#6c7560', '#8c6b5d'];
const FOLLOW_CREATORS_KEY = 'mocklife.v3.following_creators';
const memoryFollowingCreators = new Set();

function loadFollowingCreators() {
  try {
    const raw = typeof window !== 'undefined' && window.localStorage
      ? window.localStorage.getItem(FOLLOW_CREATORS_KEY)
      : null;
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr.filter((x) => typeof x === 'string'));
    }
  } catch {}
  return new Set(memoryFollowingCreators);
}

function toggleFollowingCreator(creatorKey) {
  const set = loadFollowingCreators();
  const active = !set.has(creatorKey);
  if (active) {
    set.add(creatorKey);
    memoryFollowingCreators.add(creatorKey);
  } else {
    set.delete(creatorKey);
    memoryFollowingCreators.delete(creatorKey);
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(FOLLOW_CREATORS_KEY, JSON.stringify([...set]));
    }
  } catch {}
  return { active, count: set.size };
}

export function buildPoseShareUrl(story) {
  const base = typeof location !== 'undefined' ? `${location.origin}${location.pathname}` : '/';
  if (!story) return base;
  const fv = story.fieldVisit || story.spatialPortal?.fieldVisit || null;
  let poseParam = '';
  if (fv && typeof fv === 'object') {
    try {
      const compact = {};
      for (const k of ['routeId', 'siteKey', 'site', 'index', 'yaw', 'pitch', 'zoomFactor', 'free', 'chapter', 'stationM', 'offsetM', 'yawRad', 'pitchRad', 'zoomM', 'startFrame', 'pos', 'quat']) {
        if (fv[k] !== undefined && fv[k] !== null) compact[k] = fv[k];
      }
      const jsonStr = JSON.stringify(compact);
      if (typeof btoa === 'function') {
        const bytes = new TextEncoder().encode(jsonStr);
        let bin = '';
        for (const b of bytes) bin += String.fromCharCode(b);
        poseParam = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      }
    } catch {}
  }
  const params = new URLSearchParams();
  if (story.has3DScene && fv && story.placeId) {
    params.set('scene', story.placeId);
    if (story.primaryExperienceId) params.set('mode', story.primaryExperienceId);
    if (poseParam) params.set('pose', poseParam);
    params.set('fromStory', story.id);
  } else {
    params.set('story', story.id);
    if (poseParam) params.set('pose', poseParam);
  }
  return `${base}?${params.toString()}`;
}

export function openCreatorDrawer({
  authorId = '',
  authorName = '寰行创作者',
  authorBio = '',
  storyRegistry,
  storage,
  onOpenStory,
  onClose,
} = {}) {
  if (typeof document === 'undefined' || !storyRegistry) return null;
  const key = authorId || authorName;
  const allNotes = typeof storyRegistry.getV3FeedNotes === 'function'
    ? storyRegistry.getV3FeedNotes(storage)
    : storyRegistry.getAll();
  const creatorNotes = allNotes.filter((n) => (authorId ? n.authorId === authorId : n.authorName === authorName));
  const visitedPlaces = [];
  const seenPlace = new Set();
  for (const n of creatorNotes) {
    const label = n.placeName || '';
    if (label && !seenPlace.has(label)) {
      seenPlace.add(label);
      visitedPlaces.push(label);
    }
  }
  const bio = authorBio || creatorNotes[0]?.authorBio || '用镜头与脚步记下世界角落的真实光影';
  const initial = (authorName || '寰').slice(0, 1);
  const tone = pickAvatarTone(key);
  let following = loadFollowingCreators().has(key);

  const backdrop = document.createElement('div');
  backdrop.className = 'v3-creator-drawer-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', `${authorName} 空间主页`);

  backdrop.innerHTML = `
    <section class="v3-creator-drawer">
      <div class="v3-creator-drawer-head">
        <div style="display:flex;align-items:center;gap:10px;min-width:0">
          <div class="v3-creator-avatar" style="background:${tone}">${esc(initial)}</div>
          <div style="min-width:0">
            <div style="font-size:16px;font-weight:600">${esc(authorName)}</div>
            <div class="v3-creator-bio">${esc(bio)}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:4px">
          <button type="button" class="v3-creator-follow-btn ${following ? 'is-following' : ''}" data-creator-follow aria-pressed="${following}">
            ${following ? '已关注' : '关注'}
          </button>
          <button type="button" class="v3-optical-action-glyph" data-creator-close aria-label="关闭创作者主页">${icon('close', 18)}</button>
        </div>
      </div>

      ${visitedPlaces.length ? `
        <div class="v3-creator-stamps">
          <span>足迹坐标（${visitedPlaces.length}）</span>
          ${visitedPlaces.slice(0, 8).map((p) => `<span>${esc(p)}</span>`).join('')}
        </div>
      ` : ''}

      <div style="font-size:13px;font-weight:600;color:var(--v3-paper-ink-2)">TA 留下的现场笔记（${creatorNotes.length}）</div>
      <div class="v3-creator-notes-grid">
        ${creatorNotes.slice(0, 12).map((n) => `
          <button type="button" class="v3-creator-note-tile" data-creator-note="${esc(n.id)}">
            <img src="${esc(n.frames?.[0]?.url || n.media?.[0]?.posterUrl || './assets/photography/everest-card.webp')}" alt="${esc(n.title)}" loading="lazy">
            <span style="font-size:13px;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(n.title)}</span>
          </button>
        `).join('')}
      </div>
    </section>
  `;

  function close() {
    window.removeEventListener('keydown', onKeyDown, true);
    backdrop.remove();
    onClose?.();
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    }
  }

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-creator-close]')) {
      close();
      return;
    }
    const followBtn = e.target.closest('[data-creator-follow]');
    if (followBtn) {
      const res = toggleFollowingCreator(key);
      following = res.active;
      followBtn.classList.toggle('is-following', following);
      followBtn.setAttribute('aria-pressed', String(following));
      followBtn.textContent = following ? '已关注' : '关注';
      showToast(following ? `已关注 ${authorName}` : `已取消关注 ${authorName}`);
      return;
    }
    const noteBtn = e.target.closest('[data-creator-note]');
    if (noteBtn) {
      const sid = noteBtn.dataset.creatorNote;
      close();
      onOpenStory?.(sid);
    }
  });
  window.addEventListener('keydown', onKeyDown, true);
  document.body.prepend(backdrop);
  return { close };
}

function pickAvatarTone(seed = '') {
  let hash = 0;
  const s = String(seed || 'ml');
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

function formatRelativeDate(iso) {
  if (!iso) return '刚刚';
  const s = String(iso);
  const m = s.match(/^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2})/);
  return m ? m[1].replace(/-/g, '.') : s.slice(0, 10);
}

/**
 * L1 Lightweight Spatial Parallax Depth Window (replaces fake 2D tiled 360°).
 * Smooth pointer-driven 3D perspective shift + depth breathing with zero tiling seam.
 */
function mountSpatialParallaxWindow(stageEl, imageUrl, focalPoint, scope) {
  const wrap = document.createElement('div');
  wrap.className = 'v3-parallax-stage';
  wrap.setAttribute('aria-label', 'L1 空间视差活窗预览，拖动微调视角');

  const layer = document.createElement('div');
  layer.className = 'v3-parallax-layer';
  const img = document.createElement('img');
  img.src = imageUrl || './assets/photography/everest-card.webp';
  img.alt = '';
  img.style.objectPosition = focalPoint || '50% 44%';
  layer.append(img);

  const reticle = document.createElement('span');
  reticle.className = 'v3-parallax-reticle';
  reticle.setAttribute('aria-hidden', 'true');

  const hint = document.createElement('span');
  hint.className = 'v3-stage-pano-hint';
  hint.textContent = '空间视差 · 拖动改变纵深视角';

  wrap.append(layer, reticle, hint);
  stageEl.append(wrap);

  let rafId = 0;
  let disposed = false;
  let targetX = 0;
  let targetY = 0;
  let curX = 0;
  let curY = 0;
  let dragging = false;
  let userDragged = false;
  let autoPhase = 0;

  function draw() {
    if (disposed) return;
    if (!dragging && !userDragged) {
      autoPhase += 0.014;
      targetX = Math.sin(autoPhase) * 0.42;
      targetY = Math.cos(autoPhase * 0.72) * 0.28;
    }
    const follow = dragging ? 0.24 : 0.10;
    curX += (targetX - curX) * follow;
    curY += (targetY - curY) * follow;
    const rx = (-curY * 11.0).toFixed(2);
    const ry = (curX * 15.0).toFixed(2);
    const tx = (-curX * 38).toFixed(1);
    const ty = (-curY * 24).toFixed(1);
    layer.style.transform = `perspective(820px) scale(1.24) translate3d(${tx}px, ${ty}px, 0) rotateX(${rx}deg) rotateY(${ry}deg)`;
    reticle.style.transform = `translate3d(${(curX * 18).toFixed(1)}px, ${(curY * 12).toFixed(1)}px, 0)`;
    rafId = requestAnimationFrame(draw);
  }

  const updateFromPointer = (e) => {
    const r = wrap.getBoundingClientRect();
    if (!r.width || !r.height) return;
    targetX = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
    targetY = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
  };
  const onDown = (e) => {
    dragging = true;
    userDragged = true;
    updateFromPointer(e);
    wrap.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (dragging || e.pointerType === 'mouse') {
      dragging = e.buttons > 0 || dragging;
      updateFromPointer(e);
    }
  };
  const onUp = () => { dragging = false; };

  wrap.addEventListener('pointerdown', onDown);
  wrap.addEventListener('pointermove', onMove);
  wrap.addEventListener('pointerup', onUp);
  wrap.addEventListener('pointercancel', onUp);
  wrap.addEventListener('pointerleave', onUp);

  rafId = requestAnimationFrame(draw);

  const destroy = () => {
    if (disposed) return;
    disposed = true;
    if (rafId) cancelAnimationFrame(rafId);
    wrap.removeEventListener('pointerdown', onDown);
    wrap.removeEventListener('pointermove', onMove);
    wrap.removeEventListener('pointerup', onUp);
    wrap.removeEventListener('pointercancel', onUp);
    wrap.removeEventListener('pointerleave', onUp);
    wrap.remove();
  };
  scope.add(destroy);
  return { destroy };
}

export function openStoryNoteDetail({
  story,
  storyRegistry,
  storage,
  readiness = null,
  sourceRect = null,
  originRectGetter = null,
  initialScrollTop = 0,
  scrollToComments = false,
  backLabel = '返回',
  onClose,
  onOpenRelated,
  onFilterTag,
  onOpenPlaceOnGlobe,
  onEnterScene,
  onReactionChange,
} = {}) {
  if (!story || typeof document === 'undefined') return null;

  const scope = createDisposableScope();
  const detailEl = document.createElement('article');
  detailEl.className = 'v3-note-detail';
  detailEl.dataset.v3NoteDetail = story.id;
  detailEl.dataset.noteDetail = story.id;
  detailEl.dataset.surface = 'note-detail';
  detailEl.setAttribute('aria-label', story.title);

  const is3DReady = Boolean(
    (story.has3DScene && readiness?.ready && readiness?.show3DBadge)
    || (story.sourceKind === 'user-published' && story.fieldVisit)
  );
  const showRebuilding = Boolean(story.has3DScene && !is3DReady);
  const frames = story.frames?.length ? story.frames : [{ url: '', alt: story.title, position: '50% 44%' }];
  const leadFrame = frames[0] || {};
  const comparisonList = ALL_COMPARISONS[story.placeId] || [];
  const imageComp = comparisonList.find((c) => c?.work?.type === 'image' && c?.work?.src && (c?.real?.src || c?.real?.url)) || null;

  const blockedVideoPatterns = [
    '/story-issue/paris.mp4',
    '/story-issue/island-strait.mp4',
    '/story-issue/paris-airport.mp4',
    '/field-edition/crissy.mp4',
    '/field-edition/holei.mp4',
  ];
  const playableVideoUrl = story.videoUrl && !blockedVideoPatterns.some((p) => String(story.videoUrl).includes(p))
    ? story.videoUrl
    : null;

  // L1 Reality-First Stage Rhythm: front-load Before/After Comparison Slider onto Frame #1 when present!
  const stageFrames = [];
  if (playableVideoUrl) {
    stageFrames.push({
      kind: 'video',
      url: playableVideoUrl,
      poster: leadFrame.url || '',
      position: story.focalPoint || leadFrame.position || '50% 44%',
      alt: story.title,
    });
    if (imageComp) {
      stageFrames.push({
        kind: 'comparison',
        workSrc: imageComp.work.src,
        workPortraitSrc: imageComp.work.portraitSrc || '',
        realSrc: imageComp.real.src || imageComp.real.url,
        realPortraitSrc: imageComp.real.portraitSrc || '',
        workLabel: imageComp.work.label || '作品原画',
        realLabel: imageComp.real.label || '实景对照',
        caption: imageComp.caption || '',
      });
    }
  } else if (imageComp) {
    stageFrames.push({
      kind: 'comparison',
      workSrc: imageComp.work.src,
      workPortraitSrc: imageComp.work.portraitSrc || '',
      realSrc: imageComp.real.src || imageComp.real.url,
      realPortraitSrc: imageComp.real.portraitSrc || '',
      workLabel: imageComp.work.label || '作品原画',
      realLabel: imageComp.real.label || '实景对照',
      caption: imageComp.caption || '',
    });
    if (leadFrame.url) {
      stageFrames.push({
        kind: 'image',
        url: leadFrame.url,
        position: leadFrame.position || story.focalPoint || '50% 44%',
        alt: leadFrame.alt || story.title,
        caption: leadFrame.caption || '',
        credit: leadFrame.credit || '',
      });
    }
  } else if (leadFrame.url) {
    stageFrames.push({
      kind: 'image',
      url: leadFrame.url,
      position: leadFrame.position || story.focalPoint || '50% 44%',
      alt: leadFrame.alt || story.title,
      caption: leadFrame.caption || '',
      credit: leadFrame.credit || '',
    });
  }
  for (let i = 1; i < frames.length; i++) {
    if (frames[i]?.url) {
      stageFrames.push({
        kind: 'image',
        url: frames[i].url,
        position: frames[i].position || '50% 44%',
        alt: frames[i].alt || story.title,
        caption: frames[i].caption || '',
        credit: frames[i].credit || '',
      });
    }
  }
  if (!stageFrames.length) {
    stageFrames.push({ kind: 'image', url: './assets/photography/everest-card.webp', position: '50% 44%', alt: story.title });
  }
  const allowParallaxMode = !playableVideoUrl && stageFrames[0]?.kind === 'image' && Boolean(leadFrame.url);

  const peerStories = (storyRegistry.getByPlace(story.placeId, storage) || [])
    .filter((s) => s.id !== story.id)
    .slice(0, 6);
  const placeJournals = (storage.loadJournals?.() || [])
    .filter((j) => j.placeId === story.placeId && (j.imageDataUrl || j.coverUrl))
    .slice(0, 4);

  const reactions = storage.loadReactions?.() || { likes: [], bookmarks: [] };
  let isLiked = reactions.likes.includes(story.id);
  let isSaved = reactions.bookmarks.includes(story.id) || (storage.loadSavedStories?.() || []).includes(story.id);

  const authorInitial = (story.authorName || '寰').slice(0, 1);
  const avatarTone = pickAvatarTone(story.authorId || story.authorName);
  const creatorBio = story.authorBio || '现场影像与空间观察记录';
  const spotCheats = Array.isArray(story.spotCheats) && story.spotCheats.length
    ? story.spotCheats
    : (story.fieldVisit ? [{ label: story.primaryExperienceLabel || '直达同款机位', fieldVisit: story.fieldVisit }] : []);
  const rawPortalLabel = String(
    story.spatialPortal?.ctaLabel || story.primaryExperienceLabel || '借这个机位站一下',
  ).replace(/^[✦◎]\s*/, '').trim();
  const portalCtaLabel = is3DReady ? rawPortalLabel : '在地球查看';

  const statusMetaParts = [
    is3DReady ? '3D 现场' : (showRebuilding ? '3D 制作中' : ''),
    story.countryName && !story.placeName.includes(story.countryName) ? `${story.countryName} · ${story.placeName}` : story.placeName,
    story.format || '',
  ];

  function renderCommentsHtml() {
    const notes = (storage.loadUserNotes?.(story.placeId) || [])
      .filter((n) => n.storyId === story.id || (!n.storyId && n.placeId === story.placeId));
    if (!notes.length) {
      return '<p class="v3-creator-bio" data-empty-comments>留下你站在这里时的那一刻观察</p>';
    }
    return notes.map((n) => `
      <div class="v3-comment-item" data-user-note="${esc(n.id)}">
        <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:3px;font-size:12px;color:var(--v3-ink-3)">
          <strong>${esc(n.authorName || '同行观察')}</strong>
          <span>${esc(formatRelativeDate(n.createdAt))}</span>
        </div>
        <div>${esc(n.text)}</div>
      </div>
    `).join('');
  }

  detailEl.innerHTML = `
    <div class="v3-note-topbar" data-note-header>
      ${renderProgressiveVeil({ position: 'top', heightPx: 76 })}
      <button type="button" class="v3-optical-action-glyph is-over-media" data-reader-close aria-label="${esc(backLabel || '返回')}">
        ${icon('back', 20)}
        <span>${esc(backLabel || '返回')}</span>
      </button>
      <button type="button" class="v3-optical-action-glyph is-over-media v3-note-overflow-btn" data-action="toggle-overflow" aria-expanded="false" aria-label="更多操作">
        ${icon('moreHorizontal', 19)}
      </button>
    </div>

    <div class="v3-note-overflow-menu" data-overflow-menu hidden>
      <button type="button" data-action="copy-note-link">复制现场分享链接</button>
      ${is3DReady ? `<button type="button" data-reader-locate="${esc(story.placeId)}">在地球查看坐标</button>` : ''}
      ${story.provenance?.sourceUrl ? `<button type="button" data-action="open-source-url">查看档案原始出处</button>` : ''}
    </div>

    <div class="v3-note-layout">
      <div class="v3-note-stage" data-note-stage>
        <div class="v3-note-frames" data-note-frames>
          ${stageFrames.map((fr, idx) => `
            <div class="v3-note-frame-item ${fr.kind === 'video' ? 'is-portrait-video' : ''}" data-frame-idx="${idx}">
              ${fr.kind === 'video' ? `
                ${fr.poster ? `<img class="v3-note-ambient-bg" src="${esc(fr.poster)}" alt="" aria-hidden="true">` : ''}
                <video data-note-media src="${esc(fr.url)}" ${fr.poster ? `poster="${esc(fr.poster)}"` : ''} muted playsinline webkit-playsinline x5-video-player-type="h5" loop autoplay preload="metadata" style="object-position:${esc(fr.position)}"></video>
              ` : fr.kind === 'comparison' ? `
                <div class="v3-compare-slider" data-compare-slider>
                  ${fr.realPortraitSrc && fr.workPortraitSrc ? `
                    <picture class="v3-pilgrim-picture">
                      <source media="(max-width: 719px) and (orientation: portrait)" srcset="${esc(fr.realPortraitSrc)}">
                      <img ${idx === 0 ? 'data-note-media' : ''} src="${esc(fr.realSrc)}" alt="${esc(fr.realLabel)}">
                    </picture>
                    <div class="v3-compare-after" data-compare-after style="clip-path:inset(0 50% 0 0)">
                      <picture class="v3-pilgrim-picture">
                        <source media="(max-width: 719px) and (orientation: portrait)" srcset="${esc(fr.workPortraitSrc)}">
                        <img src="${esc(fr.workSrc)}" alt="${esc(fr.workLabel)}">
                      </picture>
                    </div>
                  ` : `
                    <img ${idx === 0 ? 'data-note-media' : ''} src="${esc(fr.realSrc)}" alt="${esc(fr.realLabel)}">
                    <div class="v3-compare-after" data-compare-after style="clip-path:inset(0 50% 0 0)">
                      <img src="${esc(fr.workSrc)}" alt="${esc(fr.workLabel)}">
                    </div>
                  `}
                  <span class="v3-compare-pill is-left">原画</span>
                  <span class="v3-compare-pill is-right">实景</span>
                  <div class="v3-compare-divider" data-compare-divider style="left:50%">
                    <span class="v3-compare-handle" aria-hidden="true">⇄</span>
                  </div>
                  <span class="v3-compare-hint" data-compare-hint>左右拖动对比原画与实景</span>
                  <input type="range" class="v3-compare-range" data-compare-range min="0" max="100" value="50" aria-label="拖动对比原画与实景">
                </div>
              ` : `
                <img ${idx === 0 ? 'data-note-media' : ''} src="${esc(fr.url)}" alt="${esc(fr.alt)}" style="object-position:${esc(fr.position)}" data-zoom-src="${esc(fr.url)}" data-zoom-caption="${esc(fr.caption || story.title)}" data-zoom-credit="${esc(fr.credit || '')}">
              `}
            </div>
          `).join('')}
        </div>
        ${stageFrames.length > 1 ? `
          <span class="v3-note-frame-counter" data-frame-counter aria-hidden="true">1 / ${stageFrames.length}</span>
        ` : ''}
        ${allowParallaxMode ? `
          <div class="v3-stage-mode-bar" role="tablist" aria-label="画面模式切换">
            <button type="button" class="v3-stage-mode-btn is-active" data-stage-mode="photo" role="tab" aria-selected="true">实拍</button>
            <button type="button" class="v3-stage-mode-btn" data-stage-mode="parallax" role="tab" aria-selected="false">空间视差</button>
          </div>
        ` : ''}
      </div>

      <div class="v3-note-body-col" data-note-scroller>
        <button type="button" class="v3-note-creator v3-creator-trigger" data-open-creator="${esc(story.authorId || story.authorName)}" aria-label="查看 ${esc(story.authorName)} 的主页与足迹">
          <div class="v3-creator-avatar" data-creator-avatar style="background:${avatarTone}">${esc(authorInitial)}</div>
          <div>
            <div style="font-size:14px;font-weight:600;color:var(--v3-ink-1)">${esc(story.authorName)}</div>
            <div class="v3-creator-bio" data-creator-bio>${esc(creatorBio)}</div>
          </div>
        </button>

        ${renderEtchedMetaLine(statusMetaParts)}

        <h1 class="v3-note-title">${esc(story.title)}</h1>

        <p class="v3-note-body" data-v3-note-body>${esc(story.voiceNote || story.authorNote || story.dek)}</p>

        ${spotCheats.length ? `
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${spotCheats.map((cheat, ci) => `
              <button type="button" class="v3-spot-cheat-chip" data-spot-cheat="${ci}">
                ${icon('pin', 13)}
                <span>${esc(cheat.label)}</span>
              </button>
            `).join('')}
          </div>
        ` : ''}

        ${story.tags?.length ? `
          <div class="v3-note-tags">
            ${story.tags.map((tag) => `
              <button type="button" class="v3-tag-chip" data-tag="${esc(tag)}">#${esc(tag)}</button>
            `).join('')}
          </div>
        ` : ''}

        ${is3DReady ? `
          <button type="button" class="v3-note-globe-link" data-reader-locate="${esc(story.placeId)}" data-locator>
            <span style="display:inline-flex;align-items:center;gap:8px">
              ${renderMiniGlobeSvg(story.lat, story.lon, story.placeName)}
              <span>${esc(story.placeName)}${story.countryName && !story.placeName.includes(story.countryName) ? ' · ' + esc(story.countryName) : ''}</span>
            </span>
            <span class="v3-etched-meta-line">3D 可达 ${icon('chevronRight', 14)}</span>
          </button>
        ` : ''}

        <details class="v3-provenance-drawer" data-provenance>
          <summary data-provenance-toggle>${icon('chevronRight', 14, 'v3-disclosure-caret')}<span>背景与档案</span></summary>
          <div style="display:flex;flex-direction:column;gap:12px;padding:8px 0 6px;font:var(--v3-type-body);color:var(--v3-ink-2)">
            ${(story.deepBeats || story.beats || []).map((b) => `
              <div>
                ${b.title ? `<strong style="display:block;font-size:14px;color:var(--v3-ink-1);margin-bottom:4px">${esc(b.title)}</strong>` : ''}
                ${b.text ? `<p style="margin:0">${esc(b.text)}</p>` : ''}
              </div>
            `).join('')}
            ${story.provenance?.historyNote ? `
              <div data-provenance-history>
                <strong style="display:block;font-size:14px;color:var(--v3-ink-1);margin-bottom:4px">历史注解</strong>
                <p style="margin:0">${esc(story.provenance.historyNote)}</p>
              </div>
            ` : ''}
            ${story.provenance?.credit || story.sourceName || story.provenance?.sourceUrl ? `
              <p style="margin:0;font-size:12px;color:var(--v3-ink-3)">
                出处：${esc(story.provenance?.credit || story.sourceName || '档案出处')}
                ${story.provenance?.sourceUrl ? ` · <a href="${esc(story.provenance.sourceUrl)}" target="_blank" rel="noopener noreferrer">查看 ↗</a>` : ''}
              </p>
            ` : ''}
          </div>
        </details>

        ${(peerStories.length || placeJournals.length) ? `
          <section class="v3-relay-section" aria-label="更多视角">
            <strong style="font-size:13.5px;color:var(--v3-ink-1)">更多视角</strong>
            <div class="v3-relay-rail">
              ${peerStories.map((rel) => `
                <button type="button" class="v3-relay-card" data-relay-item data-open-related="${esc(rel.id)}">
                  <img src="${esc(rel.frames?.[0]?.url || './assets/photography/everest-card.webp')}" alt="${esc(rel.title)}" loading="lazy">
                  <span style="font-size:13px;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(rel.title)}</span>
                  <span class="v3-creator-bio">${esc(rel.authorName)}</span>
                </button>
              `).join('')}
              ${placeJournals.map((j) => `
                <button type="button" class="v3-relay-card" data-relay-item data-zoom-src="${esc(j.imageDataUrl || j.coverUrl)}" data-zoom-caption="${esc(j.title || story.placeName)}">
                  <img src="${esc(j.imageDataUrl || j.coverUrl)}" alt="${esc(j.title || story.placeName)}" loading="lazy">
                  <span style="font-size:13px;font-weight:600">${esc(j.title || '我的拍立得留影')}</span>
                  <span class="v3-creator-bio">我的实拍 · ${esc(formatRelativeDate(j.createdAt))}</span>
                </button>
              `).join('')}
            </div>
          </section>
        ` : ''}

        <section class="v3-comments-section" data-comments-section aria-label="同行留言与观察">
          <strong style="font-size:13.5px;color:var(--v3-ink-1)">此时此刻的留言</strong>
          <div data-comments-list>${renderCommentsHtml()}</div>
          <form class="v3-comment-form" data-comment-form>
            <input type="text" data-user-note-input placeholder="写下你站在这里时的观察或留言…" maxlength="240" aria-label="留言内容">
            <button type="submit" class="v3-comment-submit">发送</button>
          </form>
        </section>
      </div>
    </div>

    <div class="v3-note-sticky-bar">
      <div class="v3-note-sticky-actions">
        <button type="button" class="v3-optical-action-glyph is-heart ${isLiked ? 'is-liked' : ''}" data-action-like aria-pressed="${isLiked}" aria-label="喜欢">
          ${icon(isLiked ? 'heartFilled' : 'heart', 20)}
          <span>${isLiked ? '已喜欢' : '喜欢'}</span>
        </button>
        <button type="button" class="v3-optical-action-glyph${isSaved ? ' is-saved' : ''}" data-action-save aria-pressed="${isSaved}" aria-label="收藏">
          ${icon(isSaved ? 'bookmarkFilled' : 'bookmark', 20)}
          <span>${isSaved ? '已收藏' : '收藏'}</span>
        </button>
        <button type="button" class="v3-optical-action-glyph" data-action="focus-comment" aria-label="写留言">
          ${icon('comment', 19)}
          <span>留言</span>
        </button>
      </div>
      ${renderLiquidPill({
        label: portalCtaLabel,
        iconHtml: icon(is3DReady ? 'cube3d' : 'globe', 15),
        portal: is3DReady,
        attrs: is3DReady
          ? `data-v3-portal-cta data-reader-enter="${esc(story.placeId)}"`
          : `data-v3-portal-cta data-locator data-reader-locate="${esc(story.placeId)}"`,
      })}
    </div>
  `;

  document.body.prepend(detailEl);
  document.body.classList.add('v3-overlay-note-open');

  const stageEl = detailEl.querySelector('[data-note-stage]');
  const framesEl = detailEl.querySelector('[data-note-frames]');
  const frameCounterEl = detailEl.querySelector('[data-frame-counter]');
  const layoutEl = detailEl.querySelector('.v3-note-layout');
  const headerEl = detailEl.querySelector('[data-note-header]');
  const scrollerEl = detailEl.querySelector('[data-note-scroller]');
  const mobileScrollEl = layoutEl || detailEl;
  const overflowMenu = detailEl.querySelector('[data-overflow-menu]');
  const overflowToggleBtn = detailEl.querySelector('[data-action="toggle-overflow"]');
  const commentsListEl = detailEl.querySelector('[data-comments-list]');
  const commentInputEl = detailEl.querySelector('[data-user-note-input]');
  let panoCtrl = null;

  function setOverflowOpen(open) {
    if (overflowMenu) overflowMenu.hidden = !open;
    if (overflowToggleBtn) overflowToggleBtn.setAttribute('aria-expanded', String(Boolean(open)));
  }

  if (framesEl && frameCounterEl && stageFrames.length > 1) {
    scope.listen(framesEl, 'scroll', () => {
      const w = framesEl.clientWidth || 1;
      const idx = Math.max(0, Math.min(stageFrames.length - 1, Math.round(framesEl.scrollLeft / w)));
      frameCounterEl.textContent = `${idx + 1} / ${stageFrames.length}`;
    }, { passive: true });
  }

  // Ensure inline muted looping attributes on video
  const noteVideo = detailEl.querySelector('video[data-note-media]');
  if (noteVideo) {
    noteVideo.muted = true;
    noteVideo.defaultMuted = true;
    noteVideo.loop = true;
    noteVideo.playsInline = true;
    noteVideo.setAttribute('webkit-playsinline', '');
    noteVideo.play().catch(() => {});
  }

  // Prefetch Tier-1 assets on Note open (zero WebGL)
  if (story.has3DScene && story.primaryExperienceId) {
    prefetchExperienceTier1({ experienceId: story.primaryExperienceId, placeId: story.placeId });
  }

  // Comparison wipe slider (stop scroll-snap hijack while dragging range)
  const compRange = detailEl.querySelector('[data-compare-range]');
  if (compRange) {
    scope.listen(compRange, 'pointerdown', (e) => e.stopPropagation());
    scope.listen(compRange, 'input', () => {
      const pct = Math.max(0, Math.min(100, Number(compRange.value) || 50));
      const afterEl = detailEl.querySelector('[data-compare-after]');
      const divEl = detailEl.querySelector('[data-compare-divider]');
      const hintEl = detailEl.querySelector('[data-compare-hint]');
      if (afterEl) afterEl.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
      if (divEl) divEl.style.left = `${pct}%`;
      if (hintEl) hintEl.classList.add('is-used');
    });
  }

  let closed = false;
  function close({ via = 'close', syncRoute = true } = {}) {
    if (closed) return;
    closed = true;
    document.body.classList.remove('v3-overlay-note-open');
    panoCtrl?.destroy?.();
    panoCtrl = null;
    scope.dispose();
    detailEl.remove();
    onClose?.({ via, syncRoute });
  }

  const pullDismiss = bindNotePullDownDismiss({
    containerEl: detailEl,
    headerEl,
    originRectGetter,
    onDismiss({ via }) {
      close({ via, syncRoute: true });
    },
  });
  scope.add(() => pullDismiss.destroy());

  // Card -> Note Detail 340ms shared-element morph
  const mediaEl = detailEl.querySelector('[data-note-media]');
  transitionCardToNote({
    sourceRect,
    mediaUrl: leadFrame.url || playableVideoUrl || '',
    isVideo: Boolean(playableVideoUrl),
    focalPoint: story.focalPoint || leadFrame.position || '50% 44%',
    detailEl,
  });

  if (initialScrollTop > 0) {
    requestAnimationFrame(() => {
      if (window.innerWidth >= 820 && scrollerEl) scrollerEl.scrollTop = initialScrollTop;
      else mobileScrollEl.scrollTop = initialScrollTop;
    });
  }
  if (scrollToComments) {
    requestAnimationFrame(() => {
      detailEl.querySelector('[data-comments-section]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  scope.listen(detailEl, 'click', (e) => {
    if (overflowMenu && !overflowMenu.hidden && !e.target.closest('[data-overflow-menu], [data-action="toggle-overflow"]')) {
      setOverflowOpen(false);
    }

    if (e.target.closest('[data-reader-close]')) {
      close({ via: 'button', syncRoute: true });
      return;
    }

    const modeBtn = e.target.closest('[data-stage-mode]');
    if (modeBtn && stageEl) {
      const mode = modeBtn.dataset.stageMode;
      for (const b of detailEl.querySelectorAll('[data-stage-mode]')) {
        const active = b.dataset.stageMode === mode;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      }
      if (mode === 'parallax') {
        if (!panoCtrl) {
          panoCtrl = mountSpatialParallaxWindow(stageEl, leadFrame.url || '', leadFrame.position || story.focalPoint || '50% 44%', scope);
        }
      } else {
        panoCtrl?.destroy?.();
        panoCtrl = null;
      }
      return;
    }

    if (e.target.closest('[data-action="toggle-overflow"]')) {
      if (overflowMenu) setOverflowOpen(overflowMenu.hidden);
      return;
    }

    if (e.target.closest('[data-action="copy-note-link"]')) {
      const shareUrl = buildPoseShareUrl(story);
      navigator.clipboard?.writeText?.(shareUrl).catch(() => {});
      showToast(story.fieldVisit ? '已复制同款机位链接，发给同行搭子即可站进这一帧' : '已复制现场分享链接');
      setOverflowOpen(false);
      return;
    }

    const creatorBtn = e.target.closest('[data-open-creator]');
    if (creatorBtn) {
      openCreatorDrawer({
        authorId: story.authorId,
        authorName: story.authorName,
        authorBio: story.authorBio,
        storyRegistry,
        storage,
        onOpenStory(nextId) {
          if (nextId === story.id) return;
          close({ via: 'related', syncRoute: false });
          onOpenRelated?.(nextId);
        },
      });
      return;
    }

    if (e.target.closest('[data-action="open-source-url"]') && story.provenance?.sourceUrl) {
      window.open(story.provenance.sourceUrl, '_blank', 'noopener,noreferrer');
      setOverflowOpen(false);
      return;
    }

    const cheatBtn = e.target.closest('[data-spot-cheat]');
    if (cheatBtn) {
      const idx = Number(cheatBtn.dataset.spotCheat) || 0;
      const cheat = spotCheats[idx];
      if (!is3DReady) {
        const globBtn = detailEl.querySelector('[data-reader-locate]');
        const scrollTop = window.innerWidth >= 820 ? (scrollerEl?.scrollTop || 0) : mobileScrollEl.scrollTop;
        showToast('该处 3D 现场正在制作中，先在地球查看坐标');
        close({ via: 'globe', syncRoute: false });
        onOpenPlaceOnGlobe?.(story.placeId, {
          tab: 'story',
          storyId: story.id,
          storyReaderOpen: true,
          readerScrollTop: scrollTop,
          sourceEl: globBtn?.querySelector('.ml-mini-globe-svg') || null,
          lat: cheat?.fieldVisit?.lat ?? story.lat,
          lon: cheat?.fieldVisit?.lon ?? story.lon,
        });
        return;
      }
      const rect = stageEl?.getBoundingClientRect?.() || null;
      close({ via: 'enter-3d', syncRoute: false });
      onEnterScene?.(
        story.placeId,
        story.primaryExperienceId,
        {
          tab: 'story',
          storyId: story.id,
          storyReaderOpen: true,
          originRect: rect,
          mediaUrl: leadFrame.url || '',
          focalPoint: story.focalPoint || '50% 44%',
          entryMode: 'direct-match',
        },
        cheat?.fieldVisit || story.fieldVisit || null,
      );
      return;
    }

    const tagBtn = e.target.closest('[data-tag]');
    if (tagBtn) {
      const tag = tagBtn.dataset.tag;
      close({ via: 'tag', syncRoute: true });
      onFilterTag?.(tag);
      return;
    }

    const relBtn = e.target.closest('[data-open-related]');
    if (relBtn) {
      const nextId = relBtn.dataset.openRelated;
      close({ via: 'related', syncRoute: false });
      onOpenRelated?.(nextId);
      return;
    }

    const zoomEl = e.target.closest('[data-zoom-src]');
    if (zoomEl) {
      openPhotoLightbox({
        src: zoomEl.dataset.zoomSrc,
        caption: zoomEl.dataset.zoomCaption || story.title,
        credit: zoomEl.dataset.zoomCredit || '',
      });
      return;
    }

    const locBtn = e.target.closest('[data-reader-locate]');
    if (locBtn) {
      const savedScroll = window.innerWidth >= 820 ? (scrollerEl?.scrollTop || 0) : mobileScrollEl.scrollTop;
      const miniSvg = locBtn.querySelector('.ml-mini-globe-svg');
      close({ via: 'locate', syncRoute: false });
      onOpenPlaceOnGlobe?.(locBtn.dataset.readerLocate, {
        tab: 'story',
        storyId: story.id,
        storyReaderOpen: true,
        readerScrollTop: savedScroll,
        sourceEl: miniSvg,
        lat: story.lat,
        lon: story.lon,
      });
      return;
    }

    const enterBtn = e.target.closest('[data-reader-enter]');
    if (enterBtn) {
      const savedScroll = window.innerWidth >= 820 ? (scrollerEl?.scrollTop || 0) : mobileScrollEl.scrollTop;
      const rect = stageEl?.getBoundingClientRect?.() || null;
      close({ via: 'enter-3d', syncRoute: false });
      onEnterScene?.(
        story.placeId,
        story.primaryExperienceId,
        {
          tab: 'story',
          storyId: story.id,
          storyReaderOpen: true,
          readerScrollTop: savedScroll,
          originRect: rect,
          mediaEl,
          mediaUrl: leadFrame.url || '',
          focalPoint: story.focalPoint || leadFrame.position || '50% 44%',
          entryMode: story.spatialPortal?.entryMode || (story.fieldVisit ? 'direct-match' : 'aperture-portal'),
        },
        story.fieldVisit || null,
      );
      return;
    }

    const likeBtn = e.target.closest('[data-action-like]');
    if (likeBtn) {
      const res = storage.toggleReaction?.(story.id, 'like');
      isLiked = Boolean(res?.active);
      likeBtn.classList.toggle('is-liked', isLiked);
      likeBtn.setAttribute('aria-pressed', String(isLiked));
      likeBtn.innerHTML = `${icon(isLiked ? 'heartFilled' : 'heart', 20)}<span>${isLiked ? '已喜欢' : '喜欢'}</span>`;
      onReactionChange?.();
      return;
    }

    const saveBtn = e.target.closest('[data-action-save]');
    if (saveBtn) {
      const res = storage.toggleReaction?.(story.id, 'bookmark');
      isSaved = Boolean(res?.active);
      saveBtn.classList.toggle('is-saved', isSaved);
      saveBtn.setAttribute('aria-pressed', String(isSaved));
      saveBtn.innerHTML = `${icon(isSaved ? 'bookmarkFilled' : 'bookmark', 20)}<span>${isSaved ? '已收藏' : '收藏'}</span>`;
      showToast(isSaved ? '已收入「收藏」' : '已从「收藏」移出');
      onReactionChange?.();
      return;
    }

    if (e.target.closest('[data-action="focus-comment"]')) {
      commentInputEl?.focus?.();
      commentInputEl?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    }
  });

  const commentForm = detailEl.querySelector('[data-comment-form]');
  if (commentForm && commentInputEl) {
    scope.listen(commentForm, 'submit', (e) => {
      e.preventDefault();
      const text = commentInputEl.value.trim();
      if (!text) return;
      storage.addUserNote?.({ storyId: story.id, placeId: story.placeId, text });
      commentInputEl.value = '';
      if (commentsListEl) commentsListEl.innerHTML = renderCommentsHtml();
      showToast('观察已留在现场');
    });
  }

  return {
    element: detailEl,
    scrollTo(y) {
      if (window.innerWidth >= 820 && scrollerEl) scrollerEl.scrollTop = y;
      else mobileScrollEl.scrollTop = y;
    },
    getScrollTop: () => (window.innerWidth >= 820 ? (scrollerEl?.scrollTop || 0) : mobileScrollEl.scrollTop),
    close,
  };
}
