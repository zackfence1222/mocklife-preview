import { createDisposableScope } from '../core/disposable.mjs';
import { icon, esc } from '../design-system/icons.mjs';
import { openPhotoLightbox, showToast } from '../design-system/lightbox.mjs';
import { captureFieldMoment, captureRawLiveFrame, captureSplitFrameDiptych, formatCoord } from '../core/canvas-capture.mjs';
import { describeAlpineLoadout, describeDiveLoadout } from '../domain/loadout-model.mjs';
import { openWardrobeSheet } from './wardrobe-sheet.mjs';
import { ALL_MOUNTAIN_PLACE_IDS } from '../registries/mountain-expeditions-registry.mjs';

const WALK_HINT_KEY = 'mocklife.v3.walk_hint_seen';
let cachedComparisons = null;

async function getComparisonsForPlace(place) {
  if (Array.isArray(place?.comparisons) && place.comparisons.length) {
    return place.comparisons;
  }
  if (!cachedComparisons) {
    try {
      const mod = await import('../../field-atlas/media/comparisons.mjs');
      cachedComparisons = mod?.comparisons || {};
    } catch {
      cachedComparisons = {};
    }
  }
  return cachedComparisons[place?.id] || [];
}

function safeGetFlag(key) {
  try {
    return globalThis.localStorage?.getItem?.(key) || null;
  } catch {
    return null;
  }
}

function safeSetFlag(key, value) {
  try {
    globalThis.localStorage?.setItem?.(key, String(value));
  } catch {}
}

function playShutterClick(isMuted) {
  if (isMuted) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const len = Math.floor((ctx.sampleRate || 44100) * 0.045);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate || 44100);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.exp(-i / (len * 0.16));
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    setTimeout(() => { try { ctx.close(); } catch {} }, 140);
  } catch {}
}

/**
 * Unified Silent Viewfinder Shell (`V3ViewfinderHUD`).
 */
