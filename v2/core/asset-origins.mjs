/**
 * Runtime asset-origin resolver for MockLife external scene-library (18 3D scenes)
 * and photo-spaces (4K upscaled posters + calibrated SHARP 3D Gaussians).
 *
 * Resolution priority (zero extra cold-boot network round-trips):
 *   1. Explicit override passed by caller/tests
 *   2. URL query params: ?sceneOrigin= / ?photoOrigin= / ?assetOrigin=
 *   3. Runtime global: globalThis.__MOCKLIFE_ASSET_ORIGINS__
 *   4. HTML meta tags: <meta name="mocklife-scene-base|mocklife-photo-base|mocklife-asset-origin">
 *   5. Portable relative defaults: ./scene-library/ and ./photo-spaces/
 */

function sanitizeBaseUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^(?:javascript|data|vbscript|file):/i.test(trimmed)) return '';
  if (trimmed.startsWith('//')) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (!['http:', 'https:'].includes(parsed.protocol)) return '';
      const cleaned = parsed.href.replace(/\/+$/, '');
      return cleaned + '/';
    } catch {
      return '';
    }
  }
  if (trimmed.includes('\\') || trimmed.includes('..')) return '';
  return trimmed.replace(/\/+$/, '') + '/';
}

function readQueryParam(name) {
  try {
    if (typeof location === 'undefined' || !location?.search) return '';
    return new URLSearchParams(location.search).get(name) || '';
  } catch {
    return '';
  }
}

function readMetaContent(name) {
  try {
    if (typeof document === 'undefined') return '';
    return document.querySelector(`meta[name="${name}"]`)?.getAttribute('content') || '';
  } catch {
    return '';
  }
}

export function resolveAssetOrigins(overrides = null) {
  const runtimeGlobal = (typeof globalThis !== 'undefined' && globalThis.__MOCKLIFE_ASSET_ORIGINS__) || {};
  const sharedOrigin = sanitizeBaseUrl(
    overrides?.assetOrigin
      ?? readQueryParam('assetOrigin')
      ?? runtimeGlobal.assetOrigin
      ?? readMetaContent('mocklife-asset-origin'),
  );

  const explicitScene = sanitizeBaseUrl(
    overrides?.sceneBase
      ?? overrides?.sceneOrigin
      ?? readQueryParam('sceneOrigin')
      ?? runtimeGlobal.sceneBase
      ?? runtimeGlobal.sceneOrigin
      ?? readMetaContent('mocklife-scene-base'),
  );

  const explicitPhoto = sanitizeBaseUrl(
    overrides?.photoBase
      ?? overrides?.photoOrigin
      ?? readQueryParam('photoOrigin')
      ?? runtimeGlobal.photoBase
      ?? runtimeGlobal.photoOrigin
      ?? readMetaContent('mocklife-photo-base'),
  );

  return {
    sceneBase: explicitScene || (sharedOrigin ? sharedOrigin + 'scene-library/' : './scene-library/'),
    photoBase: explicitPhoto || (sharedOrigin ? sharedOrigin + 'photo-spaces/' : './photo-spaces/'),
  };
}

export function getSceneLibraryBase(overrides = null) {
  return resolveAssetOrigins(overrides).sceneBase;
}

export function getPhotoSpacesBase(overrides = null) {
  return resolveAssetOrigins(overrides).photoBase;
}

export function resolveSceneLibraryPath(rawPath, overrides = null) {
  if (typeof rawPath !== 'string' || !rawPath.trim()) return '';
  const trimmed = rawPath.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const stripped = trimmed
    .replace(/^\.?\//, '')
    .replace(/^scene-library\//, '');
  if (!stripped || stripped.includes('..') || stripped.includes('\\')) return '';
  return getSceneLibraryBase(overrides) + stripped;
}

export function resolvePhotoSpacePath(rawPath, overrides = null) {
  if (typeof rawPath !== 'string' || !rawPath.trim()) return '';
  const trimmed = rawPath.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const stripped = trimmed
    .replace(/^\.?\//, '')
    .replace(/^photo-spaces\//, '');
  if (!stripped || stripped.includes('..') || stripped.includes('\\')) return '';
  return getPhotoSpacesBase(overrides) + stripped;
}

export function supportsWebGPU(override = undefined) {
  if (typeof override === 'boolean') return override;
  const param = readQueryParam('webgpu');
  if (param === '1' || param === 'true') return true;
  if (param === '0' || param === 'false') return false;
  if (typeof navigator === 'undefined') return true;
  return Boolean(navigator.gpu);
}

export function isSameOriginUrl(url) {
  try {
    if (typeof location === 'undefined' || !location?.href) return true;
    return new URL(url, location.href).origin === location.origin;
  } catch {
    return false;
  }
}
