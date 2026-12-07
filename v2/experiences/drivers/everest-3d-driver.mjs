import { createDisposableScope } from '../../core/disposable.mjs';
import { defineExperienceDriver } from '../../registries/gameplay-registry.mjs';
import { describeAlpineLoadout } from '../../domain/loadout-model.mjs';
import { openWardrobeSheet } from '../../surfaces/wardrobe-sheet.mjs';

/**
 * Everest 3D Expedition Driver (Camp -> Khumbu Icefall -> Bridge/Ice Wall -> 8,848.86m Summit).
 * Restyles outer journey doc + nested sub-scene iframes into the V3 Optical Ink / Zero-Box grammar:
 * - Strips glass boxes/borders from `#route`, `#scene-actions`, `.stops`, `.views`, `#crossing-hud`, `#crown-progress`
 * - Converts inner `#stick` / `.joy-ring` / `#crown-stick` to invisible dynamic hairline rings (240ms dissolve)
 * - Keeps in-place `openWardrobeSheet` and `postMessage` contracts intact
 */
const STAGE_META = Object.freeze({
  camp: { label: '珠峰大本营', elevation: '5,256 m', elevNum: 5256 },
  trail: { label: '昆布冰瀑路口', elevation: '5,486 m', elevNum: 5486 },
  bridge: { label: '横越冰缝梯桥', elevation: '5,720 m', elevNum: 5720 },
  climb: { label: '攀登昆布冰壁', elevation: '5,860 m', elevNum: 5860 },
  summit: { label: '珠穆朗玛峰顶', elevation: '8,848.86 m', elevNum: 8848.86 },
});

