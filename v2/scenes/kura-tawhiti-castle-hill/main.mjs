// Stage 05 — Main Same-Coordinate Assembly, Diagnostic HUD & QA Telemetry Harness (WebGPU r3)
// Kura Tāwhiti / Castle Hill Vertical Slice — Powered by Three.js WebGPURenderer + TSL (WGSL)
import * as THREE from 'three/webgpu';
import { pass, mrt, output, normalView } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { buildTerrain } from './assets/terrain.mjs';
import { buildSkyAndRanges } from './assets/skyline.mjs';
import { buildDocTrackAndSignpost } from './assets/docTrack.mjs';
import { buildLimestoneBoulders, loadBlenderHeroMonoliths, loadBlenderPaddockProps } from './assets/limestoneBoulders.mjs';
import { buildTussockScatter } from './assets/tussockScatter.mjs';
import { createLightingRig, BASE_SUN_DIR } from './scene/lighting.mjs';
import { createPlayerController, REPLAY_CAMERAS } from './scene/camerasAndControls.mjs';
import { createWebGPUSceneRenderer, splitOversizedInstancedMeshesForWebGL2, } from '../_helpers/webgpu-renderer.mjs';
async function boot() {
    const tBootStart = performance.now();
    // 1. WebGPU Renderer setup (ACESFilmic, locked exposure 1.05, SRGB output, auto WebGL2 fallback if unsupported)
    const container = document.getElementById('viewport');
    if (!container) {
        throw new Error('Missing #viewport container');
    }
    const { renderer, isWebGPU } = await createWebGPUSceneRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        toneMappingExposure: 1.05,
        shadowMapEnabled: true,
    });
    container.appendChild(renderer.domElement);
    const backendLabel = isWebGPU ? 'WebGPU' : 'WebGL2 (Fallback)';
    // 2. Scene & Camera (Stage 02 baseline vFOV = 55°, far clip 11000m for real 9km DEM mountains!)
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.15, 11000);
    // 3. Stage 05 Fixed Assembly Order:
    //    (1) Lighting + Real 2K Cloudy HDRI + Real DEM Ranges -> (2) 38 Blender Multi-Slab Boulders + Fence -> (3) Terrain -> (4) DOC Track -> (5) 6000 Dense Tussock
    const lighting = createLightingRig(scene, renderer);
    const { group: skyGroup, skyDome, skySunUniform, rangeMesh } = buildSkyAndRanges(BASE_SUN_DIR);
    scene.add(skyGroup);
    const hdriLoaded = await lighting.loadRealHdriSky(skyDome);
    const { heroGroup, peripheralGroup, colliderVisualGroup, colliders: boulderColliders, heroFootprints } = buildLimestoneBoulders();
    await loadBlenderHeroMonoliths(heroGroup);
    await loadBlenderPaddockProps(scene);
    scene.add(heroGroup);
    scene.add(peripheralGroup);
    scene.add(colliderVisualGroup);
    const terrainMesh = buildTerrain(heroFootprints);
    scene.add(terrainMesh);
    const { group: trackGroup, colliders: trackColliders } = buildDocTrackAndSignpost();
    scene.add(trackGroup);
    const tussock = buildTussockScatter(heroFootprints, 6500);
    scene.add(tussock.mesh);
    if (!isWebGPU) {
        splitOversizedInstancedMeshesForWebGL2(scene, 160);
    }
    const allColliders = [...boulderColliders, ...trackColliders];
    const player = createPlayerController(camera, renderer.domElement, allColliders);
    // 3b. Photoreal WebGPU PostProcessing Pipeline (TSL pass + Real-Time GTAO + Subtle Sun Bloom)
    let postProcessing = null;
    let postFxEnabled = true;
    let postFxLabel = 'Direct';
    try {
        postProcessing = new THREE.PostProcessing(renderer);
        const scenePass = pass(scene, camera);
        scenePass.setMRT(mrt({ output, normal: normalView }));
        const scenePassColor = scenePass.getTextureNode('output');
        const scenePassNormal = scenePass.getTextureNode('normal');
        const scenePassDepth = scenePass.getTextureNode('depth');
        // Ground-Truth Ambient Occlusion at 0.5x half resolution (75% fewer AO pixels!)
        const aoPass = ao(scenePassDepth, scenePassNormal, camera);
        aoPass.radius.value = 0.85;
        aoPass.scale.value = 1.1;
        aoPass.samples.value = 8;
        const origAoSetSize = aoPass.setSize.bind(aoPass);
        aoPass.setSize = (w, h) => origAoSetSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
        const aoTexture = aoPass.getTextureNode();
        // Subtle natural sunlit bloom on bright cloud highlights
        const bloomPass = bloom(scenePassColor, 0.14, 0.35, 1.05);
        postProcessing.outputNode = scenePassColor.mul(aoTexture).add(bloomPass);
        postFxLabel = 'GTAO 0.5x+Bloom';
    }
    catch (err) {
        console.warn('[WebGPU PostFX] Falling back to direct render:', err);
        postProcessing = null;
        postFxEnabled = false;
    }
    function renderFrame() {
        if (postProcessing && postFxEnabled) {
            postProcessing.render();
        }
        else {
            renderer.render(scene, camera);
        }
    }
    const firstNavigableMs = Math.round(performance.now() - tBootStart);
    // 4. Quality Tier Manager (preserves all Stage 02 invariants!)
    function setQualityTier(tier) {
        tussock.setTier(tier);
        lighting.setTier(tier);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier === 'base' ? 1.0 : 2.0));
        updateHudState();
    }
    // 5. Wire up Interactive HUD Controls
    const camButtonsEl = document.getElementById('cam-buttons');
    if (camButtonsEl) {
        REPLAY_CAMERAS.forEach((cam) => {
            const btn = document.createElement('button');
            btn.textContent = cam.label;
            btn.dataset.camId = cam.id;
            btn.addEventListener('click', () => {
                player.goToCamera(cam.id);
                document.querySelectorAll('#cam-buttons button').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
            });
            camButtonsEl.appendChild(btn);
        });
        camButtonsEl.firstElementChild?.classList.add('active');
    }
    document.getElementById('btn-autowalk')?.addEventListener('click', () => {
        player.startAutoWalk();
    });
    const diagSelect = document.getElementById('diag-mode');
    diagSelect?.addEventListener('change', (e) => {
        const target = e.target;
        lighting.setDiagnosticMode(target.value, scene, skySunUniform);
    });
    document.getElementById('toggle-colliders')?.addEventListener('change', (e) => {
        colliderVisualGroup.visible = e.target.checked;
    });
    document.getElementById('toggle-tussock')?.addEventListener('change', (e) => {
        tussock.mesh.visible = e.target.checked;
    });
    document.getElementById('toggle-fog')?.addEventListener('change', (e) => {
        lighting.setFogEnabled(e.target.checked);
    });
    document.getElementById('toggle-postfx')?.addEventListener('change', (e) => {
        postFxEnabled = e.target.checked;
    });
    document.getElementById('tier-select')?.addEventListener('change', (e) => {
        setQualityTier(e.target.value);
    });
    document.getElementById('btn-run-probes')?.addEventListener('click', () => {
        const outEl = document.getElementById('probe-output');
        if (!outEl || !window.__KURA_QA__)
            return;
        const result = window.__KURA_QA__.runAutomatedProbes();
        outEl.style.display = 'block';
        outEl.textContent = JSON.stringify(result, null, 2);
    });
    document.getElementById('btn-toggle-hud')?.addEventListener('click', () => {
        document.getElementById('hud-body')?.classList.toggle('collapsed');
    });
    // 6. Real-Time FPS, Frame-Time p95 & Draw-Call Profiler (Stage 07)
    const frameTimes = [];
    const telemetryEl = document.getElementById('telemetry');
    const fpsBadgeEl = document.getElementById('fps-badge');
    function getP95FrameMs() {
        if (frameTimes.length === 0)
            return 0;
        const sorted = [...frameTimes].sort((a, b) => a - b);
        return sorted[Math.floor(sorted.length * 0.95)] ?? 0;
    }
    function getAvgFps() {
        if (frameTimes.length === 0)
            return 0;
        const windowSlice = frameTimes.slice(-30);
        const avgMs = windowSlice.reduce((sum, v) => sum + v, 0) / windowSlice.length;
        return avgMs > 0 ? 1000 / avgMs : 0;
    }
    function updateHudState() {
        const fps = getAvgFps();
        const p95 = getP95FrameMs();
        if (fpsBadgeEl) {
            fpsBadgeEl.textContent = `${Math.round(fps)} FPS · ${backendLabel}`;
            fpsBadgeEl.style.color = fps >= 50 ? '#7ee787' : fps >= 30 ? '#f2cc60' : '#ff7b72';
        }
        if (!telemetryEl)
            return;
        const st = player.getState();
        const info = renderer.info.render;
        telemetryEl.textContent =
            `Backend: ${backendLabel} (${postFxEnabled && postProcessing ? postFxLabel : 'Direct'}) | ${Math.round(fps)} FPS\n` +
                `${hdriLoaded ? '2K HDRI + Real DEM + Scanned PBR' : 'TSL Sky'} | Flora: ${tussock.getTotalCount()}\n` +
                `Pos: (${st.x}, ${st.y}, ${st.z}) m | Calls: ${info.calls} | Tris: ${(info.triangles / 1000).toFixed(1)}k | p95: ${p95.toFixed(1)} ms`;
    }
    // 7. Resize handler
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
    // 8. Expose Stage 06 Automated QA & Probe API on window.__KURA_QA__
    window.__KURA_QA__ = {
        backend: backendLabel,
        cameras: REPLAY_CAMERAS.map((c) => c.id),
        goToCamera: (id) => {
            const ok = player.goToCamera(id);
            renderer.render(scene, camera);
            return ok;
        },
        setDiagnosticMode: (mode) => {
            if (diagSelect)
                diagSelect.value = mode;
            lighting.setDiagnosticMode(mode, scene, skySunUniform);
            renderer.render(scene, camera);
        },
        setQualityTier: (tier) => {
            setQualityTier(tier);
            renderer.render(scene, camera);
        },
        toggleLayer: (layer, visible) => {
            if (layer === 'colliders')
                colliderVisualGroup.visible = visible;
            if (layer === 'tussock')
                tussock.mesh.visible = visible;
            if (layer === 'hero')
                heroGroup.visible = visible;
            if (layer === 'fog')
                lighting.setFogEnabled(visible);
            renderer.render(scene, camera);
        },
        setHudVisible: (visible) => {
            const hud = document.getElementById('hud');
            if (hud)
                hud.style.display = visible ? 'block' : 'none';
        },
        runAutomatedProbes: () => {
            const rangePos = rangeMesh.position.toArray();
            const probe01WorldLocked = rangePos[0] === 0 && rangePos[1] === 0 && rangePos[2] === 0;
            const walkReport = player.testWalkRouteClearance();
            let colorSpaceViolations = 0;
            scene.traverse((obj) => {
                if (obj instanceof THREE.Mesh && obj.material && !Array.isArray(obj.material)) {
                    const m = obj.material;
                    if (m.map && m.map.colorSpace !== THREE.SRGBColorSpace)
                        colorSpaceViolations++;
                    if (m.normalMap && m.normalMap.colorSpace !== THREE.NoColorSpace)
                        colorSpaceViolations++;
                    if (m.roughnessMap && m.roughnessMap.colorSpace !== THREE.NoColorSpace)
                        colorSpaceViolations++;
                }
            });
            return {
                backend: backendLabel,
                firstNavigableMs,
                drawCalls: renderer.info.render.calls,
                triangles: renderer.info.render.triangles,
                p95FrameMs: Number(getP95FrameMs().toFixed(2)),
                probe01WorldLocked,
                probe06WalkRoute: walkReport,
                l2ColorSpaceViolations: colorSpaceViolations,
                colliderCount: allColliders.length,
                heroMonolithCount: heroGroup.children.length,
                tussockCount: tussock.getTotalCount()
            };
        }
    };
    // 9. Idiomatic WebGPU Animation Loop
    let lastTime = performance.now();
    let hudTick = 0;
    renderer.setAnimationLoop(() => {
        const now = performance.now();
        const dtMs = now - lastTime;
        lastTime = now;
        frameTimes.push(dtMs);
        if (frameTimes.length > 120)
            frameTimes.shift();
        player.update(dtMs * 0.001);
        renderFrame();
        hudTick++;
        if (hudTick % 12 === 0)
            updateHudState();
    });
}
boot().catch((err) => {
    console.error('WebGPU boot error:', err);
    const el = document.getElementById('telemetry');
    const message = err instanceof Error ? err.message : String(err);
    if (el)
        el.textContent = `WebGPU Init Error: ${message}`;
});
