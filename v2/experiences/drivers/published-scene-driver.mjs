import { createDisposableScope } from '../../core/disposable.mjs';
import { isSameOriginUrl } from '../../core/asset-origins.mjs';
import { publishedSceneURL } from '../../destinations/scene-integrations.mjs';
import { defineExperienceDriver } from '../../registries/gameplay-registry.mjs';

const walkingKeys = new Map([
  ['KeyW', [1, 0]], ['ArrowUp', [1, 0]], ['KeyS', [-1, 0]], ['ArrowDown', [-1, 0]],
  ['KeyD', [0, 1]], ['ArrowRight', [0, 1]], ['KeyA', [0, -1]], ['ArrowLeft', [0, -1]],
  ['KeyE', [0, 0, 1]], ['KeyQ', [0, 0, -1]], ['ShiftLeft', [0, 0, 0, true]], ['ShiftRight', [0, 0, 0, true]],
]);

export const publishedSceneDriver = defineExperienceDriver({
  id: 'published-scene',
  kind: 'roam',
  title: '三维实地漫游',
  supportsGuidedCruise: true,
  supportsViewToggle: true,

  async mount(container, context) {
    const { experience, signal, onReady, onUserActivity, onGuidedStateChange, onViewModeChange, onRequestExit } = context;
    const scope = createDisposableScope();
    const frame = document.createElement('iframe');
    frame.title = experience.title;
    frame.style.cssText = 'width:100%;height:100%;border:0;display:block;visibility:hidden';
    frame.allow = 'autoplay; fullscreen';
    const dive = experience.librarySceneId === 'tabuhan';
    const url = publishedSceneURL(experience);
    const sameOrigin = isSameOriginUrl(url);

    let guided = false;
    let firstPerson = true;
    let paused = false;
    let stick = [0, 0];
    const pressed = new Set();
    const safeDoc = () => {
      if (!sameOrigin) return null;
      try { return frame.contentDocument || null; } catch { return null; }
    };
    const safeWin = () => {
      if (!sameOrigin) return null;
      try { return frame.contentWindow || null; } catch { return null; }
    };
    const viewer = () => {
      try { return safeWin()?.sceneViewer || null; } catch { return null; }
    };
    const reefControl = () => {
      try { return safeWin()?.reefControl || null; } catch { return null; }
    };
    const nativeButton = (id) => {
      try { return safeDoc()?.getElementById(id) || null; } catch { return null; }
    };

    function syncMovement() {
      let [forward, side] = stick;
      let vertical = 0;
      let fast = false;
      for (const code of pressed) {
        const axis = walkingKeys.get(code);
        forward += axis[0];
        side += axis[1];
        vertical += axis[2] || 0;
        fast ||= Boolean(axis[3]);
      }
      viewer()?.setMove?.({ forward, side, vertical, fast });
    }

    function clearMovement() {
      pressed.clear();
      stick = [0, 0];
      syncMovement();
    }

    function keyInput(event) {
      if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (event.code === 'Escape' && event.type === 'keydown' && event.currentTarget !== window) {
        onRequestExit?.();
        return;
      }
      if (!walkingKeys.has(event.code) || paused || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.type === 'keydown') pressed.add(event.code);
      else pressed.delete(event.code);
      if (dive) {
        safeWin()?.dispatchEvent(new KeyboardEvent(event.type, { code: event.code, key: event.key }));
      } else {
        syncMovement();
      }
      event.preventDefault();
      onUserActivity?.();
    }

    scope.listen(window, 'keydown', keyInput, { capture: true });
    scope.listen(window, 'keyup', keyInput, { capture: true });
    scope.listen(window, 'blur', clearMovement);
    scope.listen(frame, 'load', () => {
      const doc = safeDoc();
      if (!doc) return;
      for (const type of ['pointerdown', 'pointermove', 'wheel']) {
        scope.listen(doc, type, onUserActivity, { passive: true });
      }
      if (!dive) {
        scope.listen(doc, 'keydown', event => {
          if (event.code === 'Escape') onRequestExit?.();
        });
      }
    });

    const startup = new Promise((resolve, reject) => {
      const finish = (error) => {
        clearInterval(poll);
        clearTimeout(deadline);
        if (error) reject(error);
        else resolve();
      };
      const poll = setInterval(() => {
        const state = viewer()?.state?.();
        if (state?.error) finish(Error(state.error));
        else if (state?.ready || (dive && safeWin()?.reefStatus?.()?.frameCount > 4)) finish();
      }, 80);
      const deadline = setTimeout(() => finish(Error('3D scene did not reach a first frame')), 15000);
      scope.add(() => finish(new DOMException('Scene was closed', 'AbortError')));
      if (!sameOrigin) {
        scope.listen(frame, 'load', () => {
          scope.timeout(() => finish(), 900);
        }, { once: true });
      }
      scope.listen(window, 'message', (event) => {
        if (event.source !== frame.contentWindow || event.data?.type !== 'mocklifeEarth') return;
        if (sameOrigin && event.origin !== location.origin) return;
        if (dive && event.data.event === 'reef-ready') finish();
        if (!dive && event.data.event === 'scene-ready') finish();
      });
    });
    scope.listen(signal, 'abort', () => scope.dispose(), { once: true });
    scope.add(() => frame.remove());
    frame.src = url;
    container.append(frame);
    try {
      await startup;
      frame.style.visibility = 'visible';
      onReady?.();
    } catch (error) {
      scope.dispose();
      throw error;
    }

    const telemetry = setInterval(() => {
      const state = dive ? safeWin()?.reefStatus?.() : viewer()?.state?.();
      const routePlaying = Boolean(dive ? state?.route : state?.route?.playing);
      if (guided !== routePlaying) {
        guided = routePlaying;
        onGuidedStateChange?.(guided);
      }
      const nextFirstPerson = dive ? state?.first !== false : !state?.avatar?.active;
      if (firstPerson !== nextFirstPerson) {
        firstPerson = nextFirstPerson;
        onViewModeChange?.(firstPerson ? 'first' : 'third');
      }
      context.onTelemetry?.({
        stageLabel: experience.title,
        progressRatio: state?.route?.progress || 0,
        elevationM: experience.elevationM ?? null,
      });
    }, 160);
    scope.add(() => clearInterval(telemetry));

    function setPaused(next) {
      paused = next;
      if (paused) clearMovement();
      (dive ? reefControl() : viewer())?.setPaused?.(paused);
    }

    return {
      pause: () => setPaused(true),
      resume: () => setPaused(false),
      resetPose: () => (dive ? reefControl() : viewer())?.resetPose?.(),
      toggleGuided() {
        if (dive) nativeButton('route')?.click();
        else viewer()?.setGuide?.(!guided);
      },
      setJoystickVector(side, forward, fast) {
        if (paused || dive) return;
        stick = [-forward, side];
        syncMovement();
      },
      toggleViewMode() {
        if (dive) nativeButton('view')?.click();
        else if (!viewer()?.setAvatar?.(firstPerson)) return null;
        firstPerson = !firstPerson;
        return firstPerson ? 'first' : 'third';
      },
      async captureRawLiveFrame() {
        const blob = await viewer()?.captureFrame?.();
        if (!blob) return null;
        const bitmap = await createImageBitmap(blob);
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext('2d').drawImage(bitmap, 0, 0);
        bitmap.close();
        return { canvas };
      },
      destroy: () => scope.dispose(),
    };
  },
});
