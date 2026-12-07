import { createDisposableScope } from '../../core/disposable.mjs';
import { defineExperienceDriver } from '../../registries/gameplay-registry.mjs';
import { captureRawLiveFrame } from '../../core/canvas-capture.mjs';

const LANDMARK_VISTA_LABELS = Object.freeze({
  rome: '俯瞰竞技场',
  berlin: '回望门廊正立面',
  osaka: '仰看五重塔',
  petra: '回到神殿前庭',
});

/**
 * Zero-Reload Promoted Stream Driver.
 * Attaches the full Viewfinder Roam HUD onto an ALREADY-LIVE Explore 3D iframe
 * WITHOUT moving or reloading the iframe in the DOM (0ms enter, 0ms exit).
 */
export function createPromotedStreamDriver(promoted) {
  const engine = promoted?.recipe?.engine || 'landmark';
  const isReef = engine === 'tabuhan-reef';
  const siteKey = promoted?.recipe?.siteKey || 'rome';

  return defineExperienceDriver({
    id: isReef ? 'tabuhan-dive' : 'landmark-roam',
    kind: isReef ? 'expedition' : 'roam',
    title: isReef ? 'Tabuhan 珊瑚礁 · 实时潜游' : '世界遗产三维实景漫游',
    supportsGuidedCruise: true,
    supportsViewToggle: true,
    isPromotedStream: true,

    async mount(_container, context) {
      const scope = createDisposableScope();
      const {
        experience,
        place,
        onReady,
        onTelemetry,
        onGuidedStateChange,
        onUserActivity,
        onDiscoveryProgress,
        onDiscoveryComplete,
      } = context;

      const frame = promoted?.frame || null;
      const vistaLabel = isReef
        ? '回到礁脊起潜位'
        : (experience?.vistaLabel || LANDMARK_VISTA_LABELS[siteKey] || '回起点视角');

      let isGuiding = false;
      const activeWalkCodes = new Set();

      function getWin() {
        try { return frame?.contentWindow || null; } catch { return null; }
      }
      function getDoc() {
        try { return frame?.contentDocument || null; } catch { return null; }
      }

      function setWalkKey(code, active) {
        const win = getWin();
        if (!win) return;
        try {
          if (active && !activeWalkCodes.has(code)) {
            activeWalkCodes.add(code);
            win.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
            if (isGuiding) {
              isGuiding = false;
              onGuidedStateChange?.(false);
            }
          } else if (!active && activeWalkCodes.has(code)) {
            activeWalkCodes.delete(code);
            win.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
          }
        } catch {}
      }

      function clearWalkKeys() {
        for (const code of [...activeWalkCodes]) {
          setWalkKey(code, false);
        }
        const win = getWin();
        try {
          win?.webPreviewControl?.setAnalogMove?.(0, 0);
          win?.tabuhanControl?.setAnalogMove?.(0, 0);
        } catch {}
      }

      // Bridge pointer activity & lower-stage tap-to-walk from the already-live iframe into ExperienceShell
      const doc = getDoc();
      if (doc) {
        let tapStart = null;
        scope.listen(doc, 'pointerdown', (e) => {
          onUserActivity?.();
          if (e.isPrimary && !e.target?.closest?.('button, a, input, [data-anchor-pin], .lm-sun-bar')) {
            tapStart = { x: e.clientX, y: e.clientY, t: Date.now() };
          } else {
            tapStart = null;
          }
        }, { passive: true });
        scope.listen(doc, 'pointermove', (e) => {
          onUserActivity?.();
          if (tapStart && Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) >= 8) {
            tapStart = null;
          }
        }, { passive: true });
        scope.listen(doc, 'pointerup', (e) => {
          if (!tapStart) return;
          const dt = Date.now() - tapStart.t;
          const dist = Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y);
          tapStart = null;
          if (dist < 8 && dt < 280) {
            const h = Math.max(1, doc.documentElement?.clientHeight || window.innerHeight || 800);
            window.postMessage({
              type: 'ml-iframe-tap',
              clientX: e.clientX,
              clientY: e.clientY,
              yRatio: e.clientY / h,
            }, location.origin);
          }
        }, { passive: true });
        scope.listen(doc, 'wheel', () => onUserActivity?.(), { passive: true });
      }

      // Forward desktop WASD / Arrow keys directly into the promoted 3D iframe
      const WALK_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
      scope.listen(window, 'keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (document.querySelector('.ml-modal-backdrop') || ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
        if (WALK_KEYS.has(e.code)) {
          e.preventDefault();
          setWalkKey(e.code, true);
        }
      });
      scope.listen(window, 'keyup', (e) => {
        if (WALK_KEYS.has(e.code)) {
          setWalkKey(e.code, false);
        }
      });

      if (!isReef) {
        scope.listen(window, 'message', (ev) => {
          const d = ev?.data;
          if (!d || typeof d !== 'object' || d.type !== 'ml-landmark-discovery') return;
          if (d.site && d.site !== siteKey) return;
          onDiscoveryProgress?.({
            discoveredIds: Array.isArray(d.discoveredIds) ? d.discoveredIds : [],
            total: Number(d.total) || 0,
            completed: Boolean(d.completed),
          });
          if (d.completed && d.isNew) {
            onDiscoveryComplete?.({ label: `${place?.shortName || '实景'} · 已集齐全部 ${d.total} 处共在机位` });
          }
        });
      }

      // Lightweight telemetry sync
      const pollTelemetry = () => {
        try {
          const win = getWin();
          const fdoc = getDoc();
          if (isReef) {
            const rs = win?.reefStatus?.();
            const depthNum = Number.isFinite(rs?.depth) ? -Math.abs(rs.depth) : -8.5;
            const depthLabel = `水深 ${depthNum.toFixed(1)} m`;
            if (typeof rs?.route === 'boolean' && rs.route !== isGuiding) {
              isGuiding = rs.route;
              onGuidedStateChange?.(isGuiding);
            }
            onTelemetry?.({
              stageLabel: 'Tabuhan 珊瑚礁 · 实时潜游',
              elevationLabel: depthLabel,
              elevationM: depthNum,
              vistaLabel,
            });
          } else {
            const playBtn = fdoc?.getElementById('play');
            const progressEl = fdoc?.getElementById('progress');
            if (playBtn) {
              const nowPlaying = playBtn.getAttribute('aria-pressed') === 'true';
              if (nowPlaying !== isGuiding) {
                isGuiding = nowPlaying;
                onGuidedStateChange?.(isGuiding);
              }
            }
            onTelemetry?.({
              stageLabel: (fdoc?.getElementById('location-subtitle')?.textContent || promoted?.recipe?.displayTitle || place?.shortName || '实景漫游区').replace(/[。．.]+\s*$/, ''),
              elevationLabel: place?.elevationLabel || '',
              elevationM: experience?.elevationM ?? null,
              vistaLabel,
              progressRatio: Number(progressEl?.value || 0),
            });
          }
        } catch {}
      };

      pollTelemetry();
      const pollId = setInterval(pollTelemetry, 450);
      scope.add(() => clearInterval(pollId));

      // Instant 0ms readiness! The live 3D iframe is ALREADY painted at 60fps.
      const fireReady = () => onReady?.({ promotedStream: true });
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(fireReady);
      } else {
        setTimeout(fireReady, 0);
      }

      return {
        isPromotedStream: true,
        async captureRawLiveFrame() {
          if (!frame) return null;
          const canvas = await captureRawLiveFrame(frame.parentElement || frame);
          if (!canvas) return null;
          const pose = this.getCameraPose?.() || null;
          return { canvas, pose };
        },
        pause() {
          clearWalkKeys();
          const win = getWin();
          try {
            if (isReef) {
              win?.tabuhanControl?.setPaused?.(true);
            } else {
              win?.webPreviewControl?.setModalHidden?.(true);
              if (isGuiding) getDoc()?.getElementById('play')?.click();
            }
          } catch {}
        },
        resume() {
          const win = getWin();
          try {
            if (isReef) {
              win?.tabuhanControl?.setPaused?.(false);
            } else {
              win?.webPreviewControl?.setModalHidden?.(false);
            }
            win?.focus?.();
          } catch {}
        },
        setMuted() {},
        toggleGuided() {
          clearWalkKeys();
          try {
            if (isReef) {
              isGuiding = Boolean(getWin()?.tabuhanControl?.toggleRoute?.());
              onGuidedStateChange?.(isGuiding);
              return isGuiding;
            }
            const playBtn = getDoc()?.getElementById('play');
            if (playBtn && !playBtn.disabled) {
              playBtn.click();
              isGuiding = playBtn.getAttribute('aria-pressed') === 'true';
              onGuidedStateChange?.(isGuiding);
            }
          } catch {}
          return isGuiding;
        },
        resetPose() {
          clearWalkKeys();
          try {
            if (isReef) {
              getWin()?.tabuhanControl?.reset?.();
            } else {
              getDoc()?.getElementById('reset')?.click();
            }
          } catch {}
        },
        setJoystickVector(vx, vy) {
          const win = getWin();
          if (isReef) {
            if (Math.hypot(vx, vy) > 0.05 && isGuiding) {
              isGuiding = false;
              onGuidedStateChange?.(false);
            }
            try { win?.tabuhanControl?.setAnalogMove?.(vx, vy); } catch {}
            return;
          }
          if (win?.webPreviewControl?.setAnalogMove) {
            if (Math.hypot(vx, vy) > 0.05 && isGuiding) {
              isGuiding = false;
              onGuidedStateChange?.(false);
            }
            win.webPreviewControl.setAnalogMove(vx, vy);
            return;
          }
          setWalkKey('KeyW', vy > 0.28);
          setWalkKey('KeyS', vy < -0.28);
          setWalkKey('KeyD', vx > 0.32);
          setWalkKey('KeyA', vx < -0.32);
        },
        getCameraPose() {
          try {
            if (isReef) return { chapter: 'reef' };
            const pose = getWin()?.webPreviewControl?.getCameraPose?.();
            return pose ? { siteKey, ...pose } : null;
          } catch {
            return null;
          }
        },
        setCameraPose(pose) {
          try {
            if (!isReef) getWin()?.webPreviewControl?.setCameraPose?.(pose);
          } catch {}
        },
        getViewMode() {
          try {
            if (isReef) return getWin()?.tabuhanControl?.getMode?.()?.first ? 'first' : 'third';
            return getWin()?.webPreviewControl?.getViewMode?.() || 'first';
          } catch {
            return 'first';
          }
        },
        setViewMode(nextMode) {
          try {
            if (isReef) return getWin()?.tabuhanControl?.setViewMode?.(nextMode) || 'first';
            return getWin()?.webPreviewControl?.setViewMode?.(nextMode) || 'first';
          } catch {
            return 'first';
          }
        },
        toggleViewMode() {
          try {
            if (isReef) return getWin()?.tabuhanControl?.toggleView?.() || 'first';
            return getWin()?.webPreviewControl?.toggleViewMode?.() || 'first';
          } catch {
            return 'first';
          }
        },
        setSelfieFraming(on) {
          try {
            if (isReef) return Boolean(getWin()?.tabuhanControl?.toggleSelfie?.(on));
            return Boolean(getWin()?.webPreviewControl?.setSelfieFraming?.(on));
          } catch {
            return false;
          }
        },
        getCurrentMeta() {
          return {
            stageLabel: isReef ? 'Tabuhan 珊瑚礁 · 实时潜游' : (experience?.title || place?.name || '实景漫步'),
            elevationLabel: isReef ? '水深 -8.5 m' : (place?.elevationLabel || ''),
            elevationM: isReef ? -8.5 : (experience?.elevationM ?? null),
          };
        },
        destroy() {
          clearWalkKeys();
          scope.dispose();
          // Critical: NEVER destroy or blank `frame` — demote back to Explore 3D stream at 0ms!
          try { promoted?.demote?.(); } catch {}
        },
      };
    },
  });
}
