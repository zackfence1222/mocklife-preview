/**
 * Single shared Three.js r180 WebGLRenderer pool & strict VRAM disposal.
 */
import * as THREE from 'three';

export const QUALITY_TIERS = Object.freeze({
  high: { id: 'high', maxDpr: 1.85, maxPixels: 2_300_000, shadows: true, planarWater: true, waterSize: 512 },
  balanced: { id: 'balanced', maxDpr: 1.35, maxPixels: 1_440_000, shadows: true, planarWater: true, waterSize: 512 },
  mobile: { id: 'mobile', maxDpr: 1.0, maxPixels: 920_000, shadows: false, planarWater: false, waterSize: 256 },
});

let sharedRenderer = null;
let activeOwnerToken = null;
let currentTierId = 'balanced';
let contextLostHandler = null;
let contextRestoredHandler = null;

function resolveTier(tierId) {
  return QUALITY_TIERS[tierId] || QUALITY_TIERS.balanced;
}

export function detectDefaultQualityTier() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'balanced';
  const coarse = window.matchMedia?.('(pointer:coarse)')?.matches;
  const narrow = window.innerWidth > 0 && window.innerWidth < 768;
  const mem = Number(navigator.deviceMemory || 8);
  if (coarse || narrow || mem <= 4) return 'mobile';
  if (mem >= 8 && (window.devicePixelRatio || 1) >= 1.5) return 'high';
  return 'balanced';
}

export function computeBoundedSize(width, height, tierId = currentTierId) {
  const tier = resolveTier(tierId);
  const w = Math.max(1, Math.round(width || 1));
  const h = Math.max(1, Math.round(height || 1));
  const deviceDpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
  let dpr = Math.min(deviceDpr, tier.maxDpr);
  const targetPixels = w * h * dpr * dpr;
  if (targetPixels > tier.maxPixels) {
    dpr = Math.max(0.65, Math.sqrt(tier.maxPixels / (w * h)));
  }
  return { width: w, height: h, dpr, tier };
}

export function acquireRenderer(container, {
  qualityTier = detectDefaultQualityTier(),
  onContextLost = null,
  onContextRestored = null,
} = {}) {
  currentTierId = QUALITY_TIERS[qualityTier] ? qualityTier : 'balanced';

  if (!sharedRenderer) {
    sharedRenderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    sharedRenderer.outputColorSpace = THREE.SRGBColorSpace;
    sharedRenderer.toneMapping = THREE.AgXToneMapping;
    sharedRenderer.toneMappingExposure = 1.0;
    sharedRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

    sharedRenderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      contextLostHandler?.(e);
    });
    sharedRenderer.domElement.addEventListener('webglcontextrestored', (e) => {
      contextRestoredHandler?.(e);
    });
  }

  contextLostHandler = onContextLost;
  contextRestoredHandler = onContextRestored;

  const ownerToken = Symbol('real-scene-owner');
  activeOwnerToken = ownerToken;

  const canvas = sharedRenderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;';
  if (container && canvas.parentElement !== container) {
    container.replaceChildren(canvas);
  }

  const tier = applyQualityTier(currentTierId, container);

  return {
    renderer: sharedRenderer,
    canvas,
    ownerToken,
    tier,
    resize(w, h) {
      const sized = computeBoundedSize(w || container?.clientWidth || 960, h || container?.clientHeight || 540, currentTierId);
      sharedRenderer.setPixelRatio(sized.dpr);
      sharedRenderer.setSize(sized.width, sized.height, false);
      return sized;
    },
    release() {
      releaseRenderer(ownerToken);
    },
  };
}

export function applyQualityTier(tierId, container = null) {
  currentTierId = QUALITY_TIERS[tierId] ? tierId : currentTierId;
  const tier = resolveTier(currentTierId);
  if (sharedRenderer) {
    sharedRenderer.shadowMap.enabled = tier.shadows;
    const rect = container?.getBoundingClientRect?.() || sharedRenderer.domElement?.parentElement?.getBoundingClientRect?.();
    const w = rect?.width || sharedRenderer.domElement?.clientWidth || 960;
    const h = rect?.height || sharedRenderer.domElement?.clientHeight || 540;
    const sized = computeBoundedSize(w, h, currentTierId);
    sharedRenderer.setPixelRatio(sized.dpr);
    sharedRenderer.setSize(sized.width, sized.height, false);
  }
  return tier;
}

export function releaseRenderer(ownerToken) {
  if (!sharedRenderer) return;
  if (ownerToken && activeOwnerToken !== ownerToken) return;
  activeOwnerToken = null;
  contextLostHandler = null;
  contextRestoredHandler = null;
  sharedRenderer.renderLists?.dispose?.();
  sharedRenderer.setRenderTarget(null);
  if (sharedRenderer.domElement?.parentElement) {
    sharedRenderer.domElement.remove();
  }
}

export function disposeObjectSubtree(root) {
  if (!root) return;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  const trackTex = (val) => {
    if (val && val.isTexture) textures.add(val);
  };

  if (root.isScene) {
    trackTex(root.background);
    trackTex(root.environment);
  }

  root.traverse?.((obj) => {
    if (obj.isLight && obj.shadow) {
      obj.shadow.map?.dispose?.();
      obj.shadow.dispose?.();
    }
    if (obj.geometry) geometries.add(obj.geometry);
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        materials.add(m);
        for (const v of Object.values(m)) trackTex(v);
      }
    }
  });

  for (const m of materials) m.dispose?.();
  for (const g of geometries) {
    g.disposeBoundsTree?.();
    g.dispose?.();
  }
  for (const t of textures) {
    t.dispose?.();
    if (typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap) {
      try { t.image.close(); } catch {}
    }
  }
}

export function disposeScene(scene) {
  disposeObjectSubtree(scene);
  sharedRenderer?.renderLists?.dispose?.();
}

export function getRendererPoolState() {
  return {
    hasRenderer: Boolean(sharedRenderer),
    qualityTier: currentTierId,
    tierConfig: resolveTier(currentTierId),
    memory: sharedRenderer?.info?.memory ? { ...sharedRenderer.info.memory } : null,
  };
}
