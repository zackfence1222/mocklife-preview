/**
 * Shared WebGPU-first Renderer helper for autonomous 3D scenes (`web/src/scenes/_helpers/webgpu-renderer.ts`).
 *
 * Uses Three.js `WebGPURenderer` (from single pinned `three@0.180.0`):
 * 1. Probes `navigator.gpu.requestAdapter()` with a bounded timeout so headless/webview
 *    environments without a working GPU adapter never hang indefinitely.
 * 2. Initializes native WebGPU when available (requires Secure Context: `https://`,
 *    `http://localhost`, or `http://127.0.0.1`).
 * 3. Automatically and cleanly falls back to `WebGPURenderer({ forceWebGL: true })` (WebGL2)
 *    with a clear diagnostic reason whenever WebGPU is unavailable or stalls.
 */
import * as THREE from 'three/webgpu';
function configureRenderer(renderer, options) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.maxPixelRatio ?? 2));
    renderer.setSize(options.width ?? window.innerWidth, options.height ?? window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = options.toneMappingExposure ?? 1.08;
    renderer.shadowMap.enabled = options.shadowMapEnabled ?? true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}
async function probeWebGPUAdapter(powerPreference, timeoutMs) {
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
        return { ok: false, reason: 'insecure-context' };
    }
    if (typeof navigator === 'undefined') {
        return { ok: false, reason: 'no-navigator-gpu' };
    }
    const gpu = navigator.gpu;
    if (!gpu || typeof gpu.requestAdapter !== 'function') {
        return { ok: false, reason: 'no-navigator-gpu' };
    }
    try {
        const adapter = await Promise.race([
            gpu.requestAdapter({ powerPreference }),
            new Promise((resolve) => {
                globalThis.setTimeout(() => resolve(null), timeoutMs);
            }),
        ]);
        if (!adapter) {
            return { ok: false, reason: 'no-adapter-or-timeout' };
        }
        return { ok: true, reason: 'none' };
    }
    catch {
        return { ok: false, reason: 'no-adapter-or-timeout' };
    }
}
export async function createWebGPUSceneRenderer(options = {}) {
    const powerPreference = options.powerPreference ?? 'high-performance';
    const probeTimeoutMs = options.probeTimeoutMs ?? 1500;
    const initTimeoutMs = options.initTimeoutMs ?? 3000;
    const probe = await probeWebGPUAdapter(powerPreference, probeTimeoutMs);
    let fallbackReason = probe.reason;
    if (probe.ok) {
        const webgpuRenderer = new THREE.WebGPURenderer({
            canvas: options.canvas,
            antialias: options.antialias ?? true,
            alpha: options.alpha ?? false,
            powerPreference,
        });
        configureRenderer(webgpuRenderer, options);
        try {
            const initialized = await Promise.race([
                webgpuRenderer.init().then(() => true),
                new Promise((resolve) => {
                    globalThis.setTimeout(() => resolve(false), initTimeoutMs);
                }),
            ]);
            if (initialized) {
                const backendObj = webgpuRenderer.backend;
                const isWebGPU = Boolean(backendObj?.isWebGPUBackend);
                if (isWebGPU) {
                    console.info('[MockLife Renderer] Active backend: WebGPU');
                    return {
                        renderer: webgpuRenderer,
                        backend: 'webgpu',
                        isWebGPU: true,
                        fallbackReason: 'none',
                    };
                }
                return {
                    renderer: webgpuRenderer,
                    backend: 'webgl2',
                    isWebGPU: false,
                    fallbackReason: 'webgpu-init-failed',
                };
            }
            fallbackReason = 'webgpu-init-failed';
        }
        catch {
            fallbackReason = 'webgpu-init-failed';
        }
        try {
            webgpuRenderer.dispose();
        }
        catch {
            // Ignore disposal errors from timed-out WebGPU init
        }
    }
    const webglRenderer = new THREE.WebGPURenderer({
        canvas: options.canvas,
        antialias: options.antialias ?? true,
        alpha: options.alpha ?? false,
        powerPreference,
        forceWebGL: true,
    });
    configureRenderer(webglRenderer, options);
    await webglRenderer.init();
    console.info(`[MockLife Renderer] Active backend: WebGL2 (fallback: ${fallbackReason})`);
    return {
        renderer: webglRenderer,
        backend: 'webgl2',
        isWebGPU: false,
        fallbackReason,
    };
}
/**
 * In WebGL2 fallback mode, Three.js `WebGPURenderer` uploads `InstancedMesh`
 * matrices/colors via UBOs capped at `GL_MAX_UNIFORM_BLOCK_SIZE` (16,384 bytes).
 * Splitting any `InstancedMesh` with `count > maxInstancesPerChunk` (default 160)
 * keeps every UBO strictly below 16 KB with zero visual change.
 */
export function splitOversizedInstancedMeshesForWebGL2(root, maxInstancesPerChunk = 160) {
    const oversized = [];
    root.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh && obj.count > maxInstancesPerChunk) {
            oversized.push(obj);
        }
    });
    let splitCount = 0;
    const mat4 = new THREE.Matrix4();
    const col = new THREE.Color();
    for (const orig of oversized) {
        const parent = orig.parent;
        if (!parent)
            continue;
        const total = orig.count;
        const hasColor = Boolean(orig.instanceColor);
        const group = new THREE.Group();
        group.name = `${orig.name || 'instanced'}_webgl2_chunks`;
        group.position.copy(orig.position);
        group.rotation.copy(orig.rotation);
        group.scale.copy(orig.scale);
        group.visible = orig.visible;
        for (let start = 0; start < total; start += maxInstancesPerChunk) {
            const len = Math.min(maxInstancesPerChunk, total - start);
            const chunk = new THREE.InstancedMesh(orig.geometry, orig.material, len);
            chunk.castShadow = orig.castShadow;
            chunk.receiveShadow = orig.receiveShadow;
            chunk.frustumCulled = orig.frustumCulled;
            chunk.renderOrder = orig.renderOrder;
            chunk.name = `${orig.name || 'instanced'}_chunk_${start}`;
            for (let i = 0; i < len; i++) {
                orig.getMatrixAt(start + i, mat4);
                chunk.setMatrixAt(i, mat4);
                if (hasColor) {
                    orig.getColorAt(start + i, col);
                    chunk.setColorAt(i, col);
                }
            }
            chunk.instanceMatrix.needsUpdate = true;
            if (chunk.instanceColor)
                chunk.instanceColor.needsUpdate = true;
            group.add(chunk);
        }
        parent.add(group);
        parent.remove(orig);
        splitCount++;
    }
    return splitCount;
}