export const everest3DDriver = defineExperienceDriver({
  id: 'everest-3d',
  kind: 'expedition',
  title: '珠峰南坡完整 3D 远征',
  supportsGuidedCruise: false,

  async mount(container, context) {
    const scope = createDisposableScope();
    const { experience, place, loadoutSnapshot, storage, muted = false, onReady, onTelemetry, onComplete, onRequestExit, onUserActivity } = context;
    const stageMetaMap = experience?.stages || STAGE_META;
    const vistaLabel = experience?.vistaLabel || '';
    let outerModalOpen = false;

    try {
      const prevRaw = localStorage.getItem('mocklife-everest-journey-v3');
      const prev = prevRaw ? JSON.parse(prevRaw) : null;
      if (loadoutSnapshot) {
        const nextSave = {
          stage: prev?.stage && !prev.finished ? prev.stage : 'camp',
          loadout: loadoutSnapshot,
          finished: false,
        };
        localStorage.setItem('mocklife-everest-journey-v3', JSON.stringify(nextSave));
      }
      localStorage.setItem('mocklife-everest-muted', muted ? '1' : '0');
    } catch {}

    const frame = document.createElement('iframe');
    frame.title = `${place?.name || experience?.title || '珠峰南坡'} · 3D 远征`;
    frame.allow = 'autoplay; fullscreen';
    frame.style.cssText = 'width:100%;height:100%;border:0;display:block;background:#0a0c0f;';

    let currentStage = 'camp';
    let readyFired = false;
    let completedOnce = false;

    function syncOuterModalAttr() {
      try {
        const doc = frame.contentDocument;
        if (doc?.body) doc.body.dataset.mlOuterModal = outerModalOpen ? '1' : '0';
        for (const sub of doc?.querySelectorAll('#views iframe') || []) {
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
      try {
        frame.contentWindow?.postMessage({ type: 'ml-entry-dolly', durationMs: 420 }, location.origin);
      } catch {}
      onReady?.();
    }

    function triggerStickIntro(subDoc) {
      if (!subDoc) return;
      const sticks = [...subDoc.querySelectorAll('#stick, .joy-ring, #crown-stick')];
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
        for (const el of subDoc.querySelectorAll('#stick, .joy-ring, #crown-stick')) {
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
        if (e.target?.closest?.('#stick, #joystick, .joy-ring, #crown-stick')) {
          setActive(true);
        }
      }, { passive: true });
      subDoc.addEventListener('pointermove', () => onUserActivity?.(), { passive: true });
      subDoc.addEventListener('wheel', () => onUserActivity?.(), { passive: true });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        subDoc.addEventListener(ev, () => setActive(false), { passive: true });
      }
    }

    function polishSubSceneFrame(subFrame) {
      if (!subFrame || subFrame.dataset.mlPolished) return;
      const applySubStyle = () => {
        try {
          const subDoc = subFrame.contentDocument;
          if (!subDoc?.head || subDoc.head.querySelector('[data-ml-sub-polish]')) return;
          const subStyle = subDoc.createElement('style');
          subStyle.dataset.mlSubPolish = '1';
          subStyle.textContent = `
            header, .top-actions, #direction {
              top: calc(64px + env(safe-area-inset-top, 0px)) !important;
            }
            /* Hide raw engineering reconstruction debug bars in consumer mode */
            .appearance, nav.modes { display: none !important; }
            header, .top-actions, #direction, .stops, .appearance, .views, .modes,
            .map, #crossing-hud, #crown-progress, #refs, #snapshot, #caption, #auto, .orbit-control {
              background: transparent !important;
              border: 0 !important;
              box-shadow: none !important;
              backdrop-filter: none !important;
              -webkit-backdrop-filter: none !important;
              text-shadow: 0 1px 8px rgba(0, 0, 0, 0.58) !important;
            }
            .stops, .views, .modes {
              gap: 10px !important;
              padding: 0 !important;
            }
            .stops button, .views button, .modes button {
              background: transparent !important;
              border: 0 !important;
              border-radius: 0 !important;
              color: rgba(250, 249, 246, 0.52) !important;
              padding: 4px 2px !important;
            }
            .stops button[aria-pressed="true"], .views button[aria-pressed="true"],
            .views button.active, .modes button.active {
              background: transparent !important;
              color: rgba(250, 249, 246, 0.96) !important;
              border-bottom: 1.5px solid rgba(250, 249, 246, 0.92) !important;
              font-weight: 600 !important;
            }
            /* Dynamic Left Thumb Pad: reveals gently on entry then slowly fades out; blooms on touch */
            #stick, .joy-ring, #crown-stick {
              background: rgba(10, 12, 15, 0.24) !important;
              border: 1.25px solid rgba(250, 249, 246, 0.50) !important;
              backdrop-filter: none !important;
              -webkit-backdrop-filter: none !important;
              box-shadow: none !important;
              opacity: 0 !important;
              transition: opacity 240ms ease, border-color 240ms ease !important;
            }
            #stick.v3-stick-intro, .joy-ring.v3-stick-intro, #crown-stick.v3-stick-intro {
              opacity: 0.86 !important;
              border-color: rgba(250, 249, 246, 0.72) !important;
              transition: opacity 320ms ease-out, border-color 320ms ease-out !important;
            }
            #stick.v3-stick-fading, .joy-ring.v3-stick-fading, #crown-stick.v3-stick-fading {
              opacity: 0 !important;
              transition: opacity 1200ms ease-out !important;
            }
            #stick.v3-stick-active, .joy-ring.v3-stick-active, #crown-stick.v3-stick-active,
            #stick:active, .joy-ring:active, #crown-stick:active {
              opacity: 1 !important;
              border-color: rgba(250, 249, 246, 0.88) !important;
            }
            #stick div, #stick b, #crown-stick span {
              background: rgba(250, 249, 246, 0.36) !important;
              border: 1.5px solid rgba(250, 249, 246, 0.86) !important;
              box-shadow: 0 2px 8px rgba(0, 0, 0, 0.30) !important;
            }
            .joy-ring span, #joystick small { opacity: 0.45 !important; }
            .bottom, footer { padding-right: 136px !important; }
            #interaction {
              right: calc(136px + env(safe-area-inset-right, 0px)) !important;
              max-width: calc(100vw - 154px) !important;
            }
            body[data-ml-outer-actions="1"] #pack-entry {
              opacity: 0 !important;
              pointer-events: none !important;
            }
            body[data-ml-outer-actions="1"] .bottom {
              bottom: calc(78px + env(safe-area-inset-bottom, 0px)) !important;
              padding-right: 0 !important;
            }
            body[data-ml-outer-modal="1"] header,
            body[data-ml-outer-modal="1"] .top-actions,
            body[data-ml-outer-modal="1"] #direction,
            body[data-ml-outer-modal="1"] #interaction,
            body[data-ml-outer-modal="1"] .bottom,
            body[data-ml-outer-modal="1"] footer,
            body[data-ml-outer-modal="1"] #stick,
            body[data-ml-outer-modal="1"] #station,
            body[data-ml-outer-modal="1"] #crown-controls,
            body[data-ml-outer-modal="1"] nav.views,
            body[data-ml-outer-modal="1"] #caption,
            body[data-ml-outer-modal="1"] #refs,
            body[data-ml-outer-modal="1"] #snapshot {
              opacity: 0 !important;
              visibility: hidden !important;
              pointer-events: none !important;
            }
            @media (max-width: 680px) {
              #stick {
                width: 72px !important;
                height: 72px !important;
                left: 14px !important;
                bottom: calc(18px + env(safe-area-inset-bottom, 0px)) !important;
              }
              #stick div { left: 19px !important; top: 19px !important; }
              body[data-ml-outer-actions="1"] .bottom { display: none !important; }
            }
          `;
          subDoc.head.append(subStyle);
          bindDynamicStickFade(subDoc);
          triggerStickIntro(subDoc);
          subFrame.dataset.mlPolished = '1';
        } catch {}
      };
      subFrame.addEventListener('load', applySubStyle);
      applySubStyle();
    }

    function polishEmbeddedJourneyDoc() {
      try {
        const doc = frame.contentDocument;
        if (!doc) return;
        const style = doc.createElement('style');
        style.textContent = `
          /* Unify Everest Journey chrome to V3 Optical Ink & Zero-Box Viewfinder */
          header.top .brand,
          header.top #journey-menu,
          #gear { display: none !important; }
          header.top {
            top: calc(14px + env(safe-area-inset-top, 0px)) !important;
            justify-content: center !important;
            pointer-events: none !important;
            background: transparent !important;
          }
          header.top #route {
            background: transparent !important;
            backdrop-filter: none !important;
            -webkit-backdrop-filter: none !important;
            border: 0 !important;
            border-radius: 0 !important;
            padding: 4px 0 !important;
            color: rgba(250, 249, 246, 0.48) !important;
            font-size: 11px !important;
            font-family: "SF Mono", ui-monospace, Menlo, monospace !important;
            letter-spacing: 0.03em !important;
            text-shadow: 0 1px 6px rgba(0, 0, 0, 0.56) !important;
          }
          header.top #route [aria-current="step"] {
            color: rgba(250, 249, 246, 0.96) !important;
            font-weight: 600 !important;
          }
          header.top #route .visited {
            color: rgba(244, 242, 237, 0.72) !important;
          }
          @media (max-width: 680px) {
            header.top {
              top: calc(62px + env(safe-area-inset-top, 0px)) !important;
              justify-content: flex-start !important;
              left: 14px !important;
              right: 14px !important;
            }
            #scene-actions {
              right: calc(134px + env(safe-area-inset-right, 0px)) !important;
              bottom: calc(20px + env(safe-area-inset-bottom, 0px)) !important;
            }
            #scene-actions .button-row {
              gap: 8px !important;
              flex-wrap: nowrap !important;
            }
            #scene-actions button {
              padding: 0 14px !important;
              font-size: 13px !important;
              min-height: 44px !important;
              white-space: nowrap !important;
            }
          }
          @media (max-width: 440px) {
            header.top #route { font-size: 10.5px !important; gap: 5px !important; }
            header.top #route li + li::before { padding-right: 5px !important; }
            #scene-actions {
              right: calc(134px + env(safe-area-inset-right, 0px)) !important;
              bottom: calc(18px + env(safe-area-inset-bottom, 0px)) !important;
              max-width: calc(100vw - 150px) !important;
            }
            #scene-actions .button-row {
              flex-direction: column !important;
              align-items: flex-end !important;
              gap: 6px !important;
            }
          }
          #scene-actions,
          body:not([data-stage="camp"]) #scene-actions,
          body[data-stage="camp"] #scene-actions {
            right: calc(134px + env(safe-area-inset-right, 0px)) !important;
            bottom: calc(22px + env(safe-area-inset-bottom, 0px)) !important;
            max-width: calc(100vw - 150px) !important;
            padding: 0 !important;
            background: transparent !important;
            border: 0 !important;
            box-shadow: none !important;
            backdrop-filter: none !important;
            -webkit-backdrop-filter: none !important;
            text-shadow: 0 1px 10px rgba(0, 0, 0, 0.62) !important;
          }
          #scene-actions h2, #scene-actions p {
            color: rgba(250, 249, 246, 0.92) !important;
          }
          #scene-actions p {
            color: rgba(244, 242, 237, 0.74) !important;
          }
          #scene-actions button:not(.primary),
          #cinema #skip {
            background: rgba(16, 19, 24, 0.48) !important;
            color: rgba(250, 249, 246, 0.92) !important;
            border: 0 !important;
            border-radius: 999px !important;
            min-height: 44px !important;
            padding: 0 16px !important;
          }
          #cinema #skip {
            right: calc(136px + env(safe-area-inset-right, 0px)) !important;
            bottom: calc(22px + env(safe-area-inset-bottom, 0px)) !important;
          }
          #scene-actions button.primary,
          .arrival button.primary {
            background: #f5f1e8 !important;
            color: #101317 !important;
            border: 0 !important;
            border-radius: 999px !important;
            min-height: 44px !important;
            padding: 0 20px !important;
            font-weight: 600 !important;
            box-shadow: inset 0 0.5px 0 rgba(255, 255, 255, 0.72), 0 12px 30px -6px rgba(0, 0, 0, 0.28) !important;
          }
          body[data-ml-outer-modal="1"] #scene-actions,
          body[data-ml-outer-modal="1"] header.top,
          body[data-ml-outer-modal="1"] #cinema #skip,
          body[data-ml-outer-modal="1"] #station {
            opacity: 0 !important;
            visibility: hidden !important;
            pointer-events: none !important;
          }
        `;
        doc.head?.append(style);
        doc.addEventListener('pointerdown', () => onUserActivity?.(), { passive: true });
        doc.addEventListener('pointermove', () => onUserActivity?.(), { passive: true });
        doc.addEventListener('wheel', () => onUserActivity?.(), { passive: true });

        const resumeBtn = doc.getElementById('resume');
        const enterBtn = doc.getElementById('enter');
        if (resumeBtn && !resumeBtn.hidden) {
          setTimeout(() => resumeBtn.click(), 30);
        } else if (enterBtn && !doc.getElementById('arrival')?.hidden) {
          setTimeout(() => enterBtn.click(), 30);
        }

        const checkInnerSceneReady = () => {
          if (readyFired) return;
          const arrivalEl = doc.getElementById('arrival');
          const statusEl = doc.getElementById('status-card');
          if (arrivalEl && !arrivalEl.hidden) return;
          if (statusEl && !statusEl.hidden) return;
          const cinemaEl = doc.getElementById('cinema');
          if (cinemaEl && !cinemaEl.hidden) {
            notifyReady();
            return;
          }
          for (const sub of doc.querySelectorAll('#views iframe:not([data-staged])')) {
            try {
              const cv = sub.contentDocument?.querySelector('canvas');
              if (cv && cv.width >= 480 && cv.height >= 280) {
                notifyReady();
                return;
              }
            } catch {}
          }
        };

        let prevCinemaHidden = false;
        let prevSyncedStage = null;
        const syncStage = () => {
          const st = doc.body?.dataset?.stage || 'camp';
          const returnWorldBtn = doc.getElementById('return-world');
          if (returnWorldBtn && context.exitLabel && returnWorldBtn.textContent !== context.exitLabel) {
            returnWorldBtn.textContent = context.exitLabel;
          }
          const actionsPanel = doc.getElementById('scene-actions');
          const hasOuterCampActions = st === 'camp' && Boolean(actionsPanel && !actionsPanel.hidden);
          const cinemaHidden = Boolean(doc.getElementById('cinema')?.hidden);
          const sceneJustRevealed = cinemaHidden && (!prevCinemaHidden || st !== prevSyncedStage);
          prevCinemaHidden = cinemaHidden;
          prevSyncedStage = st;
          for (const sub of doc.querySelectorAll('#views iframe')) {
            polishSubSceneFrame(sub);
            try {
              if (sub.contentDocument?.body) {
                sub.contentDocument.body.dataset.mlOuterActions = hasOuterCampActions ? '1' : '0';
                sub.contentDocument.body.dataset.mlOuterModal = outerModalOpen ? '1' : '0';
              }
              if (sceneJustRevealed && !sub.hidden && sub.contentDocument) {
                triggerStickIntro(sub.contentDocument);
              }
            } catch {}
          }
          checkInnerSceneReady();
          if (stageMetaMap[st]) {
            currentStage = st;
            const meta = stageMetaMap[st];
            onTelemetry?.({
              stageLabel: meta.label,
              elevationLabel: meta.elevation,
              elevationM: meta.elevNum,
              vistaLabel,
              badges: [
                { label: '阶段', value: meta.label },
                { label: '海拔', value: meta.elevation },
              ],
            });
            const crownFinished = st === 'summit'
              && !completedOnce
              && actionsPanel
              && !actionsPanel.hidden
              && doc.getElementById('stage-title')?.textContent?.includes('成功登顶');
            if (crownFinished) {
              completedOnce = true;
              onComplete?.({
                title: '成功登顶珠穆朗玛峰 · 8,848.86 m',
                summary: '从大本营整备出发，跨越昆布冰瀑并沿固定绳站上世界之巅。',
                elevationM: 8848.86,
              });
            }
          }
        };
        const obs = new MutationObserver(syncStage);
        if (doc.body) {
          obs.observe(doc.body, { attributes: true, subtree: true, childList: true });
        }
        const readyPoll = setInterval(() => {
          checkInnerSceneReady();
          if (readyFired) clearInterval(readyPoll);
        }, 120);
        scope.add(() => {
          obs.disconnect();
          clearInterval(readyPoll);
        });
        syncStage();
      } catch {}
    }

    scope.listen(frame, 'load', () => {
      polishEmbeddedJourneyDoc();
    });

    scope.listen(window, 'message', (ev) => {
      if (ev.origin !== location.origin) return;
      if (ev.data?.type === 'mocklife-scene-visit:back') {
        onRequestExit?.();
        return;
      }
      if (ev.data?.type === 'mocklife-scene-visit:open-wardrobe' && storage) {
        try {
          frame.contentWindow?.dispatchEvent(new Event('blur'));
        } catch {}
        openWardrobeSheet({
          kind: 'alpine',
          allowKitSwitch: false,
          storage,
          onSaveOnly(updatedProfile) {
            const nextSnap = describeAlpineLoadout(updatedProfile).loadout;
            frame.contentWindow?.postMessage(
              { type: 'mocklife-scene-visit:equip', loadout: nextSnap, depart: false },
              location.origin,
            );
          },
          onConfirmDepart(nextSnap) {
            frame.contentWindow?.postMessage(
              { type: 'mocklife-scene-visit:equip', loadout: nextSnap, depart: true },
              location.origin,
            );
          },
          onClose() {
            try {
              frame.contentWindow?.focus?.();
            } catch {}
          },
        });
      }
    });

    scope.timeout(notifyReady, 5200);

    const rawEntryUrl = experience?.entryUrl || './scene-visits/everest/journey/index.html?embedded=1';
    const entry = new URL(rawEntryUrl.replace(/\/(?=\?|$)/, '/index.html'), location.href);
    if (place?.experiences?.some(item => item.librarySceneId?.startsWith('everest-'))) {
      entry.searchParams.set('sceneLibrary', '1');
    }
    frame.src = entry.href;
    container.replaceChildren(frame);

    const initialMeta = stageMetaMap.camp || STAGE_META.camp;
    onTelemetry?.({
      stageLabel: initialMeta.label,
      elevationLabel: initialMeta.elevation,
      elevationM: initialMeta.elevNum,
      vistaLabel,
      badges: [
        { label: '阶段', value: initialMeta.label },
        { label: '海拔', value: initialMeta.elevation },
      ],
    });

    return {
      pause() {
        outerModalOpen = true;
        syncOuterModalAttr();
        try {
          frame.contentWindow?.dispatchEvent(new Event('blur'));
        } catch {}
      },
      resume() {
        outerModalOpen = false;
        syncOuterModalAttr();
        try {
          frame.contentWindow?.focus();
        } catch {}
      },
      setMuted(nextMuted) {
        try {
          localStorage.setItem('mocklife-everest-muted', nextMuted ? '1' : '0');
          const toggle = frame.contentDocument?.getElementById('sound-toggle');
          if (toggle && (toggle.getAttribute('aria-checked') === 'false') !== Boolean(nextMuted)) {
            toggle.click();
          }
        } catch {}
      },
      getCurrentMeta() {
        const meta = stageMetaMap[currentStage] || initialMeta;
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
