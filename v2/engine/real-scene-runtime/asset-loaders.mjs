/**
 * Unified 100% self-hosted GLTF + Meshopt + HDR + optional local KTX2 loader factory.
 * Zero external CDN URLs permitted; supports `AbortSignal` cancellation on every fetch.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'meshopt-decoder';

export function assertLocalUrl(url) {
  const s = String(url || '').trim();
  if (!s) throw new Error('Asset URL must be non-empty');
  if (s.startsWith('//')) {
    throw new Error(`Protocol-relative external asset URL prohibited: ${s}`);
  }
  if (/^(data:|blob:)/i.test(s)) return s;
  if (typeof window !== 'undefined' && window.location?.href) {
    let parsed;
    try {
      parsed = new URL(s, window.location.href);
    } catch {
      throw new Error(`Invalid asset URL: ${s}`);
    }
    if (parsed.origin !== window.location.origin) {
      throw new Error(`External CDN asset URL prohibited: ${s}`);
    }
    return s;
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s)) {
    let parsed;
    try {
      parsed = new URL(s);
    } catch {
      throw new Error(`Invalid asset URL: ${s}`);
    }
    const localPrototypeRoot = new URL('../../../', import.meta.url).href;
    if (parsed.protocol === 'file:' && s.startsWith(localPrototypeRoot)) {
      return s;
    }
    if (!['localhost', '127.0.0.1', 'local.test'].includes(parsed.hostname)) {
      throw new Error(`External CDN asset URL prohibited: ${s}`);
    }
  }
  return s;
}

function resolveBaseDir(url) {
  const clean = String(url).split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('/');
  return idx >= 0 ? clean.slice(0, idx + 1) : './';
}

function resolveDefaultBasisTranscoderPath() {
  if (typeof document !== 'undefined' && document.baseURI) {
    return './scene-visits/landmarks/vendor/basis/';
  }
  const metaUrl = import.meta.url;
  if (metaUrl.includes('/dist/v2/')) {
    return new URL('../../../scene-visits/landmarks/vendor/basis/', metaUrl).href;
  }
  if (metaUrl.includes('/src/')) {
    return new URL('../../../dist/scene-visits/landmarks/vendor/basis/', metaUrl).href;
  }
  return './scene-visits/landmarks/vendor/basis/';
}

export async function createAssetLoaders({
  renderer = null,
  ktx2LoaderUrl = null,
  ktx2TranscoderPath = null,
  basisTranscoderPath = null,
} = {}) {
  const manager = new THREE.LoadingManager();
  const gltfLoader = new GLTFLoader(manager);
  const hdrLoader = new HDRLoader(manager);

  if (MeshoptDecoder?.ready) {
    try {
      await MeshoptDecoder.ready;
    } catch {}
  }
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);

  let ktx2Loader = null;
  const resolvedTranscoderPath = ktx2TranscoderPath || basisTranscoderPath || resolveDefaultBasisTranscoderPath();
  if (ktx2LoaderUrl) {
    assertLocalUrl(ktx2LoaderUrl);
    assertLocalUrl(resolvedTranscoderPath);
    try {
      const mod = await import(ktx2LoaderUrl);
      if (mod?.KTX2Loader) {
        ktx2Loader = new mod.KTX2Loader(manager);
        ktx2Loader.setTranscoderPath(resolvedTranscoderPath);
        if (renderer && (renderer.isWebGPURenderer || renderer.extensions?.has)) {
          ktx2Loader.detectSupport(renderer);
        }
        gltfLoader.setKTX2Loader(ktx2Loader);
      }
    } catch {
      // Optional local KTX2 addon absent — standard GLB/Meshopt/WebP/PNG continues cleanly
    }
  }

  async function fetchArrayBuffer(url, { signal } = {}) {
    const safeUrl = assertLocalUrl(url);
    const res = await fetch(safeUrl, { signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} loading ${safeUrl}`);
    }
    return res.arrayBuffer();
  }

  async function fetchJson(url, { signal } = {}) {
    const safeUrl = assertLocalUrl(url);
    const res = await fetch(safeUrl, { signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} loading ${safeUrl}`);
    }
    return res.json();
  }

  async function loadGLB(url, { signal } = {}) {
    const buffer = await fetchArrayBuffer(url, { signal });
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const baseDir = resolveBaseDir(url);
    return gltfLoader.parseAsync(buffer, baseDir);
  }

  async function loadHDR(url, { signal } = {}) {
    const buffer = await fetchArrayBuffer(url, { signal });
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const parsed = hdrLoader.parse(buffer);
    const tex = new THREE.DataTexture(
      parsed.data,
      parsed.width,
      parsed.height,
      THREE.RGBAFormat,
      parsed.type || THREE.HalfFloatType
    );
    tex.colorSpace = THREE.LinearSRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.flipY = true;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.needsUpdate = true;
    return tex;
  }

  async function loadTexture(url, { signal, colorSpace = THREE.SRGBColorSpace, channel = undefined } = {}) {
    const buffer = await fetchArrayBuffer(url, { signal });
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const blob = new Blob([buffer]);
    let tex;
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(blob);
      tex = new THREE.Texture(bitmap);
    } else {
      const objUrl = URL.createObjectURL(blob);
      try {
        tex = await new THREE.TextureLoader().loadAsync(objUrl);
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    }
    tex.colorSpace = colorSpace;
    tex.flipY = false;
    if (Number.isInteger(channel) && channel >= 0) {
      tex.channel = channel;
    }
    tex.needsUpdate = true;
    return tex;
  }

  return {
    gltfLoader,
    hdrLoader,
    ktx2Loader,
    fetchJson,
    fetchArrayBuffer,
    loadGLB,
    loadHDR,
    loadTexture,
    dispose() {
      ktx2Loader?.dispose?.();
    },
  };
}
