// Small geographic locator for the story cover. Each view uses the same north-up
// orthographic projection for its Natural Earth base image and its WGS84 point.
import { views } from './locator-earth/views.mjs';

const radians = Math.PI / 180;
const center = 50;
const radius = 48;
const cameras = views.map(([asset, longitude, latitude]) => ({
  url: new URL('./locator-earth/' + asset + '.webp', import.meta.url),
  longitude: longitude * radians,
  cosLatitude: Math.cos(latitude * radians),
  sinLatitude: Math.sin(latitude * radians),
}));

const escapeAttribute = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);

export function locationGlobe(place) {
  if (!place || !Number.isFinite(place.lat) || !Number.isFinite(place.lon) ||
      Math.abs(place.lat) > 90 || Math.abs(place.lon) > 180) return '';

  const latitude = place.lat * radians;
  const longitude = place.lon * radians;
  const north = Math.sin(latitude);
  const alongEquator = Math.cos(latitude);
  let bestDepth = -Infinity;
  let camera;
  for (const view of cameras) {
    const eastWest = Math.cos(longitude - view.longitude);
    const depth = north * view.sinLatitude + alongEquator * view.cosLatitude * eastWest;
    if (depth > bestDepth) {
      bestDepth = depth;
      camera = view;
    }
  }
  const difference = longitude - camera.longitude;
  const east = alongEquator * Math.sin(difference);
  const up = north * camera.cosLatitude - alongEquator * camera.sinLatitude * Math.cos(difference);
  const x = (center + radius * east).toFixed(2);
  const y = (center - radius * up).toFixed(2);
  const label = escapeAttribute((place.shortName || place.name || '地点') + '在地球上的位置');
  return `<svg class="pa-location-globe" viewBox="0 0 100 100" width="76" height="76" role="img" aria-label="${label}" focusable="false">
    <image href="${escapeAttribute(camera.url.href)}" x="2" y="2" width="96" height="96"/>
    <circle cx="50" cy="50" r="48" fill="none" stroke="#fcf6e9" stroke-opacity=".58" stroke-width="1"/>
    <g transform="translate(${x} ${y})" stroke-linejoin="round">
      <circle r="5.05" fill="#233d41" fill-opacity=".65"/>
      <circle r="4.3" fill="#fff8e8"/>
      <circle r="2.65" fill="#b9472f"/>
    </g>
  </svg>`;
}
