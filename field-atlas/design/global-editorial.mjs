// The three persistent destinations share markup, hit geometry and selected state.
const destinations = [
  ['story', 'book-open', '故事'],
  ['globe', 'earth', '世界'],
  ['profile', 'user-round', '我的'],
];

export function mainTabBar(active) {
  const buttons = destinations.map(([id, icon, label]) => {
    const current = id === active ? ' aria-current="page"' : '';
    const source = new URL('../../assets/icons/'+icon+'.svg', import.meta.url).href;
    return `<button type="button" data-main-tab="${id}"${current}><span class="ge-tab-icon" style="--ge-icon:url('${source}')" aria-hidden="true"></span><span>${label}</span></button>`;
  }).join('');
  return `<nav class="bottom-nav ge-tabs" aria-label="主导航">${buttons}</nav>`;
}

// Single-camera film pages have one location, one still and one reference image.
export function arrangeDiptych(section, {anchorName, workTitle, caption}, icon) {
  if (workTitle) section.querySelector('.pa-section-title')?.remove();
  const actions = section.querySelector('.pa-comparison-actions');
  const location = section.querySelector('.pa-compare-location');
  if (location && actions) {
    location.innerHTML = icon('pin',17)+'<span>地图定位</span>';
    location.setAttribute('aria-label','在地图定位'+anchorName);
    actions.prepend(location);
  }
  const credit = actions?.querySelector('.pa-frame-credit');
  const official = actions?.querySelector(':scope > a');
  if (credit && official) credit.append(official);
  if (caption === '两张图记录同一处地点，拍摄位置和年代可能不同。') {
    const note = section.querySelector('.pa-compare-caption');
    if (note && credit) credit.append(note);
  }
}
