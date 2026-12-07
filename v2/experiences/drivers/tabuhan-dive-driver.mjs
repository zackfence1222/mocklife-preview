import { createDisposableScope } from '../../core/disposable.mjs';
import { defineExperienceDriver } from '../../registries/gameplay-registry.mjs';
import { captureRawLiveFrame } from '../../core/canvas-capture.mjs';

/**
 * Soneva Jani water villa and Soneva Host Beach journey host.
 * Harmonizes inner villa/dive UI into V3 Optical Ink / Zero-Box Viewfinder:
 * - Strips glass boxes/borders from `#chapters`, `#dive .instrument`, `#dive .challenge-hud`, `#dive nav`, `#station`, `.hint`
 * - Softens/disables garish yellow arcade ring & countdown timer chrome into restrained optical ink hints
 * - Converts inner `#stick` to invisible dynamic hairline ring (240ms fade)
 */
const REEF_STAGES_LIBRARY = Object.freeze({
  welcome: { label: '诺努环礁 · 准备登岛', elevation: '海平面 0 m', elevNum: 0 },
  arrival: { label: '航拍抵达马尔代夫泻湖', elevation: '海平面 +12 m', elevNum: 2 },
  villa: { label: 'Soneva Jani 水上别墅', elevation: '泻湖露台 +2 m', elevNum: 2 },
  departure: { label: '快艇出海前往外礁', elevation: '海平面 0 m', elevNum: 0 },
  dive: { label: 'Soneva Host Beach · 珊瑚浅礁', elevation: '浅礁潜游', elevNum: null },
  sunset: { label: '夕阳归航 · 回到水屋', elevation: '海平面 0 m', elevNum: 0 },
  closed: { label: '完成珊瑚礁潜游', elevation: '返回水屋', elevNum: null },
});

const REEF_STAGES_BUILTIN = Object.freeze({
  welcome: { label: '诺努环礁 · 准备登岛', elevation: '海平面 0 m', elevNum: 0 },
  arrival: { label: '航拍抵达马尔代夫泻湖', elevation: '海平面 +12 m', elevNum: 2 },
  villa: { label: 'Soneva Jani 水上别墅', elevation: '泻湖露台 +2 m', elevNum: 2 },
  departure: { label: '快艇出海前往外礁', elevation: '海平面 0 m', elevNum: 0 },
  dive: { label: 'Tabuhan 珊瑚礁 · 生态寻访', elevation: '水深 -8.5 m', elevNum: -8.5 },
  sunset: { label: '夕阳归航 · 回到水屋', elevation: '海平面 0 m', elevNum: 0 },
  closed: { label: '完成珊瑚礁潜游', elevation: '水深 -8.5 m', elevNum: -8.5 },
});

