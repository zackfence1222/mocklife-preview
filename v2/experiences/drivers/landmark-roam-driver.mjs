import { createDisposableScope } from '../../core/disposable.mjs';
import { defineExperienceDriver } from '../../registries/gameplay-registry.mjs';

/**
 * Scenic 3D Landmark Roam Driver (Rome Colosseum, Berlin Brandenburg Gate, Osaka Shitennoji, Petra Treasury).
 * Upgrades the raw `landmarks/viewer.js` experience into our seamless Dual-Mode Shell:
 * 1. Hides the clunky inner HTML D-pad (`↑ ← ↓ →`) and raw bottom bar inside the embedded scene;
 * 2. Exposes silky-smooth "轻导览漫游 (Guided Cruise)" + "自由摇杆接管 (Thumb Joystick / WASD)" directly to ExperienceShell!
 */
const LANDMARK_VISTA_LABELS = Object.freeze({
  rome: '俯瞰竞技场',
  berlin: '回望门廊正立面',
  osaka: '仰看五重塔',
  petra: '回到神殿前庭',
});

function createLandmarkAmbience(siteKey, initialMuted = false) {
  let ctx = null;
  let master = null;
  let source = null;
  let lfo = null;
  let muted = Boolean(initialMuted);
  let paused = false;
  let disposed = false;

  function syncGain() {
    if (!ctx || !master) return;
    const target = muted || paused || disposed ? 0 : (siteKey === 'petra' ? 0.026 : 0.022);
    try {
      master.gain.setTargetAtTime(target, ctx.currentTime, 0.18);
    } catch {
      master.gain.value = target;
    }
  }

  function unlock() {
    if (disposed || muted) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
        const sampleRate = ctx.sampleRate || 44100;
        const length = sampleRate * 8;
        const buffer = ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.9982 * b0 + white * 0.018;
          b1 = 0.991 * b1 + white * 0.022;
          b2 = 0.962 * b2 + white * 0.030;
          data[i] = (b0 + b1 + b2) * 0.28;
        }
        // Smooth seamless crossfade across loop seam so zero 3s click is ever heard
        const fadeN = Math.floor(sampleRate * 0.6);
        for (let i = 0; i < fadeN; i++) {
          const t = i / fadeN;
          data[i] = data[i] * t + data[length - fadeN + i] * (1 - t);
        }
        source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = siteKey === 'petra' ? 420 : siteKey === 'osaka' ? 480 : 440;
        filter.Q.value = 0.45;

        lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.14;
        lfoGain.gain.value = 95;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);

        master = ctx.createGain();
        master.gain.value = 0;
        source.connect(filter);
        filter.connect(master);
        master.connect(ctx.destination);
        source.start();
        lfo.start();
      } catch {
        return;
      }
    }
    if (ctx.state === 'suspended' && !paused) {
      ctx.resume().catch(() => {});
    }
    syncGain();
  }

  return {
    unlock,
    setMuted(next) {
      muted = Boolean(next);
      if (!muted) unlock();
      else syncGain();
    },
    setPaused(next) {
      paused = Boolean(next);
      syncGain();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      try { source?.stop(); } catch {}
      try { lfo?.stop(); } catch {}
      try { ctx?.close(); } catch {}
      ctx = null;
      master = null;
    },
  };
}

