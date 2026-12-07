import { createDisposableScope } from '../core/disposable.mjs';

/**
 * Multi-Detent Spatial Bottom Sheet (`peek` | `half` | `full`).
 * Mimics Apple Maps / Flighty fluid physics on touch & pointer devices,
 * while automatically adapting to a persistent docked glass island on wide desktop viewports.
 */
const DETENT_RATIOS = Object.freeze({
  peek: 0.74, // 74% translated down -> ~26% visible above bottom safe area
  half: 0.34, // 34% translated down -> ~66% visible: frames 3D Earth above while keeping Place CTA clear of TabBar
  full: 0.0,  // 0% translated down  -> full height below top World HUD bar
});

const ORDER = ['peek', 'half', 'full'];

export function mountSpatialSheet(host, {
  initialDetent = 'half',
  onDetentChange,
  ariaLabel = '探索面板',
  polarity = 'cinema',
} = {}) {
  const scope = createDisposableScope();
  const sheet = document.createElement('section');
  sheet.className = 'ml-spatial-sheet v3-adaptive-sheet';
  sheet.dataset.polarity = polarity === 'paper' ? 'paper' : 'cinema';
  sheet.setAttribute('aria-label', ariaLabel);

  const grabber = document.createElement('div');
  grabber.className = 'ml-sheet-grabber';
  grabber.setAttribute('role', 'button');
  grabber.tabIndex = 0;
  grabber.setAttribute('aria-label', '切换抽屉展开高度');
  grabber.innerHTML = '<span class="ml-sheet-grabber-bar" aria-hidden="true"></span>';

  const headerSlot = document.createElement('header');
  headerSlot.className = 'ml-sheet-header';

  const bodySlot = document.createElement('div');
  bodySlot.className = 'ml-sheet-body';

  sheet.append(grabber, headerSlot, bodySlot);
  host.append(sheet);

  let detent = ORDER.includes(initialDetent) ? initialDetent : 'half';
  let sheetHeight = 680;
  let dragState = null;
  let suppressClickUntil = 0;

  scope.listen(sheet, 'click', (event) => {
    if (performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, { capture: true });

  function isDesktopDocked() {
    return window.innerWidth >= 820;
  }

  function translateYForDetent(targetDetent) {
    if (isDesktopDocked()) return 0;
    if (targetDetent === 'peek') {
      // Reserve 62px for floating TabBar + 42px Search + 32px grabber & breathing room = 136px
      const peekVisiblePx = 136;
      return Math.max(0, Math.round(sheetHeight - peekVisiblePx));
    }
    const ratio = DETENT_RATIOS[targetDetent] ?? DETENT_RATIOS.half;
    return Math.round(sheetHeight * ratio);
  }

  function updateDragProgress(currentY) {
    const minY = translateYForDetent('full');
    const maxY = Math.max(minY + 1, translateYForDetent('peek'));
    const progress = Math.max(0, Math.min(1, 1 - (currentY - minY) / (maxY - minY)));
    sheet.style.setProperty('--v3-sheet-progress', progress.toFixed(3));
  }

  function projectDetent(baseY, deltaY, velocityY) {
    const projectedY = baseY + deltaY + velocityY * 180;
    let closest = 'half';
    let bestDist = Infinity;
    for (const candidate of ORDER) {
      const dist = Math.abs(projectedY - translateYForDetent(candidate));
      if (dist < bestDist) {
        bestDist = dist;
        closest = candidate;
      }
    }
    return closest;
  }

  function applyDetent(nextDetent, { notify = true } = {}) {
    if (!ORDER.includes(nextDetent)) return;
    const changed = detent !== nextDetent;
    detent = nextDetent;
    sheet.dataset.detent = detent;
    sheet.classList.remove('is-dragging');
    const docked = isDesktopDocked();
    const y = translateYForDetent(detent);
    sheet.style.transform = docked ? '' : `translate3d(0, ${y}px, 0)`;
    updateDragProgress(docked ? 0 : y);
    bodySlot.style.paddingBottom = docked ? '24px' : `${y + 84}px`;
    if (changed && notify) onDetentChange?.(detent);
  }

  function measure() {
    sheetHeight = Math.max(320, sheet.getBoundingClientRect().height || window.innerHeight * 0.94);
    applyDetent(detent, { notify: false });
  }

  // Drag physics on grabber & header
  function beginDrag(event) {
    if (isDesktopDocked()) return;
    if (event.target.closest('input, button:not(.ml-sheet-grabber), select, a')) return;
    dragState = {
      pointerId: event.pointerId,
      startY: event.clientY,
      baseY: translateYForDetent(detent),
      lastY: event.clientY,
      lastTime: performance.now(),
      velocityY: 0,
      moved: false,
    };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch {}
  }

  function moveDrag(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    const dy = event.clientY - dragState.startY;
    if (!dragState.moved && Math.abs(dy) < 5) return;
    dragState.moved = true;
    sheet.classList.add('is-dragging');

    const now = performance.now();
    const dt = Math.max(4, now - dragState.lastTime);
    dragState.velocityY = (event.clientY - dragState.lastY) / dt;
    dragState.lastY = event.clientY;
    dragState.lastTime = now;

    const minY = translateYForDetent('full');
    const maxY = translateYForDetent('peek') + 28;
    const currentY = Math.max(minY, Math.min(maxY, dragState.baseY + dy));
    sheet.style.transform = `translate3d(0, ${currentY}px, 0)`;
    updateDragProgress(currentY);
  }

  let suppressGrabberClickUntil = 0;

  function endDrag(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    const state = dragState;
    dragState = null;
    if (!state.moved) {
      // Tap on grabber cycles peek -> half -> full -> peek
      if (event.currentTarget === grabber) {
        suppressGrabberClickUntil = performance.now() + 320;
        const next = detent === 'peek' ? 'half' : detent === 'half' ? 'full' : 'peek';
        applyDetent(next);
      }
      return;
    }

    const endY = event.type === 'pointercancel' ? state.lastY : event.clientY;
    suppressClickUntil = performance.now() + 220;
    applyDetent(projectDetent(state.baseY, endY - state.startY, state.velocityY));
  }

  for (const el of [grabber, headerSlot]) {
    scope.listen(el, 'pointerdown', beginDrag);
    scope.listen(el, 'pointermove', moveDrag);
    scope.listen(el, 'pointerup', endDrag);
    scope.listen(el, 'pointercancel', endDrag);
  }
  scope.listen(grabber, 'click', () => {
    if (isDesktopDocked() || performance.now() < suppressGrabberClickUntil) return;
    const next = detent === 'peek' ? 'half' : detent === 'half' ? 'full' : 'peek';
    applyDetent(next);
  });

  // Native Maps-style rubber-band drag on bodySlot:
  // - From `peek`: dragging UP or DOWN anywhere on the visible card smoothly expands/collapses the sheet
  // - From `half` / `full`: when scrolled to top, dragging DOWN collapses, and dragging UP on non-scrollable / hero surface expands to `full`
  let bodyPullState = null;
  scope.listen(bodySlot, 'pointerdown', (event) => {
    if (isDesktopDocked()) return;
    if (detent !== 'peek' && bodySlot.scrollTop > 2) return;
    if (detent === 'peek' ? event.target.closest('input, select') : event.target.closest('input, button, select, a, [data-place-map-host]')) return;
    const onHeroArea = Boolean(event.target.closest('.ml-detail-hero, .ml-detail-header'));
    const canScrollContent = bodySlot.scrollHeight > bodySlot.clientHeight + 8;
    bodyPullState = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      baseY: translateYForDetent(detent),
      lastY: event.clientY,
      lastTime: performance.now(),
      velocityY: 0,
      allowUpward: detent === 'peek' || (detent === 'half' && (onHeroArea || !canScrollContent)),
      engaged: false,
    };
  });
  scope.listen(window, 'pointermove', (event) => {
    if (!bodyPullState || event.pointerId !== bodyPullState.pointerId) return;
    const dx = event.clientX - bodyPullState.startX;
    const dy = event.clientY - bodyPullState.startY;
    if (!bodyPullState.engaged) {
      if (Math.abs(dx) > Math.abs(dy) + 4 || (detent !== 'peek' && bodySlot.scrollTop > 2)) {
        bodyPullState = null;
        return;
      }
      if (!bodyPullState.allowUpward && dy < -6) {
        bodyPullState = null;
        return;
      }
      if (Math.abs(dy) <= 7) return;
      bodyPullState.engaged = true;
      sheet.classList.add('is-dragging');
      try { bodySlot.setPointerCapture(event.pointerId); } catch {}
    }
    if (event.cancelable) event.preventDefault();
    const now = performance.now();
    const dt = Math.max(4, now - bodyPullState.lastTime);
    bodyPullState.velocityY = (event.clientY - bodyPullState.lastY) / dt;
    bodyPullState.lastY = event.clientY;
    bodyPullState.lastTime = now;
    const minY = translateYForDetent('full');
    const maxY = translateYForDetent('peek') + 28;
    const currentY = Math.max(minY, Math.min(maxY, bodyPullState.baseY + dy));
    sheet.style.transform = `translate3d(0, ${currentY}px, 0)`;
    updateDragProgress(currentY);
  }, { passive: false });
  const finishBodyPull = (event) => {
    if (!bodyPullState || event.pointerId !== bodyPullState.pointerId) return;
    const state = bodyPullState;
    bodyPullState = null;
    if (!state.engaged) return;
    suppressClickUntil = performance.now() + 220;
    const endY = event.type === 'pointercancel' ? state.lastY : event.clientY;
    applyDetent(projectDetent(state.baseY, endY - state.startY, state.velocityY));
  };
  scope.listen(window, 'pointerup', finishBodyPull);
  scope.listen(window, 'pointercancel', finishBodyPull);

  scope.listen(grabber, 'keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const next = detent === 'peek' ? 'half' : detent === 'half' ? 'full' : 'peek';
      applyDetent(next);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const idx = Math.min(ORDER.length - 1, ORDER.indexOf(detent) + 1);
      applyDetent(ORDER[idx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const idx = Math.max(0, ORDER.indexOf(detent) - 1);
      applyDetent(ORDER[idx]);
    }
  });

  scope.listen(window, 'resize', measure);
  scope.raf(measure);

  return {
    element: sheet,
    headerSlot,
    bodySlot,
    getDetent: () => detent,
    setDetent: (next, opts) => applyDetent(next, opts),
    scrollToTop: () => { bodySlot.scrollTop = 0; },
    getObstacleRect: () => sheet.getBoundingClientRect(),
    destroy: () => {
      scope.dispose();
      sheet.remove();
    },
  };
}
