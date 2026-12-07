import { icon } from '../design-system/icons.mjs';
import { createDisposableScope } from '../core/disposable.mjs';

/**
 * Slimmed 48px Frameless Floating Bottom Tab Bar with Physical Spring Glider.
 */
export function mountTabBar(host, { activeTab = 'story', onSelectTab } = {}) {
  const scope = createDisposableScope();
  const nav = document.createElement('nav');
  nav.className = 'ml-tabbar v3-tabbar';
  nav.setAttribute('data-v3-liquid-pill', '');
  nav.setAttribute('aria-label', '主导航');

  const tabs = [
    { id: 'story', label: '探索', glyph: 'story' },
    { id: 'world', label: '地球', glyph: 'globe' },
    { id: 'profile', label: '我的', glyph: 'user' },
  ];

  const indexOfTab = (id) => Math.max(0, tabs.findIndex((t) => t.id === id));
  nav.style.setProperty('--active-idx', String(indexOfTab(activeTab)));

  nav.innerHTML = `
    <span class="ml-tabbar-glider" aria-hidden="true"></span>
    ${tabs.map((t) => `
      <button type="button" class="ml-tabbar-btn" data-tab="${t.id}" ${t.id === activeTab ? 'aria-current="page"' : ''}>
        ${icon(t.glyph, 17)}
        <span>${t.label}</span>
      </button>
    `).join('')}
  `;

  scope.listen(nav, 'click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    onSelectTab?.(btn.dataset.tab);
  });

  host.append(nav);

  return {
    setActive(tabId) {
      nav.style.setProperty('--active-idx', String(indexOfTab(tabId)));
      for (const btn of nav.querySelectorAll('[data-tab]')) {
        if (btn.dataset.tab === tabId) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      }
    },
    setVisible(visible) {
      nav.classList.toggle('is-hidden', !visible);
    },
    setSheetOccluded(occluded) {
      nav.classList.toggle('is-sheet-occluded', Boolean(occluded));
    },
    destroy() {
      scope.dispose();
      nav.remove();
    },
  };
}