export const landmarkRoamDriver = defineExperienceDriver({
  id: 'landmark-roam',
  kind: 'roam',
  title: '世界遗产三维实景漫游',
  supportsGuidedCruise: true,
  supportsViewToggle: true,

  async mount(container, context) {
    const scope = createDisposableScope();
    const {
      experience,
      place,
      fieldVisit = null,
      muted = false,
      onReady,
      onTelemetry,
      onGuidedStateChange,
      onUserActivity,
      onLoadProgress,
      onDiscoveryNear,
      onDiscoveryProgress,
      onDiscoveryComplete,
    } = context;
    const siteKey = experience?.siteKey || 'rome';
    const hasCustomPose = Boolean(
      fieldVisit
      && (Number.isFinite(fieldVisit.index) || Number.isFinite(fieldVisit.yaw) || Number.isFinite(fieldVisit.zoomFactor)),
    );
    const vistaLabel = experience?.vistaLabel || LANDMARK_VISTA_LABELS[siteKey] || '回起点视角';
    const ambience = createLandmarkAmbience(siteKey, muted);
    scope.add(() => ambience.dispose());
    scope.listen(window, 'pointerdown', () => ambience.unlock(), { passive: true });

    const frame = document.createElement('iframe');
    frame.title = `${place?.name || '古迹'} · 三维实景`;
    frame.allow = 'autoplay; fullscreen';
    frame.style.cssText = 'width:100%;height:100%;border:0;display:block;background:#070f14;';

    let readyFired = false;
    let isGuiding = false;
    let dollyTriggered = false;
    const activeWalkCodes = new Set();

    function triggerEntryDolly() {
      if (dollyTriggered) return;
      dollyTriggered = true;
      try {
        frame.contentWindow?.webPreviewControl?.playEntryDolly?.();
        frame.contentWindow?.postMessage({ type: 'ml-entry-dolly', durationMs: 420 }, location.origin);
      } catch {}
    }

    function setWalkKey(code, active) {
      try {
        const win = frame.contentWindow;
        if (!win) return;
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
      try {
        frame.contentWindow?.webPreviewControl?.setAnalogMove?.(0, 0);
      } catch {}
    }

    function checkViewerReady() {
      try {
        const stats = frame.contentWindow?.webPreview;
        const progressEl = frame.contentDocument?.getElementById('progress');
        const playBtn = frame.contentDocument?.getElementById('play');
        if (stats?.ready && !readyFired) {
          readyFired = true;
          if (hasCustomPose) {
            try { frame.contentWindow?.webPreviewControl?.setCameraPose?.(fieldVisit); } catch {}
          } else {
            triggerEntryDolly();
          }
          onReady?.();
        }
        if (playBtn) {
          const nowPlaying = playBtn.getAttribute('aria-pressed') === 'true';
          if (nowPlaying !== isGuiding) {
            isGuiding = nowPlaying;
            onGuidedStateChange?.(isGuiding);
          }
        }
        if (stats?.ready && progressEl) {
          const pct = Math.round(Number(progressEl.value || 0) * 100);
          onTelemetry?.({
            stageLabel: (frame.contentDocument?.getElementById('location-subtitle')?.textContent || '实景漫游区').replace(/[。．.]+\s*$/, ''),
            elevationLabel: place?.elevationLabel || '',
            elevationM: experience?.elevationM ?? null,
            vistaLabel,
            progressRatio: Number(progressEl.value || 0),
            badges: [
              { label: '路线进度', value: `${pct}%` },
              { label: '模式', value: isGuiding ? '轻导览巡游中' : '自由漫步' },
            ],
          });
        }
      } catch {}
    }

    scope.listen(frame, 'load', () => {
      try {
        const doc = frame.contentDocument;
        if (doc) {
          // Clean away old inner chrome so only the pure 3D WebGL viewport shines through!
          const style = doc.createElement('style');
          style.textContent = `
            header, .touch-walk, section.controls, aside:not(.lm-story-card), #loading {
              opacity: 0 !important;
              visibility: hidden !important;
              pointer-events: none !important;
            }
            canvas#scene, canvas[data-pinoc-overlay] {
              position: fixed !important;
              inset: 0 !important;
              width: 100vw !important;
              height: 100dvh !important;
            }
          `;
          doc.head?.append(style);
          // Bridge iframe pointer/wheel/tap events so outer HUD never locks idle & lower-ground taps trigger Click-to-Walk
          let tapStart = null;
          doc.addEventListener('pointerdown', (e) => {
            ambience.unlock();
            onUserActivity?.();
            if (e.isPrimary && !e.target?.closest?.('button, a, input, [data-anchor-pin], .lm-sun-bar')) {
              tapStart = { x: e.clientX, y: e.clientY, t: Date.now() };
            } else {
              tapStart = null;
            }
          }, { passive: true });
          doc.addEventListener('pointermove', (e) => {
            onUserActivity?.();
            if (tapStart && Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) >= 8) {
              tapStart = null;
            }
          }, { passive: true });
          doc.addEventListener('pointerup', (e) => {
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
          doc.addEventListener('wheel', () => onUserActivity?.(), { passive: true });
        }
      } catch {}
    });

    const pollId = setInterval(checkViewerReady, 160);
    scope.add(() => clearInterval(pollId));

    // Forward outer window WASD / Arrow keys so desktop users can walk immediately without clicking inside the iframe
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

    onTelemetry?.({
      stageLabel: experience?.title || place?.shortName || '实景漫游区',
      elevationLabel: place?.elevationLabel || '',
      elevationM: experience?.elevationM ?? null,
      vistaLabel,
    });

    const rawEntryUrl = experience?.entryUrl || `./scene-visits/landmarks/index.html?scene=${encodeURIComponent(siteKey)}&embedded=1`;
    frame.src = rawEntryUrl.replace(/\/(?=\?|$)/, '/index.html');
    container.replaceChildren(frame);

    return {
      pause() {
        ambience.setPaused(true);
        clearWalkKeys();
        try { frame.contentWindow?.webPreviewControl?.setModalHidden?.(true); } catch {}
        if (isGuiding) {
          try { frame.contentDocument?.getElementById('play')?.click(); } catch {}
        }
      },
      resume() {
        ambience.setPaused(false);
        try { frame.contentWindow?.webPreviewControl?.setModalHidden?.(false); } catch {}
        try { frame.contentWindow?.focus(); } catch {}
      },
      setMuted(nextMuted) {
        ambience.setMuted(nextMuted);
      },
      toggleGuided() {
        ambience.unlock();
        try {
          clearWalkKeys();
          const playBtn = frame.contentDocument?.getElementById('play');
          if (playBtn && !playBtn.disabled) {
            playBtn.click();
            isGuiding = playBtn.getAttribute('aria-pressed') === 'true';
            onGuidedStateChange?.(isGuiding);
          }
        } catch {}
        return isGuiding;
      },
      resetPose() {
        ambience.unlock();
        clearWalkKeys();
        try { frame.contentDocument?.getElementById('reset')?.click(); } catch {}
      },
      setJoystickVector(vx, vy) {
        if (Math.hypot(vx, vy) > 0.05) ambience.unlock();
        const ctrl = frame.contentWindow?.webPreviewControl;
        if (ctrl?.setAnalogMove) {
          if (Math.hypot(vx, vy) > 0.05 && isGuiding) {
            isGuiding = false;
            onGuidedStateChange?.(false);
          }
          ctrl.setAnalogMove(vx, vy);
          return;
        }
        // Fallback: map normalized joystick (-1..1, -1..1) to WASD directional state
        setWalkKey('KeyW', vy > 0.28);
        setWalkKey('KeyS', vy < -0.28);
        setWalkKey('KeyD', vx > 0.32);
        setWalkKey('KeyA', vx < -0.32);
      },
      getCameraPose() {
        try {
          const pose = frame.contentWindow?.webPreviewControl?.getCameraPose?.();
          return pose ? { siteKey, ...pose } : null;
        } catch {
          return null;
        }
      },
      setCameraPose(pose) {
        try {
          frame.contentWindow?.webPreviewControl?.setCameraPose?.(pose);
        } catch {}
      },
      getViewMode() {
        try {
          return frame.contentWindow?.webPreviewControl?.getViewMode?.() || 'first';
        } catch {
          return 'first';
        }
      },
      setViewMode(nextMode) {
        try {
          return frame.contentWindow?.webPreviewControl?.setViewMode?.(nextMode) || 'first';
        } catch {
          return 'first';
        }
      },
      toggleViewMode() {
        try {
          return frame.contentWindow?.webPreviewControl?.toggleViewMode?.() || 'first';
        } catch {
          return 'first';
        }
      },
      setSelfieFraming(on) {
        try {
          return Boolean(frame.contentWindow?.webPreviewControl?.setSelfieFraming?.(on));
        } catch {
          return false;
        }
      },
      getCurrentMeta() {
        return {
          stageLabel: experience?.title || place?.name || '实景漫步',
          elevationLabel: place?.elevationLabel || '',
          elevationM: experience?.elevationM ?? null,
        };
      },
      destroy() {
        clearWalkKeys();
        scope.dispose();
        frame.src = 'about:blank';
        frame.remove();
      },
    };
  },
});
