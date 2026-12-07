import { createDisposableScope } from '../core/disposable.mjs';
import { icon, esc } from '../design-system/icons.mjs';
import { openPhotoLightbox, showToast } from '../design-system/lightbox.mjs';
import {
  renderNakedTabRail,
  renderEtchedMetaLine,
  getThemeMode,
  toggleThemeMode,
} from '../design-system/v3/v3-primitives.mjs';
import { describeAlpineLoadout, describeDiveLoadout } from '../domain/loadout-model.mjs';
import { computePassportSummary } from '../domain/passport-model.mjs';
import { openWardrobeSheet, mountDiveAvatarPreview } from './wardrobe-sheet.mjs';

const GHOST_PASSPORT_INVITATIONS = [
  { placeId: 'soneva-jani-water-villa', expId: 'tabuhan-dive', name: '马尔代夫水屋', tag: '海岛 · 3D', cover: './scene-visits/covers/r03-water-villa.webp' },
  { placeId: 'rome-colosseum', expId: 'landmark-rome', name: '罗马斗兽场', tag: '古迹 · 3D', cover: './scene-visits/covers/rome-colosseum.webp' },
  { placeId: 'everest', expId: 'everest-3d', name: '珠穆朗玛峰', tag: '雪山 · 3D', cover: './assets/photography/everest-card.webp' },
  { placeId: 'berlin-brandenburg-gate', expId: 'landmark-berlin', name: '勃兰登堡门', tag: '地标 · 3D', cover: './scene-visits/covers/berlin-brandenburg-gate.webp' },
];

/**
 * Tab 3: Minimal Paper Gallery Profile & Passport (`Paper #F7F6F2` Polarity).
 * - Preserves `suspendProfileAvatar()` / `ensureSimAvatar()` WebGL mutual exclusion with `wardrobe-sheet`
 * - Restrained copy & uncluttered 3D avatar showcase (drag to rotate directly)
 */
