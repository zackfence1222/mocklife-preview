/**
 * Unified 1.65px-stroke optical linear SVG icon set.
 * Hand-crafted inline vectors — zero external icon font latency, zero emoji slop.
 */
const PATHS = Object.freeze({
  story: '<rect x="3.5" y="4.5" width="17" height="15" rx="3.4"/><path d="m12 8.2 1.05 2.75L15.8 12l-2.75 1.05L12 15.8l-1.05-2.75L8.2 12l2.75-1.05L12 8.2Z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3.5 9h17M3.5 15h17"/><path d="M12 3c2.7 2.6 4.2 5.7 4.2 9s-1.5 6.4-4.2 9c-2.7-2.6-4.2-5.7-4.2-9S9.3 5.6 12 3Z"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 19.5c1.6-3.2 4.1-4.8 7-4.8s5.4 1.6 7 4.8"/>',
  cube3d: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m12 12 8-4.5M12 12v9M12 12 4 7.5"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 1 1 13 0C18.5 15.4 12 21 12 21Z"/><circle cx="12" cy="10.5" r="2.2"/>',
  search: '<circle cx="11" cy="11" r="6.8"/><path d="m16.2 16.2 4.3 4.3"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  back: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
  chevronLeft: '<path d="m14.5 6-6 6 6 6"/>',
  chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
  chevronUp: '<path d="m6 14.5 6-6 6 6"/>',
  chevronDown: '<path d="m6 9.5 6 6 6-6"/>',
  arrowUpRight: '<path d="M7 17 17 7M8.5 7H17v8.5"/>',
  camera: '<path d="M4 7.5h3.2l1.6-2h6.4l1.6 2H20a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5Z"/><circle cx="12" cy="13.2" r="3.4"/>',
  eye: '<path d="M2.2 12s3.5-6.5 9.8-6.5 9.8 6.5 9.8 6.5-3.5 6.5-9.8 6.5S2.2 12 2.2 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  heart: '<path d="M12 20.2s-7-4.4-8.6-8.7A4.9 4.9 0 0 1 12 6.8a4.9 4.9 0 0 1 8.6 4.7c-1.6 4.3-8.6 8.7-8.6 8.7Z"/>',
  heartFilled: '<path fill="currentColor" d="M12 20.2s-7-4.4-8.6-8.7A4.9 4.9 0 0 1 12 6.8a4.9 4.9 0 0 1 8.6 4.7c-1.6 4.3-8.6 8.7-8.6 8.7Z"/>',
  bookmark: '<path d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-3.8L5.5 20V5a1 1 0 0 1 1-1Z"/>',
  bookmarkFilled: '<path fill="currentColor" d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-3.8L5.5 20V5a1 1 0 0 1 1-1Z"/>',
  sliders: '<path d="M4 7h9M17 7h3M14 4.5v5M4 17h3M11 17h9M8 14.5v5"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
  stamp: '<circle cx="12" cy="12" r="8.8" stroke-dasharray="2.4 2.2"/><circle cx="12" cy="12" r="5.8"/><path d="m9.5 12.2 1.8 1.8 3.5-3.6"/>',
  play: '<path d="m8.5 5.5 10 6.5-10 6.5V5.5Z"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1 5.1-2.1Z"/>',
  mountain: '<path d="m2.5 18.5 6.8-11.5 4.6 7.4 2.3-3.4 5.3 7.5H2.5Z"/><path d="m6.8 11.5 2.5 1.2 2.2-1.8"/>',
  waves: '<path d="M2.5 9.5c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M2.5 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
  footprints: '<ellipse cx="9" cy="8.5" rx="2.1" ry="3.6"/><circle cx="9" cy="14.2" r="1.3"/><ellipse cx="15" cy="12.5" rx="2.1" ry="3.6"/><circle cx="15" cy="18.2" r="1.3"/>',
  shield: '<path d="M12 3.2 5 6.2v5.4c0 4.5 3 8.3 7 9.6 4-1.3 7-5.1 7-9.6V6.2l-7-3Z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  volumeOn: '<path d="M4.5 9.5H8l4.5-4v13l-4.5-4H4.5v-5Z"/><path d="M16 9a4.5 4.5 0 0 1 0 6M18.8 6.5a8 8 0 0 1 0 11"/>',
  volumeOff: '<path d="M4.5 9.5H8l4.5-4v13l-4.5-4H4.5v-5Z"/><path d="m16.5 9.5 5 5M21.5 9.5l-5 5"/>',
  sparkles: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/>',
  layers: '<path d="m12 3.5 9 4.5-9 4.5-9-4.5 9-4.5Z"/><path d="m3 12.5 9 4.5 9-4.5M3 16.8l9 4.5 9-4.5"/>',
  frame: '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/>',
  trash: '<path d="M4.5 6.5h15M9.5 6.5V4.8a1.3 1.3 0 0 1 1.3-1.3h2.4a1.3 1.3 0 0 1 1.3 1.3v1.7M7 6.5l.8 12.2a1.8 1.8 0 0 0 1.8 1.7h4.8a1.8 1.8 0 0 0 1.8-1.7L17 6.5M10 10.5v6M14 10.5v6"/>',
  map: '<path d="m3 6 6-2.5 6 2.5 6-2.5v14L15 20l-6-2.5L3 20V6Z"/><path d="M9 3.5v14M15 6v14"/>',
  film: '<rect x="3" y="4.5" width="18" height="15" rx="2.2"/><path d="M7.5 4.5v15M16.5 4.5v15M3 9.5h4.5M16.5 9.5H21M3 14.5h4.5M16.5 14.5H21"/>',
  moon: '<path d="M20.2 14.5A8.2 8.2 0 0 1 9.5 3.8a8.5 8.5 0 1 0 10.7 10.7Z"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>',
  comment: '<path d="M20.5 11.6a8 8 0 0 1-8.4 7.9 8.2 8.2 0 0 1-3.5-.8L4 20l1.3-4.2a7.9 7.9 0 0 1-.8-3.6 8 8 0 0 1 8-8h.4a7.7 7.7 0 0 1 7.6 7.4Z"/>',
  share: '<path d="M14.5 5.5 20 11l-5.5 5.5M20 11h-7.5A6.5 6.5 0 0 0 6 17.5v1"/>',
  viewSingle: '<rect x="6" y="4.5" width="12" height="15" rx="2.4"/><path d="M8.5 2.5h7M8.5 21.5h7"/>',
  viewColumns: '<rect x="3.5" y="4" width="7.2" height="9.2" rx="1.8"/><rect x="13.3" y="4" width="7.2" height="5.4" rx="1.8"/><rect x="13.3" y="11.8" width="7.2" height="8.2" rx="1.8"/><rect x="3.5" y="15.6" width="7.2" height="4.4" rx="1.8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  upload: '<path d="M12 15.5V5M7.5 9.5 12 5l4.5 4.5"/><path d="M4.5 15.5v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3"/>',
  enterSpace: '<path d="M14.5 4.5h5v5"/><path d="M19.5 4.5 14.6 9.4"/><path d="M9.5 19.5h-5v-5"/><path d="M4.5 19.5 9.4 14.6"/><circle class="v3-icon-core" cx="12" cy="12" r="1.35" fill="currentColor" stroke="none"/>',
  note: '<rect x="5" y="3.8" width="14" height="16.4" rx="2.6"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4.2"/>',
  compare: '<path d="M12 4v16"/><path d="m7.5 9-3 3 3 3"/><path d="m16.5 9 3 3-3 3"/>',
  moreHorizontal: '<circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  shirt: '<path d="m8.2 4.5 1.8 1.5a3.2 3.2 0 0 0 4 0l1.8-1.5 4.2 2.4-1.8 4.1-2.2-1v9.5a1.2 1.2 0 0 1-1.2 1.2H9.2A1.2 1.2 0 0 1 8 19.5V10l-2.2 1-1.8-4.1 4.2-2.4Z"/>',
  rotate360: '<path d="M15.6 8.2c2.9.7 4.9 2.2 4.9 4 0 2.4-3.8 4.4-8.5 4.4S3.5 14.6 3.5 12.2c0-1.8 2-3.3 4.9-4"/><path d="m10 14.5 2.4 2.1L10 18.7"/><path d="M12 4.8v4.8"/>',
});

export function icon(name, size = 18, extraClass = '') {
  const body = PATHS[name] || PATHS.pin;
  const cls = extraClass ? ` class="${extraClass}"` : '';
  return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}
