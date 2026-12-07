import { createDisposableScope } from '../../core/disposable.mjs';
import { getSharpPosterURL } from '../../core/photo-space-assets.mjs';
import { createSharpStageManager } from '../../core/sharp-stage.mjs';
import { defineExperienceDriver } from '../../registries/gameplay-registry.mjs';

export const sharpPhotoDriver = defineExperienceDriver({
  id: 'sharp-photo',
  kind: 'roam',
  title: '立体照片',

  async mount(container, { place, experience, signal, onReady, onUserActivity }) {
    const scope = createDisposableScope();
    const stage = document.createElement('div');
    stage.className = 'ml-sharp-photo';
    stage.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;background:#0a0c0f';
    const poster = document.createElement('img');
    poster.dataset.sharpPoster = '';
    poster.alt = place.hero.alt;
    poster.draggable = false;
    poster.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover';
    poster.style.objectPosition = place.hero.position;
    poster.src = new URL(getSharpPosterURL(experience.asset), location.href).href;
    const visual = document.createElement('div');
    visual.className = 'v3-spatial-photo-host';
    visual.dataset.spatialPhotoHost = '';
    stage.append(poster, visual);
    container.append(stage);
    scope.add(() => stage.remove());

    const manager = createSharpStageManager();
    scope.add(() => manager.destroy());
    scope.listen(signal, 'abort', () => scope.dispose(), { once: true });
    let drag = null;
    let visible = false;
    let paused = false;
    const ready = () => {
      if (visible || scope.disposed) return;
      visible = true;
      onReady?.();
    };
    const deadline = scope.timeout(ready, 12000);
    const showStage = () => {
      clearTimeout(deadline);
      ready();
    };
    scope.listen(poster, 'load', showStage, { once: true });
    if (poster.complete && poster.naturalWidth > 0) showStage();
    scope.listen(stage, 'pointerdown', event => {
      if (paused || drag || event.button !== 0) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      stage.setPointerCapture(event.pointerId);
      onUserActivity?.();
    });
    scope.listen(stage, 'pointermove', event => {
      if (!drag || drag.id !== event.pointerId || paused) return;
      manager.nudgeOrbit(event.clientX - drag.x, event.clientY - drag.y, stage.clientWidth);
      drag.x = event.clientX;
      drag.y = event.clientY;
      onUserActivity?.();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      scope.listen(stage, type, event => {
        if (drag?.id !== event.pointerId) return;
        drag = null;
        manager.endOrbit();
      });
    }
    manager.focusSlide(stage, {
      storyId: experience.id, asset: experience.asset,
      onReady: showStage,
      onError: showStage,
    });
    return {
      pause() { paused = true; drag = null; },
      resume() { paused = false; },
      resetPose() { manager.resetOrbit(); },
      destroy: () => scope.dispose(),
    };
  },
});
