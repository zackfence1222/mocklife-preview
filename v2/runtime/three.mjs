/**
 * Unified Three.js runtime foundation (`web/src/runtime/three.ts`).
 * - Single pinned Three.js version (`three@0.180.0`)
 * - WebGPU-first (`WebGPURenderer` when `navigator.gpu` + adapter are available)
 * - Automatic graceful fallback to WebGL2 (`WebGLRenderer`) with mobile DPR cap
 */
import * as THREE from 'three';
export * as THREE from 'three';
export async function isWebGPUAvailable() {
    if (typeof globalThis.navigator === 'undefined')
        return false;
    const gpu = globalThis.navigator.gpu;
    if (!gpu || typeof gpu.requestAdapter !== 'function')
        return false;
    try {
        const adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' });
        return Boolean(adapter);
    }
    catch {
        return false;
    }
}
export async function createUnifiedRenderer(options = {}) {
    const { canvas, antialias = true, alpha = false, powerPreference = 'high-performance', maxPixelRatio = 2, preferWebGPU = true, loadWebGPURenderer, } = options;
    const dpr = Math.min(globalThis.window?.devicePixelRatio ?? 1, maxPixelRatio);
    if (preferWebGPU && loadWebGPURenderer && (await isWebGPUAvailable())) {
        try {
            const WebGPURendererCtor = await loadWebGPURenderer();
            if (WebGPURendererCtor) {
                const renderer = new WebGPURendererCtor({ canvas, antialias, alpha });
                await renderer.init();
                renderer.setPixelRatio(dpr);
                return {
                    renderer,
                    backend: 'webgpu',
                    dispose: () => renderer.dispose(),
                };
            }
        }
        catch {
            // Fall through cleanly to WebGL2
        }
    }
    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias,
        alpha,
        powerPreference,
    });
    renderer.setPixelRatio(dpr);
    return {
        renderer,
        backend: 'webgl2',
        dispose: () => renderer.dispose(),
    };
}
