/**
 * Optional SparkJS `.rad` / `.spz` Gaussian Splat layer with single depth/shadow owner (`Probe 04`)
 * and zero double-water-attenuation guard (`Probe 09`).
 * Lazy-loads `@sparkjsdev/spark` ONLY when `manifest.splats` is configured.
 */
import * as THREE from 'three';
import { resolveSceneAssetUrl } from './chunk-streamer.mjs';

export function createSplatLayer({
  scene,
  renderer,
  manifest,
  manifestUrl = './scene-v2.json',
} = {}) {
  const splatsCfg = manifest?.splats || null;
  const enabled = Boolean(
    splatsCfg &&
    splatsCfg.enabled !== false &&
    (splatsCfg.url || (Array.isArray(splatsCfg.tiles) && splatsCfg.tiles.length > 0))
  );

  let sparkRenderer = null;
  const splatMeshes = [];
  let disposed = false;
  let waterAttenuationEnabled = !Boolean(splatsCfg?.waterBaked);

  async function init() {
    if (!enabled || !renderer || !scene) return { enabled: false };
    const sparkMod = await import('@sparkjsdev/spark');
    if (disposed) return { enabled: false };

    const SparkRenderer = sparkMod.SparkRenderer;
    const SplatMesh = sparkMod.SplatMesh;
    if (!SparkRenderer || !SplatMesh) return { enabled: false };

    sparkRenderer = new SparkRenderer({
      renderer,
      lodSplatCount: Number(splatsCfg.splatBudget ?? 900_000),
      maxPagedSplats: Number(splatsCfg.maxPagedSplats ?? 64 * 65536),
      pagedExtSplats: true,
    });
    // Probe 04: Opaque mesh owns primary depth & shadows (renderOrder 0, depthWrite true);
    // Splat layer renders afterwards reading depth buffer without overwriting mesh depth/shadows.
    sparkRenderer.renderOrder = 10;
    if (sparkRenderer.material) {
      sparkRenderer.material.depthWrite = false;
      sparkRenderer.material.depthTest = true;
    }
    scene.add(sparkRenderer);

    const sources = splatsCfg.url
      ? [{ id: 'primary', url: splatsCfg.url, position: splatsCfg.position }]
      : splatsCfg.tiles || [];

    for (const src of sources) {
      if (!src?.url) continue;
      const mesh = new SplatMesh({
        url: resolveSceneAssetUrl(manifestUrl, src.url),
        paged: Boolean(src.paged ?? false),
      });
      mesh.renderOrder = 10;
      if (Array.isArray(src.position) && src.position.length === 3) {
        mesh.position.set(src.position[0], src.position[1], src.position[2]);
      }
      scene.add(mesh);
      splatMeshes.push(mesh);
    }

    return { enabled: true, splatCount: splatMeshes.length, waterAttenuationEnabled };
  }

  return {
    enabled,
    init,
    setWaterAttenuation(nextEnabled) {
      // Probe 09: prevent double attenuation if splats already have water color baked
      waterAttenuationEnabled = splatsCfg?.waterBaked ? false : Boolean(nextEnabled);
    },
    getState() {
      return {
        enabled,
        activeCount: splatMeshes.length,
        depthOwner: 'mesh-primary',
        waterAttenuationEnabled,
      };
    },
    dispose() {
      disposed = true;
      for (const m of splatMeshes) {
        scene?.remove?.(m);
        m.dispose?.();
      }
      splatMeshes.length = 0;
      if (sparkRenderer) {
        scene?.remove?.(sparkRenderer);
        sparkRenderer.dispose?.();
        sparkRenderer = null;
      }
    },
  };
}
