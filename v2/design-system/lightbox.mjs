import { icon, esc } from './icons.mjs';
import { createDisposableScope } from '../core/disposable.mjs';

let activeToastEl = null;
let activeToastTimer = 0;

export function showToast(message, optionsOrDuration = 2600) {
  if (!message || typeof document === 'undefined') return;
  const opts = typeof optionsOrDuration === 'number'
    ? { durationMs: optionsOrDuration }
    : (optionsOrDuration || {});
  const durationMs = Number.isFinite(opts.durationMs) ? opts.durationMs : 2600;
  const actionLabel = opts.actionLabel || '';
  const onAction = typeof opts.onAction === 'function' ? opts.onAction : null;

  clearTimeout(activeToastTimer);
  activeToastEl?.remove();
  const isNeutral = /移除|删除|取消|静音|收起|移出/.test(String(message));
  const el = document.createElement('div');
  el.className = `ml-toast${actionLabel && onAction ? ' has-action' : ''}`;
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.innerHTML = `
    ${isNeutral ? '<span class="ml-toast-dot" aria-hidden="true"></span>' : icon('sparkles', 15)}
    <span class="ml-toast-text">${esc(message)}</span>
    ${actionLabel && onAction ? `<button type="button" class="ml-toast-action" data-toast-action>${esc(actionLabel)}</button>` : ''}
  `;
  if (actionLabel && onAction) {
    el.querySelector('[data-toast-action]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      clearTimeout(activeToastTimer);
      el.remove();
      if (activeToastEl === el) activeToastEl = null;
      onAction();
    }, { once: true });
  }
  document.body.append(el);
  activeToastEl = el;
  activeToastTimer = setTimeout(() => {
    el.classList.add('is-leaving');
    setTimeout(() => {
      el.remove();
      if (activeToastEl === el) activeToastEl = null;
    }, 180);
  }, durationMs);
}

export function openPhotoLightbox({ src, alt = '', caption = '', credit = '', sourceUrl = '' } = {}) {
  if (!src || typeof document === 'undefined') return null;
  const scope = createDisposableScope();
  const previousFocus = document.activeElement;

  const root = document.createElement('div');
  root.className = 'ml-lightbox';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', alt || caption || '查看完整影像');

  const sourceLink = sourceUrl
    ? ` · <a href="${esc(sourceUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:2px"><span>查看出处</span>${icon('arrowUpRight', 12)}</a>`
    : '';
  const creditHtml = credit ? `<div style="margin-top:4px;color:var(--ml-ink-secondary);font-size:12px">${esc(credit)}${sourceLink}</div>` : '';

  root.innerHTML = `
    <div class="ml-lightbox-top">
      <button type="button" class="ml-icon-pill is-circle" data-close aria-label="关闭影像">${icon('close', 20)}</button>
    </div>
    <div class="ml-lightbox-stage">
      <img src="${esc(src)}" alt="${esc(alt || caption)}" decoding="async">
    </div>
    <div class="ml-lightbox-caption">
      <div>${esc(caption || alt)}</div>
      ${creditHtml}
    </div>
  `;

  function close() {
    scope.dispose();
    root.remove();
    previousFocus?.focus?.({ preventScroll: true });
  }

  scope.listen(root, 'click', (e) => {
    if (e.target.closest('[data-close]') || e.target.classList.contains('ml-lightbox-stage')) {
      close();
    }
  });
  scope.listen(window, 'keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    }
  }, { capture: true });

  document.body.append(root);
  root.querySelector('[data-close]')?.focus({ preventScroll: true });
  return { close };
}