export const tabuhanDiveDriver = defineExperienceDriver({
  id: 'tabuhan-dive',
  kind: 'expedition',
  title: '马尔代夫水屋与珊瑚礁潜游',
  supportsGuidedCruise: false,

  async mount(container, context) {
    const scope = createDisposableScope();
    const {
      experience,
      place,
      fieldVisit = null,
      loadoutSnapshot,
      muted = false,
      onReady,
      onTelemetry,
      onComplete,
      onUserActivity,
      onDiscoveryProgress,
      onDiscoveryComplete,
    } = context;
    const isLibraryJourney = Boolean(experience?.isSceneLibraryJourney || String(experience?.entryUrl || '').includes('scene-library/'));
    const stageMetaMap = experience?.stages || (isLibraryJourney ? REEF_STAGES_LIBRARY : REEF_STAGES_BUILTIN);
    const vistaLabel = experience?.vistaLabel || '';
    const explicitChapter = fieldVisit?.chapter === 'villa'
      ? 'villa'
      : (fieldVisit?.chapter === 'dive' || fieldVisit?.chapter === 'reef')
        ? 'reef'
        : null;
    let outerModalOpen = false;
    let lastPassedCount = -1;
    let ecoCompleteFired = false;

    const normalizedKit = loadoutSnapshot
      ? {
          mask: loadoutSnapshot.mask === 'tinted' ? 'tinted' : 'clear',
          fins: loadoutSnapshot.fins === 'agile' ? 'agile' : 'cruise',
          camera: loadoutSnapshot.camera !== false,
        }
      : null;

    if (normalizedKit) {
      try {
        localStorage.setItem('reef-journey-villa-kit', JSON.stringify(normalizedKit));
      } catch {}
    }
    try {
      localStorage.setItem('mocklife-everest-muted', muted ? '1' : '0');
    } catch {}

    const frame = document.createElement('iframe');
    frame.title = `${place?.name || experience?.title || 'Soneva Jani'} · 水屋与珊瑚礁潜游`;
    frame.allow = 'autoplay; fullscreen';
    frame.style.cssText = 'width:100%;height:100%;border:0;display:block;background:#0a0c0f;';

    let readyFired = false;
    let lastStage = 'arrival';
    let completedOnce = false;
    let lastDiveLiveCanvas = null;
    let lastDiveSnapAt = 0;
    let capturedFinishSnap = false;

    function syncOuterModalAttr() {
      try {
        const doc = frame.contentDocument;
        if (doc?.body) doc.body.dataset.mlOuterModal = outerModalOpen ? '1' : '0';
        for (const sub of doc?.querySelectorAll('#scene iframe') || []) {
          try {
            if (sub.contentDocument?.body) {
              sub.contentDocument.body.dataset.mlOuterModal = outerModalOpen ? '1' : '0';
            }
          } catch {}
        }
      } catch {}
    }

    function notifyReady() {
      if (readyFired) return;
      readyFired = true;
      onReady?.();
    }

    function triggerStickIntro(subDoc) {
      if (!subDoc) return;
      const sticks = [...subDoc.querySelectorAll('#stick')];
      if (!sticks.length) return;
      for (const el of sticks) {
        clearTimeout(el._v3IntroHold);
        clearTimeout(el._v3IntroClean);
        el.classList.remove('v3-stick-fading');
        el.classList.add('v3-stick-intro');
        el._v3IntroHold = setTimeout(() => {
          el.classList.remove('v3-stick-intro');
          el.classList.add('v3-stick-fading');
          el._v3IntroClean = setTimeout(() => {
            el.classList.remove('v3-stick-fading');
          }, 1250);
        }, 3000);
      }
    }

    function bindDynamicStickFade(subDoc) {
      if (!subDoc || subDoc.body?.dataset?.v3StickBound) return;
      if (subDoc.body) subDoc.body.dataset.v3StickBound = '1';
      const setActive = (on) => {
        for (const el of subDoc.querySelectorAll('#stick')) {
          if (on) {
            clearTimeout(el._v3IntroHold);
            clearTimeout(el._v3IntroClean);
            el.classList.remove('v3-stick-intro', 'v3-stick-fading');
          }
          el.classList.toggle('v3-stick-active', on);
        }
      };
      subDoc.addEventListener('pointerdown', (e) => {
        onUserActivity?.();
        if (e.target?.closest?.('#stick')) setActive(true);
      }, { passive: true });
      subDoc.addEventListener('pointermove', () => onUserActivity?.(), { passive: true });
      subDoc.addEventListener('wheel', () => onUserActivity?.(), { passive: true });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        subDoc.addEventListener(ev, () => setActive(false), { passive: true });
      }
    }

    function pollJourneyStatus() {
      try {
        const statusFn = frame.contentWindow?.reefJourneyStatus;
        if (typeof statusFn !== 'function') return;
        const st = statusFn();
        if (st?.stage && st.stage !== lastStage) {
          lastStage = st.stage;
          const meta = stageMetaMap[st.stage] || stageMetaMap.villa || REEF_STAGES.villa;
          onTelemetry?.({
            stageLabel: meta.label,
            elevationLabel: meta.elevation,
            elevationM: meta.elevNum,
            vistaLabel,
            badges: [
              { label: '章节', value: meta.label },
              { label: '高程/水深', value: meta.elevation },
            ],
          });
          if (st.stage === 'villa' || st.stage === 'dive') {
            scope.timeout(() => {
              try {
                const activeSub = frame.contentDocument?.querySelector('#scene iframe');
                if (activeSub?.contentDocument) triggerStickIntro(activeSub.contentDocument);
              } catch {}
            }, 220);
          }
        }
        if (st?.stage === 'dive' && !outerModalOpen) {
          const diveSub = frame.contentDocument?.querySelector('#scene iframe');
          const viewer = diveSub?.contentWindow?.sceneViewer;
          const viewerState = viewer?.state?.();
          const rStat = !viewerState ? diveSub?.contentWindow?.reefStatus?.() : null;
          const diveReady = Boolean(viewerState ? viewerState.ready : rStat?.gaussians?.ready);
          const diveChallenge = viewerState ? viewerState.dive : rStat?.challenge;
          if (diveReady && !readyFired) notifyReady();
          if (diveChallenge && Number.isFinite(diveChallenge.total) && diveChallenge.total > 0) {
            const passed = Math.max(0, Number(diveChallenge.passed) || 0);
            const total = Math.max(1, Number(diveChallenge.total) || (viewerState ? 4 : 6));
            if (passed !== lastPassedCount) {
              lastPassedCount = passed;
              const prefix = viewerState ? 'soneva-reef' : 'tabuhan-eco';
              const discoveredIds = Array.from({ length: passed }, (_, i) => `${prefix}-${i + 1}`);
              const completed = passed >= total || diveChallenge.mode === 'finished';
              onDiscoveryProgress?.({ discoveredIds, total, completed });
              if (completed && !ecoCompleteFired) {
                ecoCompleteFired = true;
                onDiscoveryComplete?.({
                  label: viewerState
                    ? `Soneva Host Beach · 已到达 ${passed}/${total} 个观察点`
                    : `Tabuhan 珊瑚礁 · ${passed}/${total} 生态位已记录`,
                });
              }
            }
          }
          const readyInitial = !lastDiveLiveCanvas
            && diveReady
            && (viewerState || (rStat?.frameCount || 0) >= 24)
            && Date.now() - lastDiveSnapAt > 1200;
          const justFinishedRings = Boolean(
            diveChallenge && (diveChallenge.mode === 'finished' || (diveChallenge.passed >= diveChallenge.total)) && !capturedFinishSnap,
          );
          if (readyInitial || justFinishedRings) {
            if (justFinishedRings) capturedFinishSnap = true;
            lastDiveSnapAt = Date.now();
            captureRawLiveFrame(container).then((snap) => {
              if (snap) lastDiveLiveCanvas = snap;
            }).catch(() => {});
          }
        }
        if (st?.score && st?.stage === 'closed' && !completedOnce) {
          completedOnce = true;
          const isLibraryJourney = Boolean(experience?.isSceneLibraryJourney || String(experience?.entryUrl || '').includes('scene-library/'));
          const rawElapsed = Number(st.score.elapsed) || 0;
          const elapsedSec = isLibraryJourney ? rawElapsed : (rawElapsed > 1000 ? rawElapsed / 1000 : rawElapsed);
          const sec = elapsedSec.toFixed(1);
          const count = st.score.passed ?? st.score.total ?? 0;
          onComplete?.({
            title: isLibraryJourney ? `完成 Soneva 珊瑚礁潜游 · ${sec} 秒` : `完成珊瑚礁生态潜游 · ${sec} 秒`,
            summary: isLibraryJourney
              ? `在 Soneva Host Beach 游览 ${count} 个观察点并乘夕阳返航。`
              : `从马尔代夫水屋出海，在 Tabuhan 珊瑚礁寻访 ${count} 处水下生态点并乘夕阳返航。`,
            ...(isLibraryJourney ? {} : { elevationM: -8.5 }),
            durationSec: Math.round(elapsedSec),
            preCapturedVisual: lastDiveLiveCanvas,
          });
        }
      } catch {}
    }

    function polishSubSceneFrames(doc) {
      if (!doc) return;
      for (const sub of doc.querySelectorAll('#scene iframe')) {
        if (sub.dataset.mlPolished) continue;
        const applySub = () => {
          try {
            const subDoc = sub.contentDocument;
            if (!subDoc?.head || subDoc.head.querySelector('[data-ml-sub-polish]')) return;
            const s = subDoc.createElement('style');
            s.dataset.mlSubPolish = '1';
            s.textContent = `
              #hud header, #dive > header .brand, #dive #photo, #dive #help {
                display: none !important;
              }
              #dive > header {
                top: calc(64px + env(safe-area-inset-top, 0px)) !important;
                left: auto !important;
                right: max(16px, env(safe-area-inset-right, 0px)) !important;
                padding: 0 !important;
                background: transparent !important;
                justify-content: flex-end !important;
              }
              #dive .instrument,
              #dive .challenge-hud,
              #dive .challenge-marker,
              #marker,
              .bottom .hint {
                background: transparent !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                border: 0 !important;
                box-shadow: none !important;
                padding: 2px 0 !important;
                text-shadow: 0 1px 8px rgba(0, 0, 0, 0.56) !important;
              }
              #dive .instrument strong {
                font-size: 14px !important;
                font-family: "SF Mono", ui-monospace, Menlo, monospace !important;
                color: rgba(250, 249, 246, 0.92) !important;
              }
              #dive .instrument span, #dive .instrument small {
                color: rgba(244, 242, 237, 0.64) !important;
              }
              /* Soften arcade yellow challenge ring/countdown into restrained optical ink hint */
              #dive .challenge-hud {
                top: calc(64px + env(safe-area-inset-top, 0px)) !important;
                left: max(16px, env(safe-area-inset-left, 0px)) !important;
                transform: none !important;
                gap: 8px !important;
              }
              #dive .challenge-hud time {
                display: none !important;
              }
              #dive .challenge-hud h2,
              #dive .challenge-hud output {
                font-size: 12px !important;
                font-weight: 500 !important;
                color: rgba(250, 249, 246, 0.86) !important;
                font-family: "SF Mono", ui-monospace, Menlo, monospace !important;
              }
              #dive .challenge-marker,
              #dive #challenge-pointer {
                color: rgba(250, 249, 246, 0.78) !important;
                font-size: 12px !important;
              }
              #dive .challenge-finish {
                background: rgba(10, 12, 16, 0.82) !important;
                border: 0 !important;
                border-radius: 26px !important;
                backdrop-filter: blur(22px) saturate(1.55) !important;
                -webkit-backdrop-filter: blur(22px) saturate(1.55) !important;
              }
              #dive .challenge-finish button:first-child {
                background: #f5f1e8 !important;
                color: #101317 !important;
              }
              @media (max-width: 680px) {
                #dive .ecology-hud {
                  top: calc(96px + env(safe-area-inset-top, 0px)) !important;
                  max-width: calc(100vw - 24px) !important;
                }
              }
              @media (max-width: 520px) {
                #dive .challenge-hud {
                  top: calc(96px + env(safe-area-inset-top, 0px)) !important;
                  font-size: 11px !important;
                }
                #dive > header { top: calc(62px + env(safe-area-inset-top, 0px)) !important; }
                #station {
                  padding: 9px 14px !important;
                  font-size: 13.5px !important;
                  white-space: nowrap !important;
                }
              }
              #hud .bottom, .bottom {
                right: calc(132px + env(safe-area-inset-right, 0px)) !important;
                bottom: calc(22px + env(safe-area-inset-bottom, 0px)) !important;
                padding-right: 0 !important;
              }
              #dive nav {
                bottom: max(22px, env(safe-area-inset-bottom, 0px)) !important;
                left: max(14px, env(safe-area-inset-left, 0px)) !important;
                transform: none !important;
                max-width: calc(100vw - 146px) !important;
                overflow-x: auto !important;
                scrollbar-width: none !important;
                background: transparent !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                border: 0 !important;
                box-shadow: none !important;
                padding: 0 !important;
                gap: 10px !important;
              }
              #dive nav::-webkit-scrollbar { display: none !important; }
              #dive nav button {
                border-radius: 0 !important;
                border: 0 !important;
                border-bottom: 1.5px solid transparent !important;
                background: transparent !important;
                padding: 8px 2px !important;
                color: rgba(250, 249, 246, 0.56) !important;
                font-weight: 400 !important;
                text-shadow: 0 1px 8px rgba(0, 0, 0, 0.52) !important;
              }
              #dive nav button b { color: rgba(244, 242, 237, 0.72) !important; }
              #dive nav button[aria-pressed="true"] {
                background: transparent !important;
                border-bottom-color: rgba(250, 249, 246, 0.94) !important;
                color: rgba(250, 249, 246, 0.98) !important;
                font-weight: 600 !important;
              }
              /* Single focal Alabaster Portal action for equipment bench */
              #station {
                background: #f5f1e8 !important;
                color: #101317 !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                border: 0 !important;
                border-radius: 999px !important;
                box-shadow: inset 0 0.5px 0 rgba(255, 255, 255, 0.72), 0 12px 30px -6px rgba(0, 0, 0, 0.28) !important;
              }
              @media (min-width: 720px) {
                #dive nav { left: 50% !important; transform: translateX(-50%) !important; max-width: calc(100vw - 300px) !important; gap: 14px !important; }
              }
              #dive #vertical {
                right: max(18px, env(safe-area-inset-right, 0px)) !important;
                bottom: calc(96px + env(safe-area-inset-bottom, 0px)) !important;
              }
              #dive #vertical button {
                background: transparent !important;
                border: 0 !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                color: rgba(250, 249, 246, 0.82) !important;
                text-shadow: 0 1px 8px rgba(0, 0, 0, 0.56) !important;
              }
              /* Dynamic Left Thumb Pad: reveals gently on entry then slowly fades out; blooms on touch */
              #stick {
                background: rgba(10, 12, 15, 0.24) !important;
                border: 1.25px solid rgba(250, 249, 246, 0.50) !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                box-shadow: none !important;
                opacity: 0 !important;
                transition: opacity 240ms ease, border-color 240ms ease !important;
              }
              #stick.v3-stick-intro {
                opacity: 0.86 !important;
                border-color: rgba(250, 249, 246, 0.72) !important;
                transition: opacity 320ms ease-out, border-color 320ms ease-out !important;
              }
              #stick.v3-stick-fading {
                opacity: 0 !important;
                transition: opacity 1200ms ease-out !important;
              }
              #stick.v3-stick-active, #stick:active {
                opacity: 1 !important;
                border-color: rgba(250, 249, 246, 0.88) !important;
              }
              #stick div, #stick b {
                background: rgba(250, 249, 246, 0.36) !important;
                border: 1.5px solid rgba(250, 249, 246, 0.86) !important;
                box-shadow: 0 2px 8px rgba(0, 0, 0, 0.30) !important;
              }
              body[data-ml-outer-modal="1"] #station,
              body[data-ml-outer-modal="1"] #hud,
              body[data-ml-outer-modal="1"] .bottom,
              body[data-ml-outer-modal="1"] #dive > header,
              body[data-ml-outer-modal="1"] #dive .challenge-hud,
              body[data-ml-outer-modal="1"] #dive nav,
              body[data-ml-outer-modal="1"] #dive #vertical,
              body[data-ml-outer-modal="1"] #dive #stick,
              body[data-ml-outer-modal="1"] .challenge-finish {
                opacity: 0 !important;
                visibility: hidden !important;
                pointer-events: none !important;
              }
            `;
            subDoc.head.append(s);
            bindDynamicStickFade(subDoc);
            if (sub.classList.contains('active')) {
              triggerStickIntro(subDoc);
            }
            sub.contentWindow?.addEventListener('message', (ev) => {
              if (ev.data?.type === 'reef-journey:play') {
                triggerStickIntro(subDoc);
              }
            });
            if (subDoc.body) subDoc.body.dataset.mlOuterModal = outerModalOpen ? '1' : '0';
            if (normalizedKit) {
              const syncKitIntoVilla = () => {
                try {
                  sub.contentWindow?.postMessage(
                    { type: 'reef-journey:equipment-state', equipment: normalizedKit },
                    location.origin,
                  );
                  const kitForm = sub.contentDocument?.getElementById('kit');
                  if (kitForm) {
                    const maskInput = kitForm.querySelector(`input[name="mask"][value="${normalizedKit.mask}"]`);
                    if (maskInput) maskInput.checked = true;
                    const finsInput = kitForm.querySelector(`input[name="fins"][value="${normalizedKit.fins}"]`);
                    if (finsInput) finsInput.checked = true;
                    const camInput = kitForm.querySelector('input[name="camera"]');
                    if (camInput) camInput.checked = normalizedKit.camera;
                    kitForm.dispatchEvent(new Event('change', { bubbles: true }));
                  }
                } catch {}
              };
              syncKitIntoVilla();
              scope.timeout(syncKitIntoVilla, 220);
              scope.timeout(syncKitIntoVilla, 650);
            }
            sub.dataset.mlPolished = '1';
          } catch {}
        };
        sub.addEventListener('load', applySub);
        applySub();
      }
    }

    scope.listen(frame, 'load', () => {
      try {
        const doc = frame.contentDocument;
        if (doc) {
          const style = doc.createElement('style');
          style.textContent = `
            .mast .identity, #closing { display: none !important; }
            .mast {
              top: calc(14px + env(safe-area-inset-top, 0px)) !important;
              left: 0 !important;
              right: 0 !important;
              justify-content: center !important;
              pointer-events: none !important;
            }
            #chapters {
              pointer-events: auto !important;
              background: transparent !important;
              backdrop-filter: none !important;
              -webkit-backdrop-filter: none !important;
              border: 0 !important;
              border-radius: 0 !important;
              padding: 4px 0 !important;
              color: rgba(250, 249, 246, 0.48) !important;
              font-size: 11px !important;
              font-family: "SF Mono", ui-monospace, Menlo, monospace !important;
              text-shadow: 0 1px 6px rgba(0, 0, 0, 0.56) !important;
            }
            #chapters li[aria-current] {
              color: rgba(250, 249, 246, 0.96) !important;
              font-weight: 600 !important;
            }
            @media (max-width: 680px) {
              .mast {
                top: calc(62px + env(safe-area-inset-top, 0px)) !important;
                left: 14px !important;
                right: 14px !important;
                justify-content: flex-start !important;
              }
            }
            .film-caption {
              bottom: calc(22px + env(safe-area-inset-bottom, 0px)) !important;
              left: max(18px, env(safe-area-inset-left, 0px)) !important;
              right: calc(136px + env(safe-area-inset-right, 0px)) !important;
            }
            #skip {
              background: rgba(16, 19, 24, 0.44) !important;
              border: 0 !important;
              border-radius: 999px !important;
              min-height: 44px !important;
              padding: 0 16px !important;
              color: rgba(250, 249, 246, 0.90) !important;
            }
            body[data-ml-outer-modal="1"] .mast,
            body[data-ml-outer-modal="1"] .film-caption,
            body[data-ml-outer-modal="1"] #skip {
              opacity: 0 !important;
              visibility: hidden !important;
              pointer-events: none !important;
            }
          `;
          doc.head?.append(style);
          doc.addEventListener('pointerdown', () => onUserActivity?.(), { passive: true });
          doc.addEventListener('pointermove', () => onUserActivity?.(), { passive: true });
          doc.addEventListener('wheel', () => onUserActivity?.(), { passive: true });
          if (doc.body) doc.body.dataset.mlOuterModal = outerModalOpen ? '1' : '0';
          const obs = new MutationObserver(() => polishSubSceneFrames(doc));
          if (doc.body) obs.observe(doc.body, { childList: true, subtree: true });
          scope.add(() => obs.disconnect());
          polishSubSceneFrames(doc);

          const filmEl = doc.getElementById('film');
          if (filmEl && muted) filmEl.muted = true;

          const startBtn = doc.getElementById('start');
          if (startBtn && !doc.getElementById('welcome')?.hidden) {
            startBtn.click();
          }
          if (filmEl) {
            if (filmEl.readyState >= 2) notifyReady();
            else {
              filmEl.addEventListener('loadeddata', notifyReady, { once: true });
              scope.timeout(notifyReady, 420);
            }
            return;
          }
        }
      } catch {}
      notifyReady();
    });

    const pollId = setInterval(pollJourneyStatus, 450);
    scope.add(() => clearInterval(pollId));
    scope.timeout(notifyReady, 2200);

    const baseEntryUrl = (experience?.entryUrl || './scene-visits/tabuhan/journey/index.html').replace(/\/(?=\?|$)/, '/index.html');
    if (explicitChapter) {
      const sep = baseEntryUrl.includes('?') ? '&' : '?';
      frame.src = `${baseEntryUrl}${sep}start=${encodeURIComponent(explicitChapter)}`;
    } else {
      frame.src = baseEntryUrl;
    }
    container.replaceChildren(frame);

    const initialMeta = explicitChapter === 'villa'
      ? REEF_STAGES.villa
      : explicitChapter === 'reef'
        ? REEF_STAGES.dive
        : (stageMetaMap.arrival || REEF_STAGES.arrival);
    onTelemetry?.({
      stageLabel: initialMeta.label,
      elevationLabel: initialMeta.elevation,
      elevationM: initialMeta.elevNum,
      vistaLabel,
      badges: explicitChapter
        ? [
            { label: '章节', value: explicitChapter === 'villa' ? '水屋露台' : '直潜珊瑚礁' },
            { label: '环境', value: explicitChapter === 'villa' ? '水屋露台' : '珊瑚浅礁' },
          ]
        : [
            { label: '章节', value: '抵达水屋' },
          ],
    });

    return {
      pause() {
        outerModalOpen = true;
        syncOuterModalAttr();
        try {
          frame.contentDocument?.getElementById('film')?.pause?.();
          frame.contentWindow?.dispatchEvent(new Event('blur'));
        } catch {}
      },
      resume() {
        outerModalOpen = false;
        syncOuterModalAttr();
        try {
          const v = frame.contentDocument?.getElementById('film');
          if (v && !v.hidden && v.paused && lastStage !== 'villa' && lastStage !== 'dive' && lastStage !== 'closed') {
            v.play().catch(() => {});
          }
          frame.contentWindow?.focus();
        } catch {}
      },
      setMuted(nextMuted) {
        const flag = Boolean(nextMuted);
        try {
          localStorage.setItem('mocklife-everest-muted', flag ? '1' : '0');
          const doc = frame.contentDocument;
          if (!doc) return;
          for (const media of doc.querySelectorAll('video, audio')) {
            media.muted = flag;
          }
          for (const sub of doc.querySelectorAll('#scene iframe')) {
            try {
              sub.contentWindow?.postMessage({ type: 'reef-journey:mute', muted: flag }, location.origin);
              for (const subMedia of sub.contentDocument?.querySelectorAll('video, audio') || []) {
                subMedia.muted = flag;
              }
            } catch {}
          }
        } catch {}
      },
      getCurrentMeta() {
        const meta = stageMetaMap[lastStage] || stageMetaMap.villa || REEF_STAGES.villa;
        return { stageLabel: meta.label, elevationLabel: meta.elevation, elevationM: meta.elevNum };
      },
      destroy() {
        scope.dispose();
        frame.src = 'about:blank';
        frame.remove();
      },
    };
  },
});