export function mountProfileSurface(host, {
  destinationRegistry,
  storyRegistry = null,
  storage,
  initialSection = null,
  initialScrollTop = 0,
  onOpenStory,
  onVisitPlace,
  onEnterScene,
} = {}) {
  const scope = createDisposableScope();
  const root = document.createElement('section');
  root.className = 'ml-profile-surface';
  root.setAttribute('aria-label', '我的空间护照');

  const initialPosts = storage.loadUgcPosts?.() || [];
  const initialJournals = storage.loadJournals?.() || [];
  const initialReactions = storage.loadReactions?.() || { likes: [], bookmarks: [] };
  const initialWish = storage.loadWishlist?.() || [];
  const hasSavedInit = (initialReactions.bookmarks?.length || 0) + (initialReactions.likes?.length || 0) + initialWish.length > 0;
  const validSections = new Set(['posts', 'saved', 'journals', 'stamps']);
  let activeSection = validSections.has(initialSection)
    ? initialSection
    : (initialPosts.length > 0 ? 'posts' : (hasSavedInit ? 'saved' : (initialJournals.length > 0 ? 'journals' : 'posts')));
  let avatarLook = 'pinoc'; // 'pinoc' | 'alpine' | 'dive'
  let mountedLook = null;
  let avatarCtrl = null;
  let wardrobeOpen = false;

  root.innerHTML = `
    <div class="ml-profile-container">
      <header class="v3-profile-top">
        <div class="v3-profile-title-group">
          <h1>我的护照</h1>
          <span class="v3-profile-rank-pill" data-explorer-rank>Lv.1</span>
        </div>
        <div style="display:flex;align-items:center;gap:4px">
          <button type="button" class="v3-optical-action-glyph v3-profile-theme-btn" data-toggle-theme aria-label="${getThemeMode() === 'nocturne' ? '切换浅色模式' : '切换夜间模式'}" title="切换浅色 / 夜间模式">
            ${icon(getThemeMode() === 'nocturne' ? 'sun' : 'moon', 17)}
          </button>
        </div>
      </header>

      <section class="v3-profile-stage">
        <div class="v3-profile-avatar-wrap">
          <div class="ml-avatar-stage v3-profile-avatar-box" data-profile-avatar aria-label="三维个人数字分身，左右拖动可旋转"></div>
          <span class="v3-avatar-rotate-badge" data-avatar-rotate-badge aria-hidden="true">${icon('rotate360', 14)}</span>
        </div>
        <div class="v3-profile-stage-bar" data-sim-controls></div>
      </section>

      <div data-passport-tabs></div>

      <div data-passport-body></div>
    </div>
  `;

  const rankEl = root.querySelector('[data-explorer-rank]');
  const avatarStage = root.querySelector('[data-profile-avatar]');
  const simControlsSlot = root.querySelector('[data-sim-controls]');
  const tabsSlot = root.querySelector('[data-passport-tabs]');
  const bodySlot = root.querySelector('[data-passport-body]');

  function suspendProfileAvatar() {
    if (!avatarCtrl) return;
    avatarCtrl.destroy?.();
    avatarCtrl = null;
    mountedLook = null;
  }

  async function ensureSimAvatar(alpineLoadout, diveLoadout) {
    if (wardrobeOpen) return;
    if (avatarCtrl && mountedLook === avatarLook) {
      if (avatarLook === 'pinoc') {
        avatarCtrl.setTheme?.(getThemeMode());
      } else {
        avatarCtrl.setLoadout?.(avatarLook === 'dive' ? diveLoadout : alpineLoadout);
      }
      return;
    }
    suspendProfileAvatar();
    const targetLook = avatarLook;
    try {
      if (targetLook === 'pinoc') {
        const { mountPinocShowcase } = await import('../../assets/pinoc-avatar/pinoc-avatar-runtime.mjs');
        if (scope.disposed || wardrobeOpen || avatarLook !== 'pinoc' || !avatarStage.isConnected) return;
        const ctrl = await mountPinocShowcase(avatarStage, {
          initialVariant: 'fusion',
          initialMode: 'orbit',
          initialCrop: 'body',
          theme: getThemeMode(),
          showControls: false,
          maxPixelRatio: 1.75,
          onError: () => {
            if (!scope.disposed && !wardrobeOpen && avatarLook === 'pinoc') {
              avatarLook = 'alpine';
              renderDataPanels();
            }
          },
        });
        if (!ctrl || scope.disposed || wardrobeOpen || avatarLook !== 'pinoc' || !avatarStage.isConnected) {
          ctrl?.destroy?.();
          if (!ctrl && !scope.disposed && !wardrobeOpen && avatarLook === 'pinoc') {
            avatarLook = 'alpine';
            renderDataPanels();
          }
          return;
        }
        avatarCtrl = ctrl;
        mountedLook = 'pinoc';
      } else if (targetLook === 'dive') {
        const ctrl = await mountDiveAvatarPreview(avatarStage, { loadout: diveLoadout, focusSlot: 'full' });
        if (scope.disposed || wardrobeOpen || avatarLook !== 'dive' || !avatarStage.isConnected) {
          ctrl?.destroy?.();
          return;
        }
        avatarCtrl = ctrl;
        mountedLook = 'dive';
      } else {
        const { mountAvatar } = await import('../../avatar-viewer.mjs');
        if (scope.disposed || wardrobeOpen || avatarLook !== 'alpine' || !avatarStage.isConnected) return;
        avatarCtrl = await mountAvatar(avatarStage, {
          theme: 'expedition',
          profilePortrait: false,
          loadout: alpineLoadout,
        });
        mountedLook = 'alpine';
      }
    } catch {
      if (targetLook === 'pinoc' && !scope.disposed && !wardrobeOpen) {
        avatarLook = 'alpine';
        renderDataPanels();
      }
    }
  }

  function renderDataPanels() {
    const profile = storage.loadProfile();
    const alpineInfo = describeAlpineLoadout(profile);
    const diveInfo = describeDiveLoadout(profile.diveLoadout);
    const ugcPosts = storage.loadUgcPosts?.() || [];
    const journals = storage.loadJournals?.() || [];
    const stamps = storage.loadPassportStamps?.() || [];
    const wishlist = storage.loadWishlist?.() || [];
    const reactions = storage.loadReactions?.() || { likes: [], bookmarks: [] };
    const legacySaved = storage.loadSavedStories?.() || [];
    const savedStoryIds = new Set([...(reactions.bookmarks || []), ...(reactions.likes || []), ...legacySaved]);
    const allStories = storyRegistry?.getV3FeedNotes
      ? storyRegistry.getV3FeedNotes(storage)
      : (storyRegistry?.getAll?.() || []);
    const savedStories = allStories.filter((s) => s.sourceKind !== 'user-published' && savedStoryIds.has(s.id));

    const summary = computePassportSummary({
      stamps,
      journals,
      wishlist,
      placesById: destinationRegistry.getMap(),
    });
    const savedTotal = savedStories.length + summary.wishlistPlaces.length;

    rankEl.textContent = summary.visitedCount > 0
      ? `${summary.explorerRank} · ${summary.visitedCount} 现场`
      : summary.explorerRank;

    simControlsSlot.innerHTML = `
      <div class="v3-avatar-look-switch" role="tablist" aria-label="切换数字分身着装">
        <button type="button" class="v3-avatar-look-pill${avatarLook === 'pinoc' ? ' is-active' : ''}" data-avatar-look="pinoc" role="tab" aria-selected="${avatarLook === 'pinoc'}">日常</button>
        <button type="button" class="v3-avatar-look-pill${avatarLook === 'alpine' ? ' is-active' : ''}" data-avatar-look="alpine" role="tab" aria-selected="${avatarLook === 'alpine'}">远征</button>
        <button type="button" class="v3-avatar-look-pill${avatarLook === 'dive' ? ' is-active' : ''}" data-avatar-look="dive" role="tab" aria-selected="${avatarLook === 'dive'}">潜游</button>
      </div>
      <button type="button" class="v3-avatar-atelier-btn" data-edit-kit="${avatarLook === 'dive' ? 'dive' : 'alpine'}">
        <span>试衣间</span>
        ${icon('chevronRight', 13)}
      </button>
    `;

    tabsSlot.innerHTML = renderNakedTabRail({
      items: [
        { id: 'posts', label: '作品', badge: ugcPosts.length || null, attrs: 'data-sec="posts"' },
        { id: 'saved', label: '收藏', badge: savedTotal || null, attrs: 'data-sec="saved"' },
        { id: 'journals', label: '拍立得', badge: journals.length || null, attrs: 'data-sec="journals"' },
        { id: 'stamps', label: '邮戳', badge: summary.stamps.length || null, attrs: 'data-sec="stamps"' },
      ],
      activeId: activeSection,
      className: 'has-baseline',
    });

    if (activeSection === 'posts') {
      bodySlot.innerHTML = ugcPosts.length ? `
        <div class="v3-profile-gallery">
          ${ugcPosts.map((post) => {
            const imgSrc = post.imageDataUrl || post.coverUrl || destinationRegistry.getById(post.placeId)?.hero?.thumb || '';
            const hasTeleport = Boolean(post.fieldVisit);
            return `
              <article class="v3-spatial-portal-card">
                <div class="v3-gallery-media">
                  ${imgSrc ? `<img src="${esc(imgSrc)}" alt="${esc(post.title)}" style="cursor:zoom-in" data-zoom-post="${esc(post.id)}">` : ''}
                  <button type="button" class="v3-gallery-del" data-delete-post="${esc(post.id)}" aria-label="删除这条作品">
                    ${icon('trash', 15)}
                  </button>
                </div>
                <div class="v3-gallery-meta">
                  <strong>${esc(post.title)}</strong>
                  <div class="v3-gallery-foot">
                    ${renderEtchedMetaLine([post.placeName || post.placeId])}
                    <button type="button" class="v3-discovery-jump" style="white-space:nowrap" data-revisit="${esc(post.placeId)}" data-post-id="${esc(post.id)}">
                      <span>${hasTeleport ? '同款机位' : '重返'}</span>
                      ${icon('arrowUpRight', 12)}
                    </button>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      ` : `
        <div class="v3-empty-whisper">
          <strong>还没有快门作品</strong>
          <p>进入任意 3D 现场按下快门，同款机位将收藏在这里。</p>
          <div class="v3-ghost-invites">
            ${GHOST_PASSPORT_INVITATIONS.filter(inv => destinationRegistry?.getById(inv.placeId)?.has3DScene).map((inv) => `
              <button type="button" class="v3-ghost-invite" data-quick-start="${esc(inv.placeId)}" data-quick-exp="${esc(inv.expId || '')}">
                <span class="v3-ghost-invite-thumb">
                  <img src="${esc(inv.cover)}" alt="${esc(inv.name)}" loading="lazy" decoding="async">
                </span>
                <span class="v3-ghost-invite-copy">
                  <strong>${esc(inv.name)}</strong>
                  <span class="v3-ghost-invite-meta">
                    <span class="v3-etched-meta-line"><span class="v3-portal-dot"></span><span>${esc(inv.tag)}</span></span>
                    <span class="v3-ghost-invite-arrow" aria-hidden="true">${icon('arrowUpRight', 12)}</span>
                  </span>
                </span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    } else if (activeSection === 'journals') {
      bodySlot.innerHTML = journals.length ? `
        <div class="v3-profile-gallery">
          ${journals.map((j) => {
            const imgSrc = j.imageDataUrl || j.coverUrl || '';
            return `
              <article class="v3-spatial-portal-card">
                <div class="v3-gallery-media">
                  ${imgSrc ? `<img src="${esc(imgSrc)}" alt="${esc(j.title)}" style="cursor:zoom-in" data-zoom-journal="${esc(j.id)}">` : ''}
                  <button type="button" class="v3-gallery-del" data-delete-journal="${esc(j.id)}" aria-label="删除这张现场拍立得">
                    ${icon('trash', 15)}
                  </button>
                </div>
                <div class="v3-gallery-meta">
                  <strong>${esc(j.title)}</strong>
                  <div class="v3-gallery-foot">
                    ${renderEtchedMetaLine([j.placeName || j.countryName, j.createdAt])}
                    <button type="button" class="v3-discovery-jump" style="white-space:nowrap" data-revisit="${esc(j.placeId)}"><span>去这里</span>${icon('arrowUpRight', 12)}</button>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      ` : `
        <div class="v3-empty-whisper">
          <strong>还没有现场拍立得</strong>
          <p>在 3D 现场按下快门，自动冲洗保存相纸。</p>
          <button type="button" class="v3-tonal-cta" data-go-world>去地球挑一站</button>
        </div>
      `;
    } else if (activeSection === 'stamps') {
      bodySlot.innerHTML = summary.stamps.length ? `
        <div class="v3-stamp-grid">
          ${summary.stamps.map((st) => {
            const pInfo = destinationRegistry.getById(st.placeId);
            const elevBadge = pInfo?.elevationLabel || '';
            const sealText = st.completed ? '机位已集齐' : '实地签注';
            const crestChar = esc(String(st.name || '行').slice(0, 1));
            return `
              <button type="button" class="v3-stamp-card${st.completed ? ' is-complete' : ''}" data-passport-stamp="${esc(st.placeId)}" data-revisit="${esc(st.placeId)}">
                <div class="v3-stamp-head">
                  <span class="v3-stamp-seal">${icon('stamp', 13)} ${esc(sealText)}</span>
                  <span class="v3-stamp-emboss-ring" aria-hidden="true"><span>${crestChar}</span></span>
                </div>
                <strong>${esc(st.name)}</strong>
                <small>${esc([st.country, elevBadge].filter(Boolean).join(' · '))}</small>
                <small style="font-family:var(--v3-font-mono);margin-top:4px">${esc(st.date)}</small>
              </button>
            `;
          }).join('')}
        </div>
      ` : `
        <div class="v3-empty-whisper">
          <strong>还没有城市邮戳</strong>
          <p>踏入任意 3D 现场，即可点亮一枚邮戳。</p>
          ${destinationRegistry?.getById('everest')?.has3DScene ? '<button type="button" class="v3-tonal-cta is-accent" data-quick-start="everest" data-quick-exp="everest-3d">去珠峰打卡</button>' : ''}
        </div>
      `;
    } else {
      bodySlot.innerHTML = savedTotal ? `
        <div style="display:flex;flex-direction:column;gap:18px">
          ${savedStories.length ? `
            <div>
              <div class="v3-saved-group-label">手记（${savedStories.length}）</div>
              <div class="v3-profile-gallery">
                ${savedStories.map((st) => {
                  const thumb = st.frames?.[0]?.url || st.media?.[0]?.posterUrl || './assets/photography/everest-card.webp';
                  return `
                    <article class="v3-spatial-portal-card" style="cursor:pointer" role="button" tabindex="0" data-open-saved-story="${esc(st.id)}">
                      <div class="v3-gallery-media">
                        <img src="${esc(thumb)}" alt="${esc(st.title)}" loading="lazy">
                      </div>
                      <div class="v3-gallery-meta">
                        <strong>${esc(st.title)}</strong>
                        ${renderEtchedMetaLine([st.placeName || ''])}
                      </div>
                    </article>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}
          ${summary.wishlistPlaces.length ? `
            <div>
              <div class="v3-saved-group-label">心愿坐标（${summary.wishlistPlaces.length}）</div>
              <div class="ml-place-list">
                ${summary.wishlistPlaces.map((p) => `
                  <div class="ml-place-row" style="justify-content:space-between">
                    <button type="button" data-revisit="${esc(p.id)}" style="display:flex;align-items:center;gap:12px;flex:1;min-width:0;text-align:left">
                      <div class="ml-place-row-thumb ml-media-frame is-loaded">
                        ${p.hero.thumb ? `<img src="${esc(p.hero.thumb)}" alt="" style="opacity:1">` : ''}
                      </div>
                      <div class="ml-place-row-info">
                        <div class="ml-place-row-title">
                          <strong>${esc(p.name)}</strong>
                          ${p.has3DScene && p.primaryExperience?.driver !== 'sharp-photo' ? `<span class="v3-portal-dot"></span>` : ''}
                        </div>
                        <span class="ml-place-row-sub">${esc(p.countryName)} · ${esc(p.categoryLabel)}</span>
                      </div>
                    </button>
                    <button type="button" class="v3-optical-action-glyph is-liked" data-remove-wish="${esc(p.id)}" aria-label="移出心愿单">
                      ${icon('heartFilled', 16)}
                    </button>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      ` : `
        <div class="v3-empty-whisper">
          <strong>还没有收藏</strong>
          <p>喜欢的手记与心动坐标都会收在这里。</p>
          <button type="button" class="v3-tonal-cta" data-go-world>去地球逛逛</button>
        </div>
      `;
    }

    ensureSimAvatar(alpineInfo.loadout, diveInfo.loadout);
  }

  scope.listen(root, 'keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const savedCard = e.target.closest?.('[data-open-saved-story]');
    if (savedCard) {
      e.preventDefault();
      onOpenStory?.(savedCard.dataset.openSavedStory, { section: activeSection, scrollY: root.scrollTop });
    }
  });

  scope.listen(root, 'click', (e) => {
    const themeBtn = e.target.closest('[data-toggle-theme]');
    if (themeBtn) {
      const next = toggleThemeMode();
      storage.saveThemeMode?.(next);
      avatarCtrl?.setTheme?.(next);
      themeBtn.setAttribute('aria-label', next === 'nocturne' ? '切换浅色模式' : '切换夜间模式');
      themeBtn.innerHTML = icon(next === 'nocturne' ? 'sun' : 'moon', 17);
      showToast(next === 'nocturne' ? '已切换夜间模式' : '已切换浅色模式');
      return;
    }
    const lookBtn = e.target.closest('[data-avatar-look]');
    if (lookBtn) {
      const rawLook = lookBtn.dataset.avatarLook;
      const nextLook = rawLook === 'pinoc' || rawLook === 'dive' ? rawLook : 'alpine';
      if (nextLook !== avatarLook) {
        avatarLook = nextLook;
        renderDataPanels();
      }
      return;
    }
    const openSavedStory = e.target.closest('[data-open-saved-story]');
    if (openSavedStory) {
      onOpenStory?.(openSavedStory.dataset.openSavedStory, { section: activeSection, scrollY: root.scrollTop });
      return;
    }
    const secBtn = e.target.closest('[data-sec]');
    if (secBtn) {
      activeSection = secBtn.dataset.sec;
      renderDataPanels();
      return;
    }
    const kitBtn = e.target.closest('[data-edit-kit]');
    if (kitBtn) {
      const initialKind = kitBtn.dataset.editKit === 'dive' ? 'dive' : 'alpine';
      wardrobeOpen = true;
      suspendProfileAvatar();
      openWardrobeSheet({
        kind: initialKind,
        allowKitSwitch: true,
        storage,
        onSaveOnly: () => {
          wardrobeOpen = false;
          renderDataPanels();
        },
        onConfirmDepart: (snapshot, _profile, chosenKind) => {
          wardrobeOpen = false;
          const originCtx = { profileSection: activeSection, scrollY: root.scrollTop };
          if (chosenKind === 'dive') {
            onEnterScene?.('soneva-jani-water-villa', 'tabuhan-dive', snapshot, originCtx);
          } else {
            onEnterScene?.('everest', 'everest-3d', snapshot, originCtx);
          }
        },
        onClose: () => {
          wardrobeOpen = false;
          if (!scope.disposed && root.isConnected) {
            const p = storage.loadProfile();
            ensureSimAvatar(describeAlpineLoadout(p).loadout, describeDiveLoadout(p.diveLoadout).loadout);
          }
        },
      });
      return;
    }
    const delPostBtn = e.target.closest('[data-delete-post]');
    if (delPostBtn) {
      e.stopPropagation();
      const res = storage.deleteUgcPost?.(delPostBtn.dataset.deletePost);
      if (res?.removed) {
        renderDataPanels();
        showToast(`已删除「${res.removed.title}」`, {
          durationMs: 5000,
          actionLabel: '撤销',
          onAction() {
            storage.publishUgcPost?.(res.removed);
            if (!scope.disposed && root.isConnected) {
              renderDataPanels();
            }
            showToast('已恢复这条作品');
          },
        });
      }
      return;
    }
    const zoomPost = e.target.closest('[data-zoom-post]');
    if (zoomPost) {
      const item = (storage.loadUgcPosts?.() || []).find((x) => x.id === zoomPost.dataset.zoomPost);
      if (item) {
        openPhotoLightbox({
          src: item.imageDataUrl || item.coverUrl,
          caption: `${item.title} · ${item.voiceNote || ''}`,
        });
      }
      return;
    }
    const deleteBtn = e.target.closest('[data-delete-journal]');
    if (deleteBtn) {
      e.stopPropagation();
      const { removed, index } = storage.deleteJournal(deleteBtn.dataset.deleteJournal);
      if (removed) {
        renderDataPanels();
        showToast(`已移除「${removed.title}」`, {
          durationMs: 5000,
          actionLabel: '撤销',
          onAction() {
            storage.restoreJournal(removed, index);
            if (!scope.disposed && root.isConnected) {
              renderDataPanels();
            }
            showToast('已恢复这张现场拍立得');
          },
        });
      }
      return;
    }
    const zoomJ = e.target.closest('[data-zoom-journal]');
    if (zoomJ) {
      const item = storage.loadJournals().find((x) => x.id === zoomJ.dataset.zoomJournal);
      if (item) {
        openPhotoLightbox({
          src: item.imageDataUrl || item.coverUrl,
          caption: `${item.title} · ${item.summary}`,
        });
      }
      return;
    }
    const revisitBtn = e.target.closest('[data-revisit]');
    if (revisitBtn) {
      const postId = revisitBtn.dataset.postId;
      if (postId) {
        const post = (storage.loadUgcPosts?.() || []).find((p) => p.id === postId);
        if (post?.fieldVisit && onEnterScene) {
          onEnterScene(post.placeId, post.experienceId || null, null, {
            mediaUrl: post.imageDataUrl || post.coverUrl || '',
            focalPoint: post.focalPoint || '50% 44%',
            entryMode: 'direct-match',
            fieldVisit: post.fieldVisit,
            profileSection: activeSection,
            scrollY: root.scrollTop,
          });
          return;
        }
      }
      onVisitPlace?.(revisitBtn.dataset.revisit, { section: activeSection, scrollY: root.scrollTop });
      return;
    }
    const removeWish = e.target.closest('[data-remove-wish]');
    if (removeWish) {
      storage.toggleWishlist(removeWish.dataset.removeWish);
      renderDataPanels();
      showToast('已移出心愿单');
      return;
    }
    const quickStart = e.target.closest('[data-quick-start]');
    if (quickStart) {
      onEnterScene?.(quickStart.dataset.quickStart, quickStart.dataset.quickExp || null, null, {
        profileSection: activeSection,
        scrollY: root.scrollTop,
      });
      return;
    }
    if (e.target.closest('[data-go-world]')) {
      onVisitPlace?.(null);
    }
  });

  host.replaceChildren(root);
  renderDataPanels();
  getThemeMode();
  if (Number(initialScrollTop) > 0) {
    requestAnimationFrame(() => {
      if (!scope.disposed && root.isConnected) root.scrollTop = Number(initialScrollTop) || 0;
    });
  }

  return {
    kind: 'profile',
    getActiveSection: () => activeSection,
    destroy() {
      suspendProfileAvatar();
      scope.dispose();
      root.remove();
    },
  };
}
