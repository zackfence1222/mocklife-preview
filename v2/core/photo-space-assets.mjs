import { fetchOptionalJson } from './optional-json.mjs';
import { getPhotoSpacesBase, resolvePhotoSpacePath } from './asset-origins.mjs';

const photoId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validCalibration = asset => asset.count === asset.sourceCount &&
  [asset.width, asset.height, asset.focal, asset.pivotDepth, asset.count].every(value => Number.isFinite(value) && value > 0);

export async function loadPhotoSpaces(origins = null) {
  const photoBase = getPhotoSpacesBase(origins);
  const [covers, comparisons] = await Promise.all([
    fetchOptionalJson(photoBase + 'metadata.json'),
    fetchOptionalJson(photoBase + 'comparisons.json'),
  ]);
  const sharp = new Map(Object.entries(covers || {}).filter(([id, asset]) =>
    photoId.test(id) && asset?.file === `photos/${id}/scene.full.spz` &&
    new RegExp(`^photo-spaces/photos/${id}/poster\\.(?:webp|jpg|jpeg|png|avif)$`).test(asset.photo) &&
    validCalibration(asset)).map(([id, asset]) => [id, {
    ...asset,
    url: photoBase + asset.file,
    photoUrl: resolvePhotoSpacePath(asset.photo, origins),
  }]));
  return { sharp, comparisons: comparisons ?? {}, photoBase };
}

export function getSharpURL(asset, origins = null) {
  return asset.url || resolvePhotoSpacePath(asset.file, origins);
}

export function getSharpPosterURL(asset, origins = null) {
  if (!asset) return '';
  return asset.photoUrl || resolvePhotoSpacePath(asset.photo, origins);
}

export function comparisonSubscenes(id, comparison, origins = null) {
  if (!photoId.test(id) || comparison?.version !== 1 || comparison.id !== id || !comparison.anchorId) return null;
  const subscenes = { work: {}, real: {} };
  const folder = getPhotoSpacesBase(origins) + `comparisons/${id}/`;
  for (const side of ['work', 'real']) {
    for (const orientation of ['landscape', 'portrait']) {
      const asset = comparison.subscenes?.[side]?.[orientation];
      if (!asset && orientation === 'portrait') continue;
      if (!asset || asset.file !== `${side}/${orientation}.full.spz` ||
          !['webp', 'jpg', 'png'].some(extension => asset.poster === `${side}/${orientation}.${extension}`) ||
          !validCalibration(asset)) return null;
      subscenes[side][orientation] = { ...asset, url: folder + asset.file, photo: folder + asset.poster, photoUrl: folder + asset.poster };
    }
  }
  return { anchorId: comparison.anchorId, ...subscenes };
}