export function mountExperienceShell(host, {
  place,
  experience,
  driver,
  isPromotedStream = false,
  loadoutSnapshot = null,
  fieldVisit = null,
  transitionContext = null,
  portalController = null,
  fromPoseShare = false,
  exitLabel = '返回世界',
  storage,
  onUgcPublished,
  onExitToPlace,
  onOpenProfilePassport,
} = {}) {
  const scope = createDisposableScope();
  const startedAt = Date.now();
  let muted = storage.isMuted();
  let instance = null;
  let pausedModal = null;
  let shutterComposerEl = null;
  let shutterOpening = false;
  let shutterCancelled = false;

  const capsuleTitle = experience?.shortTitle || place.shortName || place.name;
  const wardrobeKind = experience?.wardrobeKind
    || place?.wardrobeKind
    || ((place?.id === 'everest' || ALL_MOUNTAIN_PLACE_IDS.has(place?.id)) ? 'alpine' : (place?.id === 'soneva-jani-water-villa' ? 'dive' : null));
  const isGearHeavy = driver.id === 'everest-3d'
    || driver.id === 'everest-traverse'
    || driver.id === 'mountain-expedition'
    || driver.id === 'tabuhan-dive'
    || (driver.id === 'real-scene' && (place?.id === 'everest' || place?.id === 'soneva-jani-water-villa' || ALL_MOUNTAIN_PLACE_IDS.has(place?.id)));
  const defaultViewMode = isPromotedStream
    ? 'first'
    : (experience?.defaultViewMode || (isGearHeavy ? 'third' : 'first'));
  const normalizeLightingPresets = (raw) => {
    if (!Array.isArray(raw) || raw.length !== 2) return null;
    return raw.map((p, idx) => (typeof p === 'string'
      ? { id: p, label: p }
      : { id: p?.id || p?.label || `preset-${idx}`, label: p?.label || p?.id || '时相' }));
  };
  let lightingPresets = normalizeLightingPresets(experience?.lightingPresets)
    || normalizeLightingPresets(driver?.lightingPresets)
    || null;
  let activeLightingIdx = 0;
  let currentLoadoutSnapshot = loadoutSnapshot;
  const canOuterKitUpdate = Boolean(wardrobeKind && (driver.id === 'real-scene' || driver.id === 'everest-traverse' || driver.id === 'mountain-expedition'));
  const driverLensActions = Array.isArray(driver?.lensActions) ? driver.lensActions : [];

  let hasPoseShareParam = false;
  try {
    hasPoseShareParam = Boolean(fromPoseShare || fieldVisit?.fromPoseShare || transitionContext?.fromPoseShare || new URLSearchParams(location?.search || '').has('pose'));
  } catch {}

  const initialAnchors = experience?.discoveryAnchors || experience?.guideNodes || place?.guideNodes || place?.routeAnchors || place?.stops || [];
  let discoveryState = {
    discoveredIds: [],
    total: Array.isArray(initialAnchors) ? initialAnchors.length : 0,
    completed: false,
  };
  let stampRevealed = false;
  let nearSpot = null;
  let nearDwellTimer = 0;

  let latestTelemetry = {
    stageLabel: fieldVisit?.actionLabel || experience?.shortTitle || experience?.title || place.shortName,
    elevationLabel: place.elevationLabel || '',
    elevationM: experience?.elevationM ?? place?.elevationM ?? null,
    vistaLabel: experience?.vistaLabel || '',
  };
  let lastCapturedRecord = null;
  let lastLiveFrameCanvas = null;
  let lastSnapshotDataUrl = null;
  let guidedActive = false;
  let viewMode = defaultViewMode;
  let lensStripOpen = false;
  let autoPausedByVisibility = false;
  let idleTimer = 0;
  let portalSettled = Boolean(isPromotedStream);
  let autoWalking = false;
  let autoWalkTimer = 0;
  let arrivalWhisperShown = false;
  const spatialPhoto = driver.id === 'sharp-photo';
  const hasNativeSwimControls = driver.id === 'published-scene' && experience.librarySceneId === 'tabuhan';

  const canOuterJoystick = Boolean(
    driver.supportsGuidedCruise || driver.id === 'national-trail' || driver.id === 'landmark-roam' || driver.id === 'real-scene',
  );
  const supportsViewToggle = Boolean(driver.supportsViewToggle || driver.id === 'real-scene');
  const supportsVista = Boolean(driver.supportsGuidedCruise || driver.id === 'real-scene' || spatialPhoto);

  const root = document.createElement('section');
  root.className = `ml-exp-shell v3-viewfinder-root${isPromotedStream ? ' is-promoted-stream' : ''}`;
  root.setAttribute('aria-label', `${place.name} · ${spatialPhoto ? '立体照片' : '三维现场'}`);

  root.innerHTML = `
    <div class="ml-exp-stage" data-stage-container></div>

    <div class="v3-entry-fallback${(portalController || isPromotedStream) ? ' is-dissolved' : ''}" data-poster${isPromotedStream ? ' hidden' : ''}>
      ${place.hero?.url ? `<img class="v3-entry-fallback-bg" src="${esc(place.hero.url)}" alt="">` : ''}
      <div class="v3-progressive-veil is-bottom" style="height:160px" aria-hidden="true"><i></i><i></i></div>
      <div class="v3-entry-fallback-copy">
        <span class="v3-etched-meta-line is-over-media">${esc(place.countryName || '')}${place.elevationLabel ? ' · ' + esc(place.elevationLabel) : ''}</span>
        <h1 class="v3-entry-title">${esc(place.name)}</h1>
        <p class="v3-entry-whisper" data-poster-status>正在推开${esc(place.shortName || place.name)}的风声与光影</p>
        <div data-poster-fallback hidden class="v3-entry-actions">
          <button type="button" class="v3-liquid-pill is-portal" data-retry-load>重新推入现场</button>
          <button type="button" class="v3-optical-action-glyph is-over-media" data-direct-exit>${esc(exitLabel)}</button>
        </div>
      </div>
    </div>

    <div class="v3-viewfinder-hud" data-viewfinder-hud>
      <div class="v3-progressive-veil is-top" style="height:64px" aria-hidden="true"><i></i><i></i></div>
      <header class="v3-vf-top">
        <button type="button" class="v3-optical-action-glyph is-over-media v3-vf-back v3-hud-interactive" data-open-pause data-direct-back aria-label="${esc(exitLabel)}" title="${esc(exitLabel)}">
          ${icon('back', 20)}
          <span class="v3-vf-title">${esc(capsuleTitle)}</span>
        </button>
        <span class="v3-etched-meta-line is-over-media v3-vf-meta" data-live-sub>${esc(formatMetaLine())}</span>
        <button type="button" class="v3-optical-action-glyph is-over-media v3-vf-mute v3-hud-interactive" data-toggle-mute ${hasNativeSwimControls ? 'hidden' : ''} aria-pressed="${muted}" aria-label="${muted ? '开启环境声音' : '静音'}">
          ${icon(muted ? 'volumeOff' : 'volumeOn', 19)}
        </button>
      </header>

      <div class="v3-whisper-banner" data-whisper-banner hidden></div>
      <div class="v3-discovery-hint" data-discovery-hint hidden></div>

      <footer class="v3-vf-bottom"${hasNativeSwimControls ? ' style="display:none"' : ''}>
        ${canOuterJoystick && !hasNativeSwimControls ? `
          <div class="v3-thumb-pad v3-hud-interactive" data-joystick aria-label="左下角拖动自由行走">
            <div class="v3-thumb-reticle" data-thumb-reticle>
              <span class="v3-thumb-ring"></span>
              <span class="v3-thumb-knob" data-joystick-knob></span>
            </div>
          </div>
        ` : '<div></div>'}

        <div class="v3-vf-right">
          <div class="v3-lens-strip v3-hud-interactive" data-lens-strip hidden>
            ${driverLensActions.map((act) => `
              <button type="button" class="v3-lens-item" data-lens-action="${esc(act.id)}" aria-label="${esc(act.label)}">
                ${icon(act.icon || 'compass', 14)}
                <span>${esc(act.label)}</span>
              </button>
            `).join('')}
            ${supportsViewToggle ? `
              <button type="button" class="v3-lens-item" data-toggle-view-mode aria-pressed="${viewMode === 'first'}">
                ${icon('eye', 15)}
                <span data-view-mode-label>${viewMode === 'first' ? '第一人称' : '第三人称'}</span>
              </button>
            ` : ''}
            ${driver.supportsGuidedCruise ? `
              <button type="button" class="v3-lens-item" data-toggle-guided aria-pressed="false">
                ${icon('play', 14)}
                <span data-guided-label>轻导览</span>
              </button>
            ` : ''}
            ${supportsVista ? `
              <button type="button" class="v3-lens-item" data-reset-pose aria-label="切换推荐观景位">
                <span data-vista-icon style="display:inline-flex">${icon('compass', 15)}</span>
                <span data-vista-label>${esc(latestTelemetry.vistaLabel || (spatialPhoto ? '回到原视角' : '观景位'))}</span>
              </button>
            ` : ''}
            ${(supportsViewToggle || isGearHeavy || driver.id === 'everest-3d' || driver.id === 'tabuhan-dive') ? `
              <button type="button" class="v3-lens-item" data-selfie-shutter aria-label="自拍合影取景">
                ${icon('user', 15)}
                <span>合影</span>
              </button>
            ` : ''}
            <button type="button" class="v3-lens-item" data-share-pose aria-label="分享同款机位">
              ${icon('arrowUpRight', 14)}
              <span>分享机位</span>
            </button>
            ${lightingPresets ? `
              <button type="button" class="v3-lens-item" data-lighting-preset aria-label="切换光影时相">
                ${icon('sparkles', 14)}
                <span data-lighting-label>${esc(lightingPresets[0]?.label || '时相')}</span>
              </button>
            ` : ''}
            ${canOuterKitUpdate ? `
              <button type="button" class="v3-lens-item" data-open-kit aria-label="调整行前穿搭">
                ${icon('shirt', 14)}
                <span>穿搭</span>
              </button>
            ` : ''}
          </div>

          <div class="v3-vf-shutter-cluster">
            <button type="button" class="v3-optical-action-glyph is-over-media v3-vf-lens-btn v3-hud-interactive" data-toggle-lens-strip aria-expanded="false" aria-label="展开取景器选项">
              ${icon('sliders', 18)}
            </button>
            <button type="button" class="v3-shutter-ring v3-hud-interactive" data-shutter aria-label="现场拍照留影" title="按下快门定格三维实拍">
              ${icon('camera', 22)}
            </button>
          </div>
        </div>
      </footer>
    </div>

    <div class="ml-camera-flash" data-flash></div>
    <div data-polaroid-slot></div>
    <div class="v3-stamp-reveal" data-stamp-reveal hidden></div>
  `;

  host.replaceChildren(root);

  const stageContainer = root.querySelector('[data-stage-container]');
  const hudEl = root.querySelector('[data-viewfinder-hud]');
  const poster = root.querySelector('[data-poster]');
  const posterStatus = root.querySelector('[data-poster-status]');
  const posterFallback = root.querySelector('[data-poster-fallback]');
  const liveSub = root.querySelector('[data-live-sub]');
  const whisperEl = root.querySelector('[data-whisper-banner]');
  const discoveryHintEl = root.querySelector('[data-discovery-hint]');
  const flashEl = root.querySelector('[data-flash]');
  const stampRevealEl = root.querySelector('[data-stamp-reveal]');
  const lensStripEl = root.querySelector('[data-lens-strip]');
  const lensToggleBtn = root.querySelector('[data-toggle-lens-strip]');

  function formatMetaLine() {
    if (spatialPhoto) return '立体照片';
    const parts = [];
    if (latestTelemetry.elevationLabel) parts.push(latestTelemetry.elevationLabel);
    else if (latestTelemetry.stageLabel && latestTelemetry.stageLabel !== capsuleTitle) parts.push(latestTelemetry.stageLabel);
    if (discoveryState.total > 0 && !String(latestTelemetry.elevationLabel || '').includes('机位已发现')) {
      parts.push(`${discoveryState.discoveredIds.length}/${discoveryState.total} 机位已发现`);
    }
    return parts.join(' · ') || '现场取景中';
  }

  function updateMetaLine() {
    if (liveSub) liveSub.textContent = formatMetaLine();
  }

  let whisperTimer = 0;
  function showWhisper(text, durationMs = 3000) {
    if (!whisperEl || !text) return;
    clearTimeout(whisperTimer);
    whisperEl.textContent = text;
    whisperEl.hidden = false;
    whisperTimer = scope.timeout(() => {
      if (whisperEl) whisperEl.hidden = true;
    }, durationMs);
  }

  let outerJoystickIntroHoldTimer = 0;
  let outerJoystickIntroCleanTimer = 0;
  function clearOuterJoystickIntro() {
    clearTimeout(outerJoystickIntroHoldTimer);
    clearTimeout(outerJoystickIntroCleanTimer);
    outerJoystickIntroHoldTimer = 0;
    outerJoystickIntroCleanTimer = 0;
    const ret = root.querySelector('[data-thumb-reticle]');
    ret?.classList.remove('is-intro', 'is-intro-fading');
  }
  function playOuterJoystickIntro() {
    const ret = root.querySelector('[data-thumb-reticle]');
    if (!ret) return;
    const isDesktopPointer = typeof window !== 'undefined'
      && window.innerWidth >= 820
      && window.matchMedia?.('(pointer: fine)')?.matches;
    if (isDesktopPointer) return;
    clearOuterJoystickIntro();
    ret.style.left = '50%';
    ret.style.top = '50%';
    ret.classList.add('is-intro');
    outerJoystickIntroHoldTimer = scope.timeout(() => {
      ret.classList.remove('is-intro');
      ret.classList.add('is-intro-fading');
      outerJoystickIntroCleanTimer = scope.timeout(() => {
        ret.classList.remove('is-intro-fading');
      }, 1250);
    }, 3000);
  }

  function revealPortalAndStage() {
    if (portalSettled) return;
    portalSettled = true;
    poster?.classList.add('is-dissolved');
    if (portalController && !portalController.isRevealed?.()) {
      portalController.revealScene?.();
    }
    try {
      storage.recordPassportStamp?.({
        placeId: place.id,
        placeName: place.shortName || place.name,
        countryName: place.countryName,
        region: place.region,
        elevationM: latestTelemetry.elevationM ?? experience?.elevationM ?? place?.elevationM ?? null,
        completed: false,
      });
    } catch {}
    playOuterJoystickIntro();
    if (!arrivalWhisperShown) {
      arrivalWhisperShown = true;
      if (hasPoseShareParam) {
        showWhisper('「好友邀你借这个机位站一下」', 3800);
      } else if (!safeGetFlag(WALK_HINT_KEY)) {
        safeSetFlag(WALK_HINT_KEY, '1');
        const isDesktopPointer = typeof window !== 'undefined'
          && window.innerWidth >= 820
          && window.matchMedia?.('(pointer: fine)')?.matches;
        const hint = spatialPhoto ? '拖动照片环视' : hasNativeSwimControls ? ''
          : driver.id === 'published-scene' ? (isDesktopPointer ? 'WASD 移动 · 拖动环视' : '摇杆移动 · 拖动环视')
          : (isDesktopPointer ? 'WASD 漫步 · 拖动环视 · 点地面走过去' : '左手摇杆漫步 · 右手环视 · 点地面走过去');
        if (hint) showWhisper(hint, 3200);
      }
    }
  }

  function setIdle(idle) {
    if (!hudEl) return;
    if (pausedModal || shutterComposerEl || lensStripOpen) {
      hudEl.classList.remove('is-idle');
      return;
    }
    hudEl.classList.toggle('is-idle', Boolean(idle));
  }

  function wakeHudAndScheduleIdle() {
    setIdle(false);
    clearTimeout(idleTimer);
    if (pausedModal || shutterComposerEl || lensStripOpen) return;
    idleTimer = scope.timeout(() => { setIdle(true); }, 2500);
  }
  wakeHudAndScheduleIdle();

  function cancelAutoWalk(reason = 'interrupt') {
    try { instance?.cancelWalkTo?.(reason); } catch {}
    if (!autoWalking) return;
    autoWalking = false;
    clearTimeout(autoWalkTimer);
    autoWalkTimer = 0;
    try { instance?.setJoystickVector?.(0, 0, false); } catch {}
  }

  function spawnGroundRipple(clientX, clientY) {
    const ripple = document.createElement('span');
    ripple.className = 'v3-ground-ripple';
    ripple.style.left = `${clientX.toFixed(1)}px`;
    ripple.style.top = `${clientY.toFixed(1)}px`;
    root.append(ripple);
    scope.timeout(() => ripple.remove(), 650);
  }

  function startAutoWalk(clientX, clientY) {
    cancelAutoWalk();
    spawnGroundRipple(clientX, clientY);
    if (typeof instance?.walkTo === 'function') {
      const w = Math.max(1, root.clientWidth || window.innerWidth || 1);
      const h = Math.max(1, root.clientHeight || window.innerHeight || 1);
      const ndc = { x: (clientX / w) * 2 - 1, y: -(clientY / h) * 2 + 1 };
      autoWalking = true;
      instance.walkTo(ndc);
      autoWalkTimer = scope.timeout(() => { autoWalking = false; }, 1800);
      return;
    }
    if (typeof instance?.setJoystickVector === 'function') {
      autoWalking = true;
      instance.setJoystickVector(0, 0.55, false);
      autoWalkTimer = scope.timeout(() => {
        autoWalking = false;
        instance?.setJoystickVector?.(0, 0, false);
      }, 1400);
    }
  }

  function triggerPassportStampReveal(label) {
    if (stampRevealed || !stampRevealEl) return;
    stampRevealed = true;
    storage.recordPassportStamp({
      placeId: place.id,
      placeName: place.shortName || place.name,
      countryName: place.countryName,
      region: place.region,
      elevationM: latestTelemetry.elevationM ?? experience?.elevationM ?? place?.elevationM ?? null,
      completed: true,
    });
    stampRevealEl.innerHTML = `
      <div class="v3-stamp-card is-metallic" role="status">
        <span class="v3-stamp-seal">${icon('stamp', 22)}</span>
        <div class="v3-stamp-copy">
          <small>城市护照 · 新邮戳</small>
          <strong>${esc(place.shortName || place.name)}</strong>
          <span>${esc(label || '已集齐本处空间发现机位')}</span>
        </div>
      </div>
    `;
    stampRevealEl.hidden = false;
    scope.timeout(() => {
      if (stampRevealEl) stampRevealEl.hidden = true;
    }, 5200);
  }

  function markSpotDiscovered(spot) {
    if (!spot?.id) return;
    if (discoveryState.discoveredIds.includes(spot.id)) return;
    const nextIds = [...discoveryState.discoveredIds, spot.id];
    const total = Math.max(discoveryState.total, nextIds.length);
    handleDiscoveryUpdate({
      discoveredIds: nextIds,
      total,
      latestPoint: spot,
      completed: total > 0 && nextIds.length >= total,
    });
  }

  function handleDiscoveryNear(spot) {
    clearTimeout(nearDwellTimer);
    nearSpot = spot || null;
    if (!spot) {
      if (discoveryHintEl) discoveryHintEl.hidden = true;
      return;
    }
    const hintText = spot.storyHint || spot.title || spot.label || '';
    if (discoveryHintEl && hintText) {
      discoveryHintEl.textContent = hintText;
      discoveryHintEl.hidden = false;
    }
    nearDwellTimer = scope.timeout(() => {
      if (nearSpot && nearSpot.id === spot.id) {
        const res = instance?.collectActiveDiscovery?.();
        if (res?.collected) {
          handleDiscoveryUpdate({
            discoveredIds: res.collectedIds,
            total: res.total,
            latestPoint: res.point || spot,
            completed: res.allCollected,
          });
        } else {
          markSpotDiscovered(spot);
        }
      }
    }, 2000);
  }

  function handleDiscoveryUpdate(progress) {
    if (!progress) return;
    const ids = Array.isArray(progress.discoveredIds) ? progress.discoveredIds : [];
    const total = Number.isFinite(progress.total) ? progress.total : discoveryState.total;
    const prevCount = discoveryState.discoveredIds.length;
    discoveryState = {
      discoveredIds: ids,
      total,
      completed: Boolean(progress.completed || (total > 0 && ids.length >= total)),
    };
    updateMetaLine();
    if (ids.length > prevCount && progress.latestPoint) {
      const label = progress.latestPoint.label || progress.latestPoint.title || '一处好机位';
      showToast(`发现机位 · ${label}`);
    }
    if (discoveryState.completed && total > 0 && !stampRevealed) {
      triggerPassportStampReveal(`全 ${total} 处机位已发现`);
    }
  }

  function syncGuidedUI(active) {
    guidedActive = Boolean(active);
    const btn = root.querySelector('[data-toggle-guided]');
    const label = root.querySelector('[data-guided-label]');
    if (btn) btn.setAttribute('aria-pressed', String(guidedActive));
    if (label) label.textContent = guidedActive ? '巡游中' : '轻导览';
  }

  function syncViewModeUI(nextMode) {
    viewMode = nextMode === 'first' ? 'first' : 'third';
    const btn = root.querySelector('[data-toggle-view-mode]');
    const label = root.querySelector('[data-view-mode-label]');
    const isFirst = viewMode === 'first';
    if (btn) btn.setAttribute('aria-pressed', String(isFirst));
    if (label) label.textContent = isFirst ? '第一人称' : '第三人称';
  }

  function setLensStripOpen(open) {
    lensStripOpen = Boolean(open);
    if (lensStripEl) lensStripEl.hidden = !lensStripOpen;
    if (lensToggleBtn) lensToggleBtn.setAttribute('aria-expanded', String(lensStripOpen));
    root.classList.toggle('is-lens-open', lensStripOpen);
    wakeHudAndScheduleIdle();
  }

  async function captureCurrentVisualAndPose() {
    let livePose = null;
    try { livePose = instance?.getCameraPose?.() || null; } catch {}
    let driverSnap = null;
    if (typeof instance?.captureRawLiveFrame === 'function') {
      try { driverSnap = await instance.captureRawLiveFrame(); } catch {}
    }
    const visual = (driverSnap && (driverSnap.tagName === 'CANVAS' || typeof driverSnap === 'string'))
      ? driverSnap
      : (driverSnap?.canvas || driverSnap?.dataUrl || await captureRawLiveFrame(stageContainer));
    if (visual) lastLiveFrameCanvas = visual;
    if (driverSnap?.pose && !livePose) livePose = driverSnap.pose;
    return { visual: visual || lastLiveFrameCanvas, livePose };
  }

  function buildFieldVisitPayload(livePose) {
    const base = livePose || fieldVisit || {};
    const routeId = base.routeId || experience?.trailId || fieldVisit?.routeId || place?.id;
    const isLandmarkPose = Number.isFinite(base.index) || Number.isFinite(base.yaw) || Number.isFinite(base.zoomFactor);
    return {
      routeId,
      stationM: Number.isFinite(base.stationM) ? base.stationM : (fieldVisit?.stationM ?? 0),
      offsetM: Number.isFinite(base.offsetM) ? base.offsetM : (fieldVisit?.offsetM ?? 0),
      yawRad: Number.isFinite(base.yawRad) ? base.yawRad : (Number.isFinite(base.yaw) ? base.yaw : (fieldVisit?.yawRad ?? 0)),
      pitchRad: Number.isFinite(base.pitchRad) ? base.pitchRad : (Number.isFinite(base.pitch) ? base.pitch : (fieldVisit?.pitchRad ?? 0.03)),
      zoomM: Number.isFinite(base.zoomM) ? base.zoomM : (fieldVisit?.zoomM ?? (viewMode === 'first' ? 0.36 : 3.2)),
      ...(isLandmarkPose ? {
        ...(base.site ? { site: base.site } : {}),
        ...(Number.isFinite(base.index) ? { index: Number(base.index.toFixed(2)) } : {}),
        ...(Number.isFinite(base.yaw) ? { yaw: Number(base.yaw.toFixed(4)) } : {}),
        ...(Number.isFinite(base.pitch) ? { pitch: Number(base.pitch.toFixed(4)) } : {}),
        ...(Number.isFinite(base.zoomFactor) ? { zoomFactor: Number(base.zoomFactor.toFixed(3)) } : {}),
        ...(typeof base.free === 'boolean' ? { free: base.free } : {}),
      } : {}),
      ...(base.chapter ? { chapter: base.chapter } : (fieldVisit?.chapter ? { chapter: fieldVisit.chapter } : {})),
      ...(Array.isArray(base.pos) ? { pos: base.pos } : {}),
      ...(Array.isArray(base.quat) ? { quat: base.quat } : {}),
      ...(Number.isFinite(base.startFrame) ? { startFrame: base.startFrame } : {}),
      ...(base.siteKey ? { siteKey: base.siteKey } : {}),
      token: base.token || `v3-shot-${Date.now().toString(36)}`,
    };
  }

  async function copyPoseShareUrl(livePose) {
    const posePayload = buildFieldVisitPayload(livePose);
    const encoded = encodeURIComponent(JSON.stringify(posePayload));
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : '';
    const pathname = (typeof location !== 'undefined' && location.pathname) ? location.pathname : '/';
    const url = `${origin}${pathname}?scene=${encodeURIComponent(place.id)}&mode=${encodeURIComponent(experience?.id || '')}&pose=${encoded}`;
    try {
      await navigator.clipboard?.writeText?.(url);
    } catch {}
    showToast('已复制同款机位链接 · 好友点开直接站进这一帧', { durationMs: 3600 });
    return url;
  }

  function closeShutterComposer({ resumeScene = true } = {}) {
    shutterCancelled = true;
    shutterOpening = false;
    shutterComposerEl?.remove();
    shutterComposerEl = null;
    root.classList.remove('is-modal-open');
    if (resumeScene && !pausedModal) {
      instance?.resume?.();
    }
    wakeHudAndScheduleIdle();
  }

  function triggerPngDownload(dataUrl, filename) {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    link.rel = 'noopener';
    document.body.append(link);
    link.click();
    link.remove();
    showToast('已保存图片');
  }

  async function openShutterComposer({ isSelfie = false, customTitle = '', customSummary = '', preCapturedImage = '' } = {}) {
    if (shutterOpening) return null;
    shutterOpening = true;
    shutterCancelled = false;
    try {
      cancelAutoWalk();
      playShutterClick(muted || storage.isMuted());
      const activeDisc = instance?.collectActiveDiscovery?.();
      if (activeDisc?.collected) {
        handleDiscoveryUpdate({
          discoveredIds: activeDisc.collectedIds,
          total: activeDisc.total,
          latestPoint: activeDisc.point || nearSpot,
          completed: activeDisc.allCollected,
        });
      } else if (nearSpot) {
        markSpotDiscovered(nearSpot);
      }
      if (flashEl) {
        flashEl.classList.add('is-flashing');
        setTimeout(() => flashEl.classList.remove('is-flashing'), 90);
      }

      // CRITICAL ORDER: capture live frame BEFORE pausing WebGL
      const { visual, livePose } = await captureCurrentVisualAndPose();
      if (shutterCancelled || scope.disposed) {
        if (!pausedModal) instance?.resume?.();
        return null;
      }
      if (visual instanceof HTMLCanvasElement) {
        try { lastSnapshotDataUrl = visual.toDataURL('image/jpeg', 0.86); } catch {}
      } else if (typeof visual === 'string' && visual.startsWith('data:image/')) {
        lastSnapshotDataUrl = visual;
      }

      const meta = instance?.getCurrentMeta?.() || latestTelemetry;
      const stageLabel = meta.stageLabel || latestTelemetry.stageLabel || place.shortName;
      const elevationLabel = meta.elevationLabel || latestTelemetry.elevationLabel || '';
      const comparisons = await getComparisonsForPlace(place);
      if (shutterCancelled || scope.disposed) {
        if (!pausedModal) instance?.resume?.();
        return null;
      }
      const hasDiptych = comparisons.length > 0;

      instance?.pause?.();
      setLensStripOpen(false);

      const polaroidUrl = await captureFieldMoment({
        hostRoot: stageContainer,
        place,
        stageLabel,
        elevationLabel,
        fallbackImageUrl: place.hero?.url || '',
        preCapturedVisual: visual,
        preCapturedImage,
      });
      if (shutterCancelled || scope.disposed) {
        if (!pausedModal) instance?.resume?.();
        return null;
      }

      let diptychUrl = null;
      let templateMode = 'polaroid';

      const elapsedSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      const defaultTitle = customTitle || `${place.shortName || place.name} · ${isSelfie ? '现场合影' : stageLabel}`;
      const defaultSummary = customSummary || `站在${stageLabel}按下一张快门，把此刻的风声和光影留给下一个路过的人。`;
      const defaultTags = [place.shortName || place.name, hasDiptych ? '原画实拍对比' : '3D实拍机位']
        .map((t) => String(t).replace(/\s+/g, '').slice(0, 12))
        .filter(Boolean);

      const { record } = storage.addJournal({
        placeId: place.id,
        placeName: place.shortName || place.name,
        countryName: place.countryName,
        region: place.region,
        coordinates: { lat: place.lat, lon: place.lon },
        mode: driver.id,
        title: defaultTitle,
        summary: defaultSummary,
        elevationM: meta.elevationM ?? experience?.elevationM ?? null,
        durationSec: elapsedSec,
        completed: false,
        imageDataUrl: polaroidUrl,
        coverUrl: place.hero?.url || '',
      });
      lastCapturedRecord = record;

      shutterComposerEl?.remove();
      shutterComposerEl = null;

      const backdrop = document.createElement('div');
      backdrop.className = 'ml-modal-backdrop v3-shutter-backdrop';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.setAttribute('aria-label', '现场快门出片');

      const activeCoord = formatCoord(place?.lat, place?.lon);
      backdrop.innerHTML = `
        <div class="v3-shutter-sheet">
          <header class="v3-shutter-head">
            <div class="v3-shutter-head-copy">
              <span class="v3-etched-meta-line">已存护照 · ${esc(activeCoord)}</span>
              <h2>定格这一帧</h2>
            </div>
            <button type="button" class="v3-optical-action-glyph" data-close-shutter aria-label="继续留在现场">${icon('close', 19)}</button>
          </header>

          <div class="v3-shutter-preview-wrap">
            <img class="v3-shutter-preview" data-shutter-preview src="${esc(polaroidUrl || place.hero?.url || '')}" alt="拍立得相纸预览">
            <div class="v3-shutter-preview-bar">
              ${hasDiptych ? `
                <button type="button" class="v3-shutter-pill-btn" data-toggle-shutter-template>
                  ${icon('compare', 14)}
                  <span data-template-label>切至原画对比双格</span>
                </button>
              ` : ''}
              <button type="button" class="v3-shutter-pill-btn" data-share-pose>
                ${icon('pin', 14)}
                <span>分享同款机位</span>
              </button>
              <a class="v3-shutter-pill-btn" data-download-shutter-png href="${esc(polaroidUrl || '')}" download="mocklife-${esc(place.id)}.png">
                ${icon('arrowUpRight', 14)}
                <span>保存图片</span>
              </a>
            </div>
          </div>

          <form class="v3-shutter-form" data-shutter-form>
            <input type="text" class="v3-shutter-input" data-shutter-title maxlength="38" value="${esc(defaultTitle)}" placeholder="写一句现场标题…" aria-label="帖子标题">
            <textarea class="v3-shutter-textarea" data-shutter-note rows="2" maxlength="220" placeholder="说说站在这个机位看见的光影、声音或细节…" aria-label="现场观察">${esc(defaultSummary)}</textarea>
            <div class="v3-shutter-meta-row">
              <input type="text" class="v3-shutter-tags-input" data-shutter-tags maxlength="40" value="${esc(defaultTags.map((t) => `#${t}`).join(' '))}" aria-label="话题标签">
              <label class="v3-shutter-pose-check">
                <input type="checkbox" data-shutter-attach-pose checked>
                <span>附带我的 3D 同款机位坐标</span>
              </label>
            </div>
            <div class="v3-shutter-actions">
              <button type="button" class="v3-shutter-secondary" data-close-shutter>仅存拍立得</button>
              <button type="submit" class="v3-liquid-pill is-portal v3-shutter-publish" data-publish-ugc>
                ${icon('sparkles', 15)}
                <span>发布到作品集</span>
              </button>
            </div>
          </form>
        </div>
      `;

      const previewImg = backdrop.querySelector('[data-shutter-preview]');
      const downloadLink = backdrop.querySelector('[data-download-shutter-png]');
      const templateLabel = backdrop.querySelector('[data-template-label]');
      const formEl = backdrop.querySelector('[data-shutter-form]');

      const getCurrentImageUrl = () => (templateMode === 'diptych' ? (diptychUrl || polaroidUrl) : polaroidUrl);

      backdrop.addEventListener('click', async (e) => {
        if (e.target === backdrop || e.target.closest('[data-close-shutter]')) {
          closeShutterComposer({ resumeScene: true });
          return;
        }
        if (e.target.closest('[data-share-pose]')) {
          await copyPoseShareUrl(livePose);
          return;
        }
        if (e.target.closest('[data-toggle-shutter-template]')) {
          if (templateMode === 'polaroid') {
            if (!diptychUrl) {
              const comp = comparisons[0];
              const refUrl = comp?.work?.src || comp?.real?.src || place.hero?.url;
              const refLabel = comp?.anchorName || comp?.title || '原画参考';
              diptychUrl = await captureSplitFrameDiptych({
                hostRoot: stageContainer,
                place,
                referenceUrl: refUrl,
                referenceLabel: refLabel,
                stageLabel,
                elevationLabel,
                fallbackImageUrl: place.hero?.url || '',
                preCapturedVisual: visual,
                preCapturedImage,
              });
            }
            templateMode = 'diptych';
            if (templateLabel) templateLabel.textContent = '切回拍立得';
          } else {
            templateMode = 'polaroid';
            if (templateLabel) templateLabel.textContent = '切至原画对比双格';
          }
          const activeUrl = getCurrentImageUrl();
          if (previewImg && activeUrl) previewImg.src = activeUrl;
          if (downloadLink && activeUrl) {
            downloadLink.href = activeUrl;
            downloadLink.download = `mocklife-${place.id}-${templateMode}.png`;
          }
          return;
        }
        if (e.target.closest('[data-download-shutter-png]')) {
          e.preventDefault();
          triggerPngDownload(getCurrentImageUrl(), `mocklife-${place.id}-${templateMode}.png`);
        }
      });

      formEl?.addEventListener('submit', (e) => {
        e.preventDefault();
        const titleInput = backdrop.querySelector('[data-shutter-title]')?.value?.trim() || defaultTitle;
        const noteInput = backdrop.querySelector('[data-shutter-note]')?.value?.trim() || defaultSummary;
        const rawTags = backdrop.querySelector('[data-shutter-tags]')?.value || '';
        const tags = rawTags
          .split(/[\s,，]+/)
          .map((t) => t.replace(/^#/, '').trim())
          .filter(Boolean)
          .slice(0, 4);
        const attachPose = Boolean(backdrop.querySelector('[data-shutter-attach-pose]')?.checked);
        const fieldVisitPayload = attachPose ? buildFieldVisitPayload(livePose) : null;
        const activeImage = getCurrentImageUrl();

        if (lastCapturedRecord?.id) {
          storage.deleteJournal?.(lastCapturedRecord.id);
        }
        const { record: updatedJournal } = storage.addJournal({
          placeId: place.id,
          placeName: place.shortName || place.name,
          countryName: place.countryName,
          region: place.region,
          coordinates: { lat: place.lat, lon: place.lon },
          mode: driver.id,
          title: titleInput,
          summary: noteInput,
          elevationM: meta.elevationM ?? experience?.elevationM ?? null,
          durationSec: elapsedSec,
          completed: false,
          imageDataUrl: activeImage,
          coverUrl: place.hero?.url || '',
        });
        lastCapturedRecord = updatedJournal;

        const { post } = storage.publishUgcPost({
          placeId: place.id,
          placeName: place.shortName || place.name,
          countryName: place.countryName,
          experienceId: experience?.id || null,
          title: titleInput,
          voiceNote: noteInput,
          tags: tags.length ? tags : defaultTags,
          vibeLane: '可钻入 3D',
          imageDataUrl: activeImage,
          coverUrl: place.hero?.url || '',
          aspectBucket: templateMode === 'diptych' ? '3:4' : '4:3',
          focalPoint: '50% 44%',
          fieldVisit: fieldVisitPayload,
          stageLabel,
          elevationM: meta.elevationM ?? experience?.elevationM ?? null,
        });

        const publishedPost = post
          ? {
              ...post,
              sourceKind: 'user-published',
              spatialPortal: {
                placeId: place.id,
                experienceId: experience?.id || null,
                entryMode: fieldVisitPayload ? 'direct-match' : 'aperture-portal',
                ctaLabel: fieldVisitPayload ? '钻进同款机位' : '走进 3D 现场',
                ...(fieldVisitPayload ? { fieldVisit: fieldVisitPayload } : {}),
              },
            }
          : null;

        if (publishedPost) onUgcPublished?.(publishedPost);
        closeShutterComposer({ resumeScene: true });
        showToast(attachPose ? '已发布到作品集 · 点开可直达同款机位' : '已发布到作品集');
      });

      document.body.append(backdrop);
      shutterComposerEl = backdrop;
      root.classList.add('is-modal-open');
      setIdle(false);
      return record;
    } finally {
      shutterOpening = false;
    }
  }

  async function takeSelfieSnapshot() {
    const canToggle = supportsViewToggle && (typeof instance?.setViewMode === 'function' || typeof instance?.toggleViewMode === 'function');
    const prevMode = viewMode;
    if (canToggle && viewMode === 'first') {
      if (typeof instance.setViewMode === 'function') {
        syncViewModeUI(instance.setViewMode('third') || 'third');
      } else {
        syncViewModeUI(instance.toggleViewMode() || 'third');
      }
      await new Promise((r) => setTimeout(r, 180));
    }
    let selfieEnabled = false;
    if (typeof instance?.setSelfieFraming === 'function') {
      try {
        instance.setSelfieFraming(true);
        selfieEnabled = true;
        await new Promise((r) => setTimeout(r, 120));
      } catch {}
    }
    try {
      return await openShutterComposer({ isSelfie: true });
    } finally {
      if (selfieEnabled) {
        try { instance?.setSelfieFraming?.(false); } catch {}
      }
      if (canToggle && prevMode === 'first' && viewMode !== 'first') {
        try {
          if (typeof instance?.setViewMode === 'function') {
            syncViewModeUI(instance.setViewMode('first') || 'first');
          } else {
            syncViewModeUI(instance.toggleViewMode?.() || 'first');
          }
        } catch {}
      }
    }
  }

  async function takeFieldSnapshot({
    silent = false,
    customTitle = '',
    customSummary = '',
    completed = false,
    preCapturedVisual = null,
    preCapturedImage = '',
  } = {}) {
    if (!silent) {
      return openShutterComposer({ customTitle, customSummary, preCapturedImage });
    }
    const meta = instance?.getCurrentMeta?.() || latestTelemetry;
    let liveVisual = preCapturedVisual || lastLiveFrameCanvas;
    if (!liveVisual) {
      const cap = await captureCurrentVisualAndPose().catch(() => ({ visual: null }));
      liveVisual = cap?.visual || (await captureRawLiveFrame(stageContainer));
    }
    const dataUrl = await captureFieldMoment({
      hostRoot: stageContainer,
      place,
      stageLabel: meta.stageLabel || latestTelemetry.stageLabel,
      elevationLabel: meta.elevationLabel || latestTelemetry.elevationLabel,
      fallbackImageUrl: place.hero?.url || '',
      preCapturedVisual: liveVisual,
      preCapturedImage,
    });
    if (liveVisual instanceof HTMLCanvasElement) {
      try { lastSnapshotDataUrl = liveVisual.toDataURL('image/jpeg', 0.86); } catch {}
    } else if (typeof liveVisual === 'string' && liveVisual.startsWith('data:image/')) {
      lastSnapshotDataUrl = liveVisual;
    }
    const elapsedSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    const { record } = storage.addJournal({
      placeId: place.id,
      placeName: place.shortName || place.name,
      countryName: place.countryName,
      region: place.region,
      coordinates: { lat: place.lat, lon: place.lon },
      mode: driver.id,
      title: customTitle || `${place.shortName} · ${meta.stageLabel || '现场留影'}`,
      summary: customSummary || `在${place.name}定格这一刻空间视角。`,
      elevationM: meta.elevationM ?? experience?.elevationM ?? null,
      durationSec: elapsedSec,
      completed,
      imageDataUrl: dataUrl,
      coverUrl: place.hero?.url || '',
    });
    lastCapturedRecord = record;
    return record;
  }

  function applyKitSnapshotUpdate(updatedProfile, explicitSnapshot = null) {
    const nextSnap = explicitSnapshot
      || (wardrobeKind === 'dive'
        ? describeDiveLoadout(updatedProfile?.diveLoadout).loadout
        : describeAlpineLoadout(updatedProfile || storage.loadProfile()).loadout);
    currentLoadoutSnapshot = nextSnap;
    try { instance?.setLoadoutProfile?.(nextSnap); } catch {}
    return nextSnap;
  }

  function openInSceneWardrobe() {
    if (!wardrobeKind) return;
    setLensStripOpen(false);
    closeModal();
    instance?.pause?.();
    if (stageContainer) stageContainer.style.visibility = 'hidden';
    let restored = false;
    const restoreStage = () => {
      if (restored) return;
      restored = true;
      if (stageContainer) stageContainer.style.visibility = '';
      instance?.resume?.();
    };
    openWardrobeSheet({
      kind: wardrobeKind,
      allowKitSwitch: false,
      storage,
      onSaveOnly(updatedProfile) {
        applyKitSnapshotUpdate(updatedProfile);
        restoreStage();
      },
      onConfirmDepart(nextSnap, updatedProfile) {
        applyKitSnapshotUpdate(updatedProfile, nextSnap);
        restoreStage();
      },
      onClose() {
        restoreStage();
      },
    });
  }

  function syncLightingPresetsUI(rawPresets) {
    const normalized = normalizeLightingPresets(rawPresets);
    if (!normalized) return;
    lightingPresets = normalized;
    activeLightingIdx = Math.min(activeLightingIdx, lightingPresets.length - 1);
    if (!lensStripEl) return;
    let btn = lensStripEl.querySelector('[data-lighting-preset]');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'v3-lens-item';
      btn.setAttribute('data-lighting-preset', '');
      btn.setAttribute('aria-label', '切换光影时相');
      btn.innerHTML = `${icon('sparkles', 14)}<span data-lighting-label>${esc(lightingPresets[activeLightingIdx]?.label || '时相')}</span>`;
      lensStripEl.append(btn);
    } else {
      const labelEl = btn.querySelector('[data-lighting-label]');
      if (labelEl) labelEl.textContent = lightingPresets[activeLightingIdx]?.label || '时相';
    }
  }

  function closeModal() {
    pausedModal?.remove();
    pausedModal = null;
    if (!shutterComposerEl) root.classList.remove('is-modal-open');
    wakeHudAndScheduleIdle();
  }

  async function openPauseOrSettlementSheet({ mode = 'pause', completionInfo = null } = {}) {
    cancelAutoWalk();
    const alreadyPaused = Boolean(pausedModal);
    // CRITICAL: Capture genuine live WebGL frame BEFORE `instance.pause()` stops rAF
    // (Skip for promoted stream pause: exiting returns directly to the live 3D iframe at 0ms with no static pull-out snapshot!)
    if (!alreadyPaused && !(isPromotedStream && mode === 'pause')) {
      const { visual } = await captureCurrentVisualAndPose();
      if (visual) {
        lastLiveFrameCanvas = visual;
        try {
          if (visual instanceof HTMLCanvasElement) lastSnapshotDataUrl = visual.toDataURL('image/jpeg', 0.86);
          else if (typeof visual === 'string') lastSnapshotDataUrl = visual;
        } catch {}
      }
    }
    closeShutterComposer({ resumeScene: false });
    closeModal();
    autoPausedByVisibility = false;
    instance?.pause?.();

    let settlementRecord = lastCapturedRecord;
    if (mode === 'settlement') {
      settlementRecord = await takeFieldSnapshot({
        silent: true,
        customTitle: completionInfo?.title || `完成 ${place.shortName} 现场探索`,
        customSummary: completionInfo?.summary || `走完${place.name}这段视野，已落印寰行护照。`,
        completed: true,
        preCapturedVisual: completionInfo?.preCapturedVisual || lastLiveFrameCanvas,
      });
    }

    const backdrop = document.createElement('div');
    backdrop.className = 'ml-modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    if (mode === 'settlement') backdrop.dataset.settlementModal = 'true';

    if (mode === 'settlement') {
      const previewImg = settlementRecord?.imageDataUrl || place.hero?.url;
      backdrop.innerHTML = `
        <div class="ml-modal-sheet" style="max-width:460px">
          <header class="ml-reader-header">
            <span class="v3-etched-meta-line">${icon('stamp', 14)} 已落印护照邮戳</span>
            <button type="button" class="v3-optical-action-glyph" data-resume-scene aria-label="继续留在现场">${icon('close', 18)}</button>
          </header>
          <div class="ml-reader-scroll" style="gap:14px">
            ${previewImg ? `<img src="${esc(previewImg)}" alt="现场纪念卡" style="width:100%;border-radius:12px">` : ''}
            <div>
              <h2 style="font-family:var(--v3-font-serif);font-size:22px">${esc(settlementRecord?.title || place.name)}</h2>
              <p style="color:var(--v3-ink-2);font-size:14px;margin-top:6px">${esc(settlementRecord?.summary || '')}</p>
            </div>
          </div>
          <footer class="ml-reader-footer">
            <button type="button" class="v3-optical-action-glyph" data-exit-world>${esc(exitLabel)}</button>
            <button type="button" class="v3-liquid-pill is-portal" style="flex:1" data-go-passport>
              ${icon('user', 16)}
              <span>去护照看这枚印章</span>
            </button>
          </footer>
        </div>
      `;
    } else {
      const meta = instance?.getCurrentMeta?.() || latestTelemetry;
      backdrop.innerHTML = `
        <div class="ml-modal-sheet" style="max-width:420px">
          <header class="ml-reader-header">
            <div>
              <span class="v3-etched-meta-line">现场已定格 · 进度保留</span>
              <h2 style="font-family:var(--v3-font-serif);font-size:20px;margin-top:4px">${esc(place.name)}</h2>
            </div>
            <button type="button" class="v3-optical-action-glyph" data-resume-scene aria-label="继续探索">${icon('close', 18)}</button>
          </header>
          <div class="ml-reader-scroll" style="gap:10px">
            <div class="v3-etched-meta-line" style="padding:6px 0">
              <span>${esc(meta.stageLabel || place.shortName)}</span>
              <span class="v3-etched-sep">·</span>
              <span>${esc(meta.elevationLabel || '地面基准')}</span>
            </div>
            ${supportsViewToggle ? `
              <button type="button" class="ml-option-card" data-modal-view-mode aria-pressed="${viewMode === 'first'}">
                <span>漫步观察视角</span>
                <strong data-modal-view-label style="font-size:13px">${viewMode === 'first' ? '第一人称平视' : '第三人称跟随'}</strong>
              </button>
            ` : ''}
            <button type="button" class="ml-option-card" data-modal-mute aria-pressed="${!muted}">
              <span>现场环境音</span>
              <strong data-modal-mute-label style="font-size:13px">${muted ? '已静音' : '开启中'}</strong>
            </button>
            ${canOuterKitUpdate ? `
              <button type="button" class="ml-option-card" data-modal-wardrobe>
                <span>调整行前穿搭</span>
                <strong style="font-size:13px">实时换装</strong>
              </button>
            ` : ''}
            <button type="button" class="ml-option-card" data-finish-with-journal>
              <div>
                <strong style="font-size:14px;display:block">拍下此刻并留进护照</strong>
                <small style="color:var(--v3-ink-3);font-size:12px">抓拍当前视角，支持双格对比与发布</small>
              </div>
              ${icon('camera', 18)}
            </button>
          </div>
          <footer class="ml-reader-footer">
            <button type="button" class="v3-optical-action-glyph" data-exit-world>${esc(exitLabel)}</button>
            <button type="button" class="v3-liquid-pill is-portal" style="flex:1" data-resume-scene>
              ${icon('play', 15)}
              <span>继续站在这里</span>
            </button>
          </footer>
        </div>
      `;
    }

    backdrop.addEventListener('click', async (e) => {
      if (e.target === backdrop || e.target.closest('[data-resume-scene]')) {
        closeModal();
        instance?.resume?.();
        return;
      }
      const viewBtn = e.target.closest('[data-modal-view-mode]');
      if (viewBtn) {
        const nextMode = instance?.toggleViewMode?.();
        if (nextMode) {
          syncViewModeUI(nextMode);
          viewBtn.setAttribute('aria-pressed', String(viewMode === 'first'));
          const lbl = viewBtn.querySelector('[data-modal-view-label]');
          if (lbl) lbl.textContent = viewMode === 'first' ? '第一人称平视' : '第三人称跟随';
        }
        return;
      }
      const muteBtn = e.target.closest('[data-modal-mute]');
      if (muteBtn) {
        muted = storage.setMuted(!muted);
        instance?.setMuted?.(muted);
        instance?.setAudio?.(!muted);
        const topMute = root.querySelector('[data-toggle-mute]');
        if (topMute) {
          topMute.setAttribute('aria-pressed', String(muted));
          topMute.setAttribute('aria-label', muted ? '开启环境声音' : '静音');
          topMute.innerHTML = icon(muted ? 'volumeOff' : 'volumeOn', 19);
        }
        muteBtn.setAttribute('aria-pressed', String(!muted));
        const lbl = muteBtn.querySelector('[data-modal-mute-label]');
        if (lbl) lbl.textContent = muted ? '已静音' : '开启中';
        return;
      }
      if (e.target.closest('[data-modal-wardrobe]')) {
        openInSceneWardrobe();
        return;
      }
      if (e.target.closest('[data-finish-with-journal]')) {
        closeModal();
        instance?.resume?.();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        openShutterComposer();
        return;
      }
      if (e.target.closest('[data-exit-world]')) {
        if (!lastCapturedRecord) {
          storage.addJournal({
            placeId: place.id,
            placeName: place.shortName || place.name,
            countryName: place.countryName,
            region: place.region,
            mode: driver.id,
            title: `到访 ${place.shortName}`,
            summary: experience?.title || place.teaser,
            elevationM: latestTelemetry.elevationM ?? experience?.elevationM ?? null,
            coverUrl: place.hero?.url || '',
          });
        }
        closeModal();
        onExitToPlace?.({ snapshotDataUrl: lastSnapshotDataUrl });
        return;
      }
      if (e.target.closest('[data-go-passport]')) {
        closeModal();
        onOpenProfilePassport?.();
      }
    });

    document.body.append(backdrop);
    pausedModal = backdrop;
    root.classList.add('is-modal-open');
    setIdle(false);
  }

  // Bind Invisible Dynamic Left Thumb Pad
  const joystick = root.querySelector('[data-joystick]');
  const reticle = root.querySelector('[data-thumb-reticle]');
  const knob = root.querySelector('[data-joystick-knob]');
  if (joystick && reticle && knob) {
    let joyPointer = null;
    let originX = 0;
    let originY = 0;
    const maxR = 42;

    const updateStick = (e) => {
      const dx = e.clientX - originX;
      const dy = e.clientY - originY;
      const dist = Math.hypot(dx, dy);
      const scale = dist > maxR ? maxR / dist : 1;
      const clampedX = dx * scale;
      const clampedY = dy * scale;
      knob.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0)`;
      instance?.setJoystickVector?.(clampedX / maxR, -clampedY / maxR, dist > maxR * 0.92);
    };

    const releaseStick = () => {
      joyPointer = null;
      joystick.classList.remove('is-active');
      reticle.classList.remove('is-active');
      knob.style.transform = 'translate3d(0, 0, 0)';
      instance?.setJoystickVector?.(0, 0, false);
    };

    scope.listen(joystick, 'pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      clearOuterJoystickIntro();
      cancelAutoWalk('joystick');
      wakeHudAndScheduleIdle();
      const rect = joystick.getBoundingClientRect();
      originX = e.clientX;
      originY = e.clientY;
      reticle.style.left = `${(e.clientX - rect.left).toFixed(1)}px`;
      reticle.style.top = `${(e.clientY - rect.top).toFixed(1)}px`;
      joyPointer = e.pointerId;
      joystick.classList.add('is-active');
      reticle.classList.add('is-active');
      try { joystick.setPointerCapture(e.pointerId); } catch {}
      updateStick(e);
    });
    scope.listen(joystick, 'pointermove', (e) => {
      if (e.pointerId === joyPointer) {
        wakeHudAndScheduleIdle();
        updateStick(e);
      }
    });
    for (const evName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      scope.listen(joystick, evName, (e) => {
        if (e.pointerId === joyPointer) releaseStick();
      });
    }
  }

  // Activity wake + open-sky calm toggle + lower-stage Click-to-Walk
  let stageTapStart = null;
  scope.listen(root, 'pointerdown', (e) => {
    wakeHudAndScheduleIdle();
    const isInteractive = Boolean(
      e.target.closest('button, a, input, textarea, [data-joystick], .v3-lens-strip, .v3-shutter-sheet, .ml-modal-backdrop, .cwm-panel, .nt-site-action'),
    );
    stageTapStart = !isInteractive && e.isPrimary
      ? { x: e.clientX, y: e.clientY, t: Date.now(), wasIdle: hudEl?.classList.contains('is-idle') }
      : null;
  }, { passive: true });

  scope.listen(root, 'pointermove', (e) => {
    wakeHudAndScheduleIdle();
    if (stageTapStart && Math.hypot(e.clientX - stageTapStart.x, e.clientY - stageTapStart.y) >= 8) {
      cancelAutoWalk('drag');
      stageTapStart = null;
    }
  }, { passive: true });

  scope.listen(root, 'pointerup', (e) => {
    if (!stageTapStart) return;
    const dist = Math.hypot(e.clientX - stageTapStart.x, e.clientY - stageTapStart.y);
    const dt = Date.now() - stageTapStart.t;
    const wasIdle = stageTapStart.wasIdle;
    stageTapStart = null;
    if (dist < 8 && dt < 300 && !pausedModal && !shutterComposerEl) {
      if (lensStripOpen) {
        setLensStripOpen(false);
        return;
      }
      const h = root.clientHeight || window.innerHeight || 800;
      if (e.clientY < h * 0.44) {
        if (!wasIdle) {
          clearTimeout(idleTimer);
          setIdle(true);
        } else {
          wakeHudAndScheduleIdle();
        }
      } else {
        startAutoWalk(e.clientX, e.clientY);
      }
    }
  }, { passive: true });

  scope.listen(root, 'wheel', wakeHudAndScheduleIdle, { passive: true });
  scope.listen(window, 'message', (ev) => {
    const data = ev?.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'ml-iframe-activity') {
      wakeHudAndScheduleIdle();
    } else if (data.type === 'ml-iframe-tap') {
      wakeHudAndScheduleIdle();
      if (pausedModal || shutterComposerEl) return;
      if (lensStripOpen) { setLensStripOpen(false); return; }
      const yRatio = Number(data.yRatio);
      if (Number.isFinite(yRatio) && yRatio >= 0.44) {
        startAutoWalk(Number(data.clientX) || window.innerWidth * 0.5, Number(data.clientY) || window.innerHeight * 0.65);
      }
    }
  });

  async function startDriver() {
    portalSettled = Boolean(isPromotedStream);
    if (!portalController && !isPromotedStream) poster?.classList.remove('is-dissolved');
    if (posterFallback) posterFallback.hidden = true;
    if (posterStatus) posterStatus.textContent = `正在推开${place.shortName || place.name}的风声与光影`;

    const slowTimer = isPromotedStream ? 0 : scope.timeout(() => {
      if (!portalSettled) {
        if (portalController && !portalController.isRevealed?.()) {
          portalController.revealScene?.();
        }
        poster?.classList.remove('is-dissolved');
        if (posterStatus) posterStatus.textContent = '三维场景较大，仍在继续载入，可稍候或重试。';
        if (posterFallback) posterFallback.hidden = false;
      }
    }, 90000);

    const waitsForFullQuality = Boolean(driver.id === 'real-scene' || driver?.waitsForEntryBlockQuality);
    let fullQualityHandled = false;
    let firstFrameSeen = false;
    let waitFromFirstFrame = false;
    let poseRestoredOnce = false;
    const applyPendingFieldVisitPose = () => {
      if (poseRestoredOnce || !fieldVisit || typeof instance?.setCameraPose !== 'function') return;
      poseRestoredOnce = true;
      try { instance.setCameraPose(fieldVisit); } catch {}
    };

    try {
      instance?.destroy?.();
      const mounted = await driver.mount(stageContainer, {
        signal: scope.signal,
        place,
        destination: place,
        experience,
        exitLabel,
        loadoutSnapshot: currentLoadoutSnapshot,
        fieldVisit,
        viewMode: defaultViewMode,
        storage,
        profile: storage.loadProfile(),
        muted,
        audioMuted: muted,
        onUserActivity() {
          wakeHudAndScheduleIdle();
        },
        onLoadProgress(statusText) {
          if (!statusText || portalSettled) return;
          if (posterStatus) posterStatus.textContent = statusText;
          const portalWhisper = portalController?.portalEl?.querySelector?.('[data-portal-whisper], .v3-portal-whisper');
          if (portalWhisper) portalWhisper.textContent = statusText;
        },
        onFieldPhotoCaptured(photoInfo) {
          openShutterComposer({
            customTitle: photoInfo?.title || `${capsuleTitle} · 现场取景`,
            customSummary: photoInfo?.summary || '',
            preCapturedImage: photoInfo?.image || '',
          });
        },
        onEntryBlockFullQualityReady(info) {
          fullQualityHandled = true;
          clearTimeout(slowTimer);
          applyPendingFieldVisitPose();
          if (info?.lightingPresets) syncLightingPresetsUI(info.lightingPresets);
          revealPortalAndStage();
        },
        onFirstFrameRendered(info) {
          firstFrameSeen = true;
          if (info?.waitForFullQuality) waitFromFirstFrame = true;
          if (!waitsForFullQuality && !info?.waitForFullQuality) {
            clearTimeout(slowTimer);
            applyPendingFieldVisitPose();
            revealPortalAndStage();
          }
        },
        onReady(info) {
          if (info?.lightingPresets) syncLightingPresetsUI(info.lightingPresets);
          if (fullQualityHandled || (!waitsForFullQuality && !waitFromFirstFrame)) {
            clearTimeout(slowTimer);
            applyPendingFieldVisitPose();
            revealPortalAndStage();
          }
        },
        onDiscoveryNear(spot) {
          handleDiscoveryNear(spot);
        },
        onDiscoveryProgress(progress) {
          handleDiscoveryUpdate(progress);
        },
        onDiscoveryComplete(detail) {
          if (detail) triggerPassportStampReveal(detail.label || detail.title || '全机位集齐');
        },
        onTelemetry(info) {
          latestTelemetry = { ...latestTelemetry, ...info };
          if (info.lightingPresets) syncLightingPresetsUI(info.lightingPresets);
          if (info.discovery) handleDiscoveryUpdate(info.discovery);
          else updateMetaLine();
          if (info.vistaLabel) {
            const vistaLabelEl = root.querySelector('[data-vista-label]');
            const resetBtn = root.querySelector('[data-reset-pose]');
            if (vistaLabelEl) vistaLabelEl.textContent = info.vistaLabel;
            if (resetBtn) {
              resetBtn.setAttribute('aria-label', info.vistaLabel);
              resetBtn.setAttribute('title', info.vistaLabel);
            }
          }
        },
        onGuidedStateChange(active) {
          syncGuidedUI(active);
        },
        onViewModeChange(nextMode) {
          syncViewModeUI(nextMode);
        },
        onComplete(completionInfo) {
          openPauseOrSettlementSheet({ mode: 'settlement', completionInfo });
        },
        onRequestExit() {
          triggerDirectExit();
        },
      });
      if (scope.disposed) {
        mounted?.destroy?.();
        return;
      }
      instance = mounted;
      try {
        storage.recordPassportStamp?.({
          placeId: place.id,
          placeName: place.shortName || place.name,
          countryName: place.countryName,
          region: place.region,
          elevationM: latestTelemetry.elevationM ?? experience?.elevationM ?? place?.elevationM ?? null,
          completed: false,
        });
      } catch {}
    } catch (err) {
      if (scope.disposed) return;
      console.error('[ExperienceShell] mount failed:', err);
      clearTimeout(slowTimer);
      if (portalController && !portalController.isRevealed?.()) {
        portalController.revealScene?.();
      }
      poster?.classList.remove('is-dissolved');
      if (posterFallback) posterFallback.hidden = false;
      if (posterStatus) posterStatus.textContent = '三维现场暂时未能展开，可重试或先退回一步。';
    }
  }

  let exitingScene = false;
  function triggerDirectExit() {
    if (exitingScene) return;
    exitingScene = true;
    cancelAutoWalk();
    setLensStripOpen(false);
    closeModal();
    closeShutterComposer({ resumeScene: false });
    onExitToPlace?.({ snapshotDataUrl: lastSnapshotDataUrl });
  }

  scope.listen(root, 'click', async (e) => {
    wakeHudAndScheduleIdle();
    if (e.target.closest('[data-open-pause], [data-direct-back]')) {
      triggerDirectExit();
    } else if (e.target.closest('[data-toggle-lens-strip]')) {
      setLensStripOpen(!lensStripOpen);
    } else if (e.target.closest('[data-lens-action]')) {
      const actionId = e.target.closest('[data-lens-action]')?.dataset?.lensAction;
      setLensStripOpen(false);
      if (actionId) instance?.runLensAction?.(actionId);
    } else if (e.target.closest('[data-toggle-view-mode]')) {
      const nextMode = instance?.toggleViewMode?.();
      if (nextMode) {
        syncViewModeUI(nextMode);
        showToast(nextMode === 'first' ? '第一人称平视' : '第三人称跟随');
      }
    } else if (e.target.closest('[data-toggle-mute]')) {
      muted = storage.setMuted(!muted);
      instance?.setMuted?.(muted);
      instance?.setAudio?.(!muted);
      const btn = e.target.closest('[data-toggle-mute]');
      if (btn) {
        btn.setAttribute('aria-pressed', String(muted));
        btn.setAttribute('aria-label', muted ? '开启环境声音' : '静音');
        btn.innerHTML = icon(muted ? 'volumeOff' : 'volumeOn', 19);
      }
      showToast(muted ? '已静音' : '已开启环境声');
    } else if (e.target.closest('[data-toggle-guided]')) {
      cancelAutoWalk();
      instance?.toggleGuided?.();
    } else if (e.target.closest('[data-reset-pose]')) {
      cancelAutoWalk();
      instance?.resetPose?.();
      showToast(latestTelemetry.vistaLabel ? `转向 · ${latestTelemetry.vistaLabel}` : '已回到推荐观景位');
    } else if (e.target.closest('[data-selfie-shutter]')) {
      setLensStripOpen(false);
      takeSelfieSnapshot();
    } else if (e.target.closest('[data-share-pose]')) {
      setLensStripOpen(false);
      let livePose = null;
      try { livePose = instance?.getCameraPose?.() || null; } catch {}
      await copyPoseShareUrl(livePose);
    } else if (e.target.closest('[data-lighting-preset]') && lightingPresets) {
      activeLightingIdx = (activeLightingIdx + 1) % lightingPresets.length;
      const preset = lightingPresets[activeLightingIdx];
      try {
        await instance?.setLightingPreset?.(preset.id);
      } catch {}
      const labelEl = root.querySelector('[data-lighting-label]');
      if (labelEl) labelEl.textContent = preset.label;
      showToast(`光影时相 · ${preset.label}`);
    } else if (e.target.closest('[data-open-kit]')) {
      openInSceneWardrobe();
    } else if (e.target.closest('[data-shutter]')) {
      openShutterComposer();
    } else if (e.target.closest('[data-open-polaroid]')) {
      if (lastCapturedRecord?.imageDataUrl) {
        openPhotoLightbox({
          src: lastCapturedRecord.imageDataUrl,
          caption: `${lastCapturedRecord.title} · ${lastCapturedRecord.createdAt}`,
        });
      }
    } else if (e.target.closest('[data-retry-load]')) {
      startDriver();
    } else if (e.target.closest('[data-direct-exit]')) {
      triggerDirectExit();
    }
  });

  scope.listen(document, 'visibilitychange', () => {
    if (document.hidden) {
      cancelAutoWalk();
      if (!pausedModal && !shutterComposerEl) {
        autoPausedByVisibility = true;
        instance?.pause?.();
      }
    } else if (autoPausedByVisibility && !pausedModal && !shutterComposerEl) {
      autoPausedByVisibility = false;
      instance?.resume?.();
    }
  });

  scope.listen(window, 'mocklife:discovery-complete', (ev) => {
    const detail = ev?.detail || {};
    if (detail.placeId && place?.id && detail.placeId !== place.id) return;
    if (Array.isArray(detail.discoveredIds) || Number.isFinite(detail.total)) {
      handleDiscoveryUpdate({
        discoveredIds: detail.discoveredIds || discoveryState.discoveredIds,
        total: detail.total ?? discoveryState.total,
        completed: true,
      });
    }
    triggerPassportStampReveal(detail.label || detail.title || (detail.total ? `全 ${detail.total} 处机位已发现` : '全机位集齐'));
  });

  scope.listen(window, 'mocklife:loadout-updated', (ev) => {
    const nextSnap = ev?.detail?.loadout || ev?.detail?.loadoutSnapshot || null;
    if (!nextSnap) return;
    currentLoadoutSnapshot = nextSnap;
    try { instance?.setLoadoutProfile?.(nextSnap); } catch {}
  });

  scope.listen(window, 'keydown', (e) => {
    if (document.querySelector('.ml-lightbox, .v3-atelier-backdrop, .v3-wc-backdrop')) return;
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
      if (e.key === 'Escape' && (shutterComposerEl || shutterOpening)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeShutterComposer({ resumeScene: true });
      }
      return;
    }
    cancelAutoWalk('keyboard');
    wakeHudAndScheduleIdle();
    if (e.key === 'Escape' && (shutterOpening || shutterComposerEl)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeShutterComposer({ resumeScene: true });
      return;
    }
    const openModals = [...document.querySelectorAll('.ml-modal-backdrop')];
    if (openModals.length && (!pausedModal || openModals.at(-1) !== pausedModal)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (lensStripOpen) {
        e.stopImmediatePropagation();
        setLensStripOpen(false);
        return;
      }
      if (pausedModal) {
        e.stopImmediatePropagation();
        closeModal();
        instance?.resume?.();
      } else if (instance?.closeInnerModal?.()) {
        e.stopImmediatePropagation();
        wakeHudAndScheduleIdle();
      } else {
        e.stopImmediatePropagation();
        openPauseOrSettlementSheet({ mode: 'pause' });
      }
    } else if (e.code === 'KeyV' && supportsViewToggle && !pausedModal && !shutterComposerEl && !shutterOpening) {
      const nextMode = instance?.toggleViewMode?.();
      if (nextMode) syncViewModeUI(nextMode);
    } else if (
      e.code === 'Space'
      && !e.defaultPrevented
      && !pausedModal
      && !shutterComposerEl
      && !shutterOpening
      && !e.target?.closest?.('button')
      && !document.querySelector('.cwm-walk[data-descent-mode="ski"], .cwm-walk[data-descent-mode="glide"], .cwm-panel:not([hidden]), .asc-modal-backdrop:not([hidden]), .sc-trail.is-gaze-mode')
    ) {
      e.preventDefault();
      openShutterComposer();
    }
  });

  startDriver();

  return {
    setLoadoutProfile(nextLoadout) {
      if (!nextLoadout) return null;
      currentLoadoutSnapshot = nextLoadout;
      return instance?.setLoadoutProfile?.(nextLoadout) || null;
    },
    destroy() {
      cancelAutoWalk();
      clearTimeout(idleTimer);
      clearTimeout(whisperTimer);
      clearTimeout(nearDwellTimer);
      closeShutterComposer({ resumeScene: false });
      closeModal();
      instance?.destroy?.();
      instance = null;
      scope.dispose();
      root.remove();
    },
  };
}
