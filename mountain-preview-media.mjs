// Optional asset batch for the existing activity preview media table.
// Importing this module has no navigation, network, discovery or scene effect.
const basePath = './assets/activity-preview/mountain-batch/';
const provenanceUrl = `${basePath}sources.json`;

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

export const MOUNTAIN_PREVIEW_MEDIA = deepFreeze({
  'mont-blanc-gouter': {
    id: 'mont-blanc-summit-360-2020',
    path: `${basePath}mont-blanc-360.jpg`,
    lowResolutionPath: `${basePath}mont-blanc-360-2048.jpg`,
    label: '峰顶区域环视',
    subject: '勃朗峰峰顶区域 · 固定拍摄点',
    captureDate: '2020-08-09',
    kind: 'panorama',
    projection: 'equirectangular',
    author: 'Lino Schmid (Capricorn4049)',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceUrl: 'https://commons.wikimedia.org/w/index.php?title=File:Mont_Blanc_Spherical_Panorama.jpg&oldid=1131224767',
    provenanceUrl,
  },
  fuji: {
    id: 'fuji-crater-photograph-2018',
    path: `${basePath}fuji-crater.jpg`,
    label: '火山口实景',
    subject: '富士山火山口 · 两帧拼接宽幅照片',
    // Commons description and EXIF disagree on the day; month is shared.
    captureDate: '2018-08',
    kind: 'photograph',
    author: 'Sitao Xiang (Stormraiser)',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceUrl: 'https://commons.wikimedia.org/w/index.php?title=File:Mount_Fuji_crater.jpg&oldid=1251925627',
    provenanceUrl,
  },
  'milford-track': {
    id: 'mckinnon-pass-track-photograph-2014',
    path: `${basePath}mckinnon-pass-track.jpg`,
    label: '山口步道实景',
    subject: 'Omanui / McKinnon Pass附近 · 米尔福德步道',
    captureDate: '2014-12-13',
    kind: 'photograph',
    author: 'AlasdairW',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    sourceUrl: 'https://commons.wikimedia.org/w/index.php?title=File:Milford_Track_Mackinnon_Pass_Track_1.jpg&oldid=1212998056',
    provenanceUrl,
  },
  'ski-lauberhorn': {
    id: 'lauberhorn-kleine-scheidegg-photograph-2005',
    path: `${basePath}lauberhorn-kleine-scheidegg.jpg`,
    label: '冬季山势实景',
    subject: '劳伯霍恩周边 · 小沙伊德克冬季山势',
    captureDate: '2005-02-26',
    kind: 'photograph',
    author: 'David Haberthür',
    license: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
    sourceUrl: 'https://commons.wikimedia.org/w/index.php?title=File:The_view_over_the_kleine_scheidegg.jpg&oldid=1192789793',
    provenanceUrl,
  },
});

export const MOUNTAIN_PREVIEW_PLACE_IDS = Object.freeze(Object.keys(MOUNTAIN_PREVIEW_MEDIA));

export function getMountainPreviewMedia(placeId) {
  return Object.hasOwn(MOUNTAIN_PREVIEW_MEDIA, placeId) ? MOUNTAIN_PREVIEW_MEDIA[placeId] : null;
}
