import { createDisposableScope } from '../../core/disposable.mjs';
import { defineExperienceDriver } from '../../registries/gameplay-registry.mjs';
import { createEquipmentSnapshot, describeAlpineLoadout, getParticipant } from '../../domain/loadout-model.mjs';
import { openWardrobeSheet } from '../../surfaces/wardrobe-sheet.mjs';
import { getDeparturePlan } from '../../../departure.mjs';
import { trailSnapshot } from '../../../traverse-departure-plan.mjs';

function resolveBrowserLocalStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Everest Metric Traverse & Segmented Stages Driver.
 * - Wires real `pause()`, `resume()`, and `setMuted()` to `mountCwmWalk`
 * - Prevents duplicate `Escape` menus via `embeddedShell: true`
 * - Intercepts `onExit({ campKit: true })` to open Outfitters Wardrobe Studio in-place without destroying the 3D camp
 * - Cleans up injected scene `<link>` stylesheets on `destroy()` so styles never bleed into main surfaces
 */
export const everestTraverseDriver = defineExperienceDriver({
  id: 'everest-traverse',
  kind: 'expedition',
  title: '珠峰南坡实地测量路线',
  supportsGuidedCruise: false,
  supportsViewToggle: true,
  lightingPresets: [
    { id: 'dawn', label: '日照金山' },
    { id: 'alpenglow', label: '霞光暮色' },
  ],
  lensActions: [
    { id: 'chapters', label: '章节与速降', icon: 'compass' },
    { id: 'journal', label: '风物志', icon: 'note' },
    { id: 'gaze', label: '观景拍照', icon: 'frame' },
    { id: 'tools', label: '光影与补给', icon: 'sun' },
    { id: 'map', label: '路线图', icon: 'map' },
  ],

  async mount(container, context) {
    const scope = createDisposableScope();
    const {
      experience,
      loadoutSnapshot,
      fieldVisit,
      storage,
      profile,
      muted = false,
      onReady,
      onLoadProgress,
      onTelemetry,
      onComplete,
      onDiscoveryComplete,
      onViewModeChange,
      onRequestExit,
    } = context;
    const segmented = experience?.variant === 'stages' || experience?.id === 'everest-stages';

    const host = document.createElement('div');
    host.style.cssText = 'width:100%;height:100%;position:relative;overflow:hidden;';
    container.replaceChildren(host);

    const keepStickVisible = () => {
      for (const stickEl of host.querySelectorAll('.cwm-stick')) {
        clearTimeout(stickEl._v3IntroHold);
        clearTimeout(stickEl._v3IntroClean);
        stickEl.classList.remove('v3-stick-fading');
        stickEl.classList.add('v3-stick-intro');
      }
    };
    const toggleStickActive = (on) => {
      for (const stickEl of host.querySelectorAll('.cwm-stick')) {
        clearTimeout(stickEl._v3IntroHold);
        clearTimeout(stickEl._v3IntroClean);
        stickEl.classList.remove('v3-stick-fading');
        stickEl.classList.toggle('v3-stick-active', on);
        stickEl.classList.add('v3-stick-intro');
      }
    };
    scope.timeout(keepStickVisible, 180);
    scope.timeout(keepStickVisible, 900);
    scope.listen(host, 'pointerdown', (e) => {
      if (e.target?.closest?.('.cwm-stick')) toggleStickActive(true);
    }, { passive: true });
    for (const evName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      scope.listen(host, evName, () => toggleStickActive(false), { passive: true });
    }

    const injectedLinks = [];
    function ensureSceneStylesheet(selector, attrName, href) {
      if (document.querySelector(selector)) return;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.dataset[attrName] = '1';
      document.head.append(link);
      injectedLinks.push(link);
    }

    if (segmented) {
      ensureSceneStylesheet('link[data-stage-walk]', 'stageWalk', './everest-stages.css');
    }
    ensureSceneStylesheet('link[data-cwm-ui-style]', 'cwmUiStyle', './alpine-expedition-ui.css');

    onLoadProgress?.('正在连接珠峰实景引擎…');
    // Fire heavy scene module graph warm-up in parallel WITHOUT blocking UI mount!
    import('../../../cwm-scene.mjs?build=everest-ascent-116').catch(() => null);
    const [{ mountCwmWalk }, routeUi, stages] = await Promise.all([
      import('../../../cwm-ui.mjs?build=everest-ascent-116'),
      segmented ? import('../../../everest-stage-hud.mjs') : import('../../../traverse-hud.mjs?build=everest-ascent-116'),
      segmented ? import('../../../everest-stages.mjs') : Promise.resolve(null),
    ]);

    if (scope.disposed) {
      injectedLinks.forEach((l) => l.remove());
      return { destroy() {} };
    }

    const urlParams = new URLSearchParams(globalThis.location?.search || '');
    function resolveTargetActFromFieldVisit(fv) {
      if (!fv || typeof fv !== 'object') return null;
      if (typeof fv.act === 'string' && fv.act.trim()) return fv.act.trim();
      if (Number.isFinite(fv.stationM)) {
        if (fv.stationM >= 250) return 'summit';
        if (fv.stationM >= 180) return 'act3';
        if (fv.stationM >= 80) return 'act2';
        if (fv.stationM >= 30) return 'act1b';
      }
      return null;
    }
    const fieldVisitAct = !segmented ? resolveTargetActFromFieldVisit(fieldVisit) : null;
    const directStopFromVisit = (fieldVisitAct === 'summit' || fieldVisitAct === 'ski' || fieldVisitAct === 'glide') ? fieldVisitAct : null;
    const initialStop = !segmented ? (experience?.initialStop || directStopFromVisit || urlParams.get('start') || null) : null;
    const pendingActJump = (!initialStop && fieldVisitAct && fieldVisitAct !== 'act1a') ? fieldVisitAct : null;
    const qaFlag = urlParams.get('qa') === '1';

    let cwm = null;
    let currentMuted = Boolean(muted);
    let activeProfileRef = profile || storage?.loadProfile?.() || {};
    let liveAltM = initialStop === 'summit' || initialStop === 'ski' || initialStop === 'glide' ? 8849 : 5256;
    let liveStageName = segmented
      ? '珠峰大本营与冰瀑分段'
      : initialStop === 'ski'
        ? '顶峰粉雪速降'
        : initialStop === 'glide'
          ? '顶峰翼伞飞降'
          : '珠峰南坡全线';
    let readyFired = false;
    let actJumpApplied = false;
    let summitStampUnlocked = Boolean(initialStop === 'summit' || initialStop === 'ski' || initialStop === 'glide');

    function notifyReady() {
      if (scope.disposed) return;
      keepStickVisible();
      if (pendingActJump && !actJumpApplied && cwm?.status?.()) {
        try {
          if (cwm.jumpToAct?.(pendingActJump)) actJumpApplied = true;
        } catch {}
      }
      if (readyFired) return;
      readyFired = true;
      onReady?.();
    }

    function buildTraverseSnapshot(activeProfile, customLoadout) {
      const p = activeProfile || storage?.loadProfile?.() || activeProfileRef || {};
      const participant = getParticipant({
        bodyId: p.bodyId || 'agile',
        techniqueId: p.techniqueId || 'guided',
      });
      const season = p.everestVariant === 'winter' ? 'winter' : 'summer';
      const baseDeparture = getDeparturePlan(season === 'winter' ? '2026-12-15' : '2026-11-05', '07:25');
      const departure = {
        ...baseDeparture,
        variant: season,
        forecast: season === 'winter' ? 'cold' : baseDeparture.forecast,
      };
      const eq = createEquipmentSnapshot(customLoadout || p.everestLoadout || p.everestPreset || 'warm', {
        sceneTags: ['alpine'],
      });
      return { snapshot: trailSnapshot(participant, eq, departure, true), eq, season };
    }

    function applyLoadoutInPlace(updatedProfile, nextSnap) {
      if (updatedProfile) activeProfileRef = updatedProfile;
      const { eq } = buildTraverseSnapshot(activeProfileRef, nextSnap);
      if (cwm?.setLoadout?.(eq)) {
        cwm?.resume?.();
        return true;
      }
      mountSceneInstance(activeProfileRef, nextSnap);
      return false;
    }

    function mountSceneInstance(activeProfile, customLoadout) {
      cwm?.destroy?.();
      const { snapshot, season } = buildTraverseSnapshot(activeProfile, customLoadout);
      cwm = mountCwmWalk(host, {
        snapshot,
        full: true,
        qa: qaFlag,
        stages,
        initialStop,
        embeddedShell: true,
        entryDolly: true,
        initialMuted: currentMuted,
        onStatus: (msg) => onLoadProgress?.(msg),
        onReady: () => {
          keepStickVisible();
          if (pendingActJump && !actJumpApplied) {
            try {
              if (cwm?.jumpToAct?.(pendingActJump)) actJumpApplied = true;
            } catch {}
          }
          notifyReady();
        },
        returnLabel: '结束并保存手记',
        routeHud: segmented ? routeUi.attachStageHud : routeUi?.attachTraverseHud,
        storage: resolveBrowserLocalStorage(),
        onRecord(record) {
          onComplete?.({
            title: record?.summit ? '完成珠峰南坡全线往返' : '珠峰南坡实地路线记录',
            summary: record?.title || '在昆布冰川与西冰斗留下实地探索足迹。',
            elevationM: record?.summit ? 8848.86 : Math.round(liveAltM || 6400),
          });
        },
        onExit(opts = {}) {
          if (opts?.retry) {
            mountSceneInstance(activeProfileRef, loadoutSnapshot);
            return;
          }
          if (opts?.campKit && storage) {
            openWardrobeSheet({
              kind: 'alpine',
              allowKitSwitch: false,
              storage,
              onSaveOnly(updatedProfile) {
                const nextSnap = describeAlpineLoadout(updatedProfile).loadout;
                applyLoadoutInPlace(updatedProfile, nextSnap);
              },
              onConfirmDepart(nextSnap, updatedProfile) {
                applyLoadoutInPlace(updatedProfile, nextSnap);
              },
              onClose() {
                cwm?.resume?.();
              },
            });
            return;
          }
          onRequestExit?.();
        },
      });
      return season;
    }

    const initialSeason = mountSceneInstance(profile, loadoutSnapshot);

    const telemetryTimer = setInterval(() => {
      const st = cwm?.status?.();
      if (!st) return;
      keepStickVisible();
      if (pendingActJump && !actJumpApplied) {
        try {
          if (cwm.jumpToAct?.(pendingActJump)) actJumpApplied = true;
        } catch {}
      }
      if (Number.isFinite(st.altM)) {
        liveAltM = Math.round(st.altM);
        const wDisc = st.ascent?.wondersDiscovered ?? 0;
        const wTot = st.ascent?.wondersTotal ?? 26;
        if (st.descentMode === 'ski' && st.descent) {
          liveStageName = '顶峰粉雪速降';
        } else if (st.descentMode === 'glide' && st.descent) {
          liveStageName = '顶峰翼伞飞降';
        } else if (st.ascent?.act?.title) {
          liveStageName = st.ascent.act.title;
        } else if (st.journey?.name) {
          liveStageName = st.journey.name;
        }
        const compact = typeof window !== 'undefined' && window.innerWidth < 560;
        const shortStage = st.descentMode === 'ski'
          ? '粉雪速降'
          : st.descentMode === 'glide'
            ? '翼伞飞降'
            : (st.journey?.name || String(liveStageName).replace(/^第\d+幕·/, ''));
        // During Ski/Paraglide, the dedicated descent telemetry pill already renders live altitude & speed,
        // so keep the V3 top bar compact to prevent duplicate altitude stacking on mobile portrait screens.
        const metaRight = st.descentMode !== 'walk'
          ? (compact ? shortStage : liveStageName)
          : (wTot > 0
            ? (compact
              ? `${liveAltM.toLocaleString('en-US')} m · ${shortStage}`
              : `${liveAltM.toLocaleString('en-US')} m · ${liveStageName} · ${wDisc}/${wTot} 风物`)
            : `${liveAltM.toLocaleString('en-US')} m · ${compact ? shortStage : liveStageName}`);
        onTelemetry?.({
          stageLabel: liveStageName,
          elevationLabel: metaRight,
          elevationM: liveAltM,
        });
        if (st.ascent?.summitReached && st.descentMode === 'walk' && !summitStampUnlocked) {
          summitStampUnlocked = true;
          onDiscoveryComplete?.({ label: '登顶珠穆朗玛峰 8,848.86m', title: '8,848.86m 珠峰顶脊' });
        }
      }
    }, 550);

    scope.add(() => {
      clearInterval(telemetryTimer);
      cwm?.destroy?.();
      cwm = null;
      for (const link of [
        ...injectedLinks,
        ...document.querySelectorAll('link[data-cwm-style], link[data-traverse-css], link[data-everest-ascent-css], link[data-everest-peak-label]'),
      ]) {
        link.remove();
      }
    });

    onTelemetry?.({
      stageLabel: liveStageName,
      elevationLabel: initialStop === 'ski'
        ? '粉雪速降'
        : initialStop === 'glide'
          ? '翼伞飞降'
          : `${liveAltM.toLocaleString('en-US')} m · ${liveStageName}`,
      elevationM: liveAltM,
      badges: [
        { label: '模式', value: segmented ? '营地与分段' : initialStop === 'ski' ? '顶峰粉雪速降' : initialStop === 'glide' ? '顶峰翼伞飞降' : '南坡全线攀登' },
        { label: '季节', value: initialSeason === 'winter' ? '严冬' : '夏季' },
      ],
    });
    // Reveal cwm-walk's own live stage-progress loader right away so users on slower cross-border
    // networks see continuous real-time progress instead of stalling behind the outer static poster.
    scope.timeout(notifyReady, 700);

    return {
      pause() {
        cwm?.pause?.();
      },
      resume() {
        cwm?.resume?.();
      },
      setMuted(nextMuted) {
        currentMuted = Boolean(nextMuted);
        cwm?.setMuted?.(currentMuted);
      },
      toggleViewMode() {
        const next = cwm?.toggleFpv?.();
        const mode = (next === 'first' || next === true) ? 'first' : 'third';
        onViewModeChange?.(mode);
        return mode;
      },
      setViewMode(nextMode) {
        const next = cwm?.toggleFpv?.(nextMode === 'first');
        const mode = (next === 'first' || next === true) ? 'first' : 'third';
        onViewModeChange?.(mode);
        return mode;
      },
      setSelfieFraming(on) {
        return Boolean(cwm?.setSelfieFraming?.(Boolean(on)));
      },
      setLightingPreset(presetId) {
        if (typeof cwm?.setLightingMood === 'function') {
          cwm.setLightingMood(presetId === 'alpenglow' ? 'alpenglow' : 'morning');
        } else {
          cwm?.setSolarHour?.(presetId === 'alpenglow' ? 17.65 : 7.45);
        }
      },
      setLoadoutProfile(nextSnap) {
        return applyLoadoutInPlace(storage?.loadProfile?.() || activeProfileRef, nextSnap);
      },
      runLensAction(actionId) {
        if (!cwm) return false;
        switch (actionId) {
          case 'chapters': return cwm.runHudCommand?.('expedition-nav');
          case 'journal': return cwm.runHudCommand?.('ascent-open-journal');
          case 'gaze': return cwm.runHudCommand?.('toggle-gaze');
          case 'tools': return cwm.runHudCommand?.('tools');
          case 'map': return cwm.runHudCommand?.('route-map');
          default: return false;
        }
      },
      closeInnerModal() {
        return Boolean(cwm?.closeInnerModal?.());
      },
      captureRawLiveFrame() {
        return cwm?.captureLiveFrame?.() || null;
      },
      getCameraPose() {
        return cwm?.getCameraPose?.() || null;
      },
      setCameraPose(fv) {
        const act = resolveTargetActFromFieldVisit(fv);
        if (act && cwm?.jumpToAct) {
          if (cwm.jumpToAct(act)) actJumpApplied = true;
        }
      },
      getCurrentMeta() {
        return {
          stageLabel: liveStageName,
          elevationLabel: `${Math.round(liveAltM).toLocaleString('en-US')} m`,
          elevationM: Math.round(liveAltM),
        };
      },
      destroy() {
        cwm?.save?.();
        scope.dispose();
        host.remove();
      },
    };
  },
});
