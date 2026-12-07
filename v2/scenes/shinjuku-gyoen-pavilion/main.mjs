import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createWebGPUSceneRenderer } from '../_helpers/webgpu-renderer.mjs';
import { buildTerrainAndPond } from './assets/terrainAndPond.mjs';
import { buildPavilionAndBridge } from './assets/pavilionAndBridge.mjs';
import { buildFoliageAndSkyline } from './assets/foliageAndSkyline.mjs';
import { buildCharactersAndProps } from './assets/charactersAndProps.mjs';
import { ShinjukuAudioEngine } from './utils/audioEngine.mjs';
import { ShinjukuGameManager, } from './gameplay/gameManager.mjs';
function isToggleablePropKey(key) {
    return (key === 'sketchbook' ||
        key === 'coffee' ||
        key === 'chocolate' ||
        key === 'hydrangea' ||
        key === 'shoeLast');
}
function isViewpointKey(key) {
    return (key === 'pavilion_overview' ||
        key === 'pond_ripples' ||
        key === 'bench_closeup' ||
        key === 'bridge_vista' ||
        key === 'tyndall_canopy');
}
function isGameMode(mode) {
    return mode === 'rhythm' || mode === 'diorama';
}
function isWeatherPreset(preset) {
    return (preset === 'monsoon' ||
        preset === 'drizzle' ||
        preset === 'sunshower' ||
        preset === 'after_rain');
}
async function boot() {
    // =========================================================================
    // 1. RENDERER (WebGPU-first with automatic WebGL2 fallback), SCENE, CAMERA & CONTROLS
    // =========================================================================
    const canvas = document.getElementById('scene-canvas');
    if (!canvas) {
        throw new Error('Missing #scene-canvas element for shinjuku-gyoen-pavilion');
    }
    const { renderer, backend } = await createWebGPUSceneRenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance',
        toneMappingExposure: 1.08,
        shadowMapEnabled: true,
    });
    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x7ca69c, 0.0155);
    scene.fog = fog;
    const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.15, 300);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minPolarAngle = 0.16;
    controls.minDistance = 1.8;
    controls.maxDistance = 24.0;
    controls.enablePan = true;
    // Curated Acceptance & Pilgrimage Camera Viewpoints (locked with Stage 02 spec & Stage 06 QA)
    const VIEWPOINTS = {
        pavilion_overview: {
            pos: new THREE.Vector3(5.6, 2.25, 10.6),
            target: new THREE.Vector3(-0.2, 1.35, 3.2),
        },
        pond_ripples: {
            pos: new THREE.Vector3(0.0, 3.6, 3.75),
            target: new THREE.Vector3(0.0, -0.05, -1.8),
        },
        bench_closeup: {
            pos: new THREE.Vector3(1.85, 1.50, 4.55),
            target: new THREE.Vector3(-0.15, 0.98, 7.45),
        },
        bridge_vista: {
            pos: new THREE.Vector3(-3.8, 2.20, -8.4),
            target: new THREE.Vector3(0.2, 1.45, 5.2),
        },
        tyndall_canopy: {
            pos: new THREE.Vector3(-2.6, 1.95, 2.8),
            target: new THREE.Vector3(3.2, 4.6, -12.0),
        },
    };
    let camTransition = null;
    function goToViewpoint(name, instant = false) {
        const vp = VIEWPOINTS[name];
        if (!vp)
            return;
        document.querySelectorAll('.view-btn').forEach((b) => {
            b.classList.toggle('active', b.dataset.view === name);
        });
        if (instant) {
            camera.position.copy(vp.pos);
            controls.target.copy(vp.target);
            controls.update();
            camTransition = null;
        }
        else {
            camTransition = {
                startPos: camera.position.clone(),
                endPos: vp.pos.clone(),
                startTarget: controls.target.clone(),
                endTarget: vp.target.clone(),
                t: 0,
                duration: 0.85,
            };
        }
    }
    goToViewpoint('pavilion_overview', true);
    // =========================================================================
    // 2. MULTI-CHANNEL DYNAMIC LIGHTING (Overcast Rain -> Golden Sunbreak)
    // =========================================================================
    const hemiLight = new THREE.HemisphereLight(0xbbe8e2, 0x244a34, 1.05);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight(0xfff1cc, 0.85);
    sunLight.position.set(14, 19, -22);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 65;
    sunLight.shadow.camera.left = -16;
    sunLight.shadow.camera.right = 16;
    sunLight.shadow.camera.top = 16;
    sunLight.shadow.camera.bottom = -16;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    // Soft warm pavilion interior fill light so characters & sketchbook read crisply under eaves
    const pavilionBounce = new THREE.PointLight(0xeefcf2, 0.72, 9.5, 1.6);
    pavilionBounce.position.set(0, 2.25, 6.4);
    scene.add(pavilionBounce);
    // =========================================================================
    // 3. ASSEMBLE SCENE MODULES
    // =========================================================================
    const terrainAndPond = buildTerrainAndPond();
    scene.add(terrainAndPond.root);
    const pavilionAndBridge = buildPavilionAndBridge();
    scene.add(pavilionAndBridge.root);
    const foliageAndSkyline = buildFoliageAndSkyline();
    scene.add(foliageAndSkyline.root);
    const charactersAndProps = buildCharactersAndProps();
    scene.add(charactersAndProps.root);
    // =========================================================================
    // 4. AUDIO & GAMEPLAY MANAGER
    // =========================================================================
    const audioEngine = new ShinjukuAudioEngine();
    let toastTimer;
    const toastEl = document.getElementById('toast');
    function showToast(msg) {
        if (!toastEl)
            return;
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        if (toastTimer !== undefined)
            clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3600);
    }
    let bannerTimer;
    const bannerEl = document.getElementById('rhythm-banner');
    function showBanner(msg) {
        if (!bannerEl)
            return;
        bannerEl.textContent = msg;
        bannerEl.classList.add('show');
        if (bannerTimer !== undefined)
            clearTimeout(bannerTimer);
        bannerTimer = setTimeout(() => bannerEl.classList.remove('show'), 1400);
    }
    // =========================================================================
    // 5. UI WIRING (Desktop + Mobile Touch Sheet + Wallpaper Mode)
    // =========================================================================
    const panelEl = document.getElementById('control-panel');
    const panelRhythm = document.getElementById('panel-rhythm');
    const panelDiorama = document.getElementById('panel-diorama');
    const btnRhythmStart = document.getElementById('btn-rhythm-start');
    const btnRhythmBeat = document.getElementById('btn-rhythm-beat');
    const btnAudio = document.getElementById('btn-audio');
    const sliderRain = document.getElementById('slider-rain');
    const sliderSun = document.getElementById('slider-sun');
    function syncUI(state) {
        // Mode tabs
        document.querySelectorAll('.mode-btn').forEach((b) => {
            b.classList.toggle('active', b.dataset.mode === state.mode);
        });
        panelRhythm?.classList.toggle('hidden', state.mode !== 'rhythm');
        panelDiorama?.classList.toggle('hidden', state.mode !== 'diorama');
        // Rhythm metrics
        const scoreEl = document.getElementById('rhythm-score');
        if (scoreEl)
            scoreEl.textContent = String(state.score);
        const comboEl = document.getElementById('rhythm-combo');
        if (comboEl)
            comboEl.textContent = String(state.combo);
        const eggEl = document.getElementById('egg-count');
        if (eggEl)
            eggEl.textContent = `${state.eggsFound} / 2`;
        const pct = Math.round(state.sunlight * 100);
        const sunPctEl = document.getElementById('sunlight-pct');
        if (sunPctEl)
            sunPctEl.textContent = `${pct}%`;
        const sunFillEl = document.getElementById('sunlight-fill');
        if (sunFillEl)
            sunFillEl.style.width = `${pct}%`;
        if (btnRhythmStart) {
            btnRhythmStart.textContent = state.rhythmActive ? '⏹️ 暂停雨滴音游' : '🎹 开始雨滴音游';
        }
        btnRhythmBeat?.classList.toggle('hidden', !state.rhythmActive);
        // Diorama prop buttons
        document.querySelectorAll('.prop-btn').forEach((btn) => {
            const key = btn.dataset.prop ?? '';
            if (key === 'umbrella') {
                const lbl = state.umbrellaState === 'folded'
                    ? '🌂 透明雨伞: 收起'
                    : state.umbrellaState === 'open'
                        ? '☂️ 透明雨伞: 撑开'
                        : '🌂 透明雨伞: 隐藏';
                btn.textContent = lbl;
                btn.classList.toggle('active', state.umbrellaState !== 'hidden');
            }
            else if (isToggleablePropKey(key)) {
                btn.classList.toggle('active', state.propStates[key]);
            }
        });
        // Sync sliders
        if (sliderRain)
            sliderRain.value = String(Math.round(state.rain * 100));
        if (sliderSun)
            sliderSun.value = String(Math.round(state.sunlight * 100));
    }
    const gameManager = new ShinjukuGameManager({
        scene,
        waterMat: terrainAndPond.waterMat,
        charactersAndProps,
        audioEngine,
        onToast: showToast,
        onBanner: showBanner,
        onUIUpdate: syncUI,
    });
    gameManager.emitUI();
    // Mode switch buttons
    document.querySelectorAll('.mode-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const mode = btn.dataset.mode ?? '';
            if (!isGameMode(mode))
                return;
            gameManager.setMode(mode);
            if (mode === 'diorama') {
                goToViewpoint('bench_closeup');
            }
        });
    });
    // Viewpoint buttons
    document.querySelectorAll('.view-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const view = btn.dataset.view ?? '';
            if (isViewpointKey(view)) {
                goToViewpoint(view);
            }
        });
    });
    // Audio toggle
    btnAudio?.addEventListener('click', () => {
        const on = audioEngine.toggle();
        btnAudio.textContent = on ? '🔊 雨声钢琴: 开' : '🔇 雨声钢琴: 关';
        btnAudio.classList.toggle('active', on);
    });
    // Rhythm Start / Stop & Beat Assist
    btnRhythmStart?.addEventListener('click', () => {
        if (gameManager.rhythmActive) {
            gameManager.stopRhythm();
        }
        else {
            if (!audioEngine.enabled) {
                const on = audioEngine.toggle();
                if (btnAudio) {
                    btnAudio.textContent = on ? '🔊 雨声钢琴: 开' : '🔇 雨声钢琴: 关';
                    btnAudio.classList.toggle('active', on);
                }
            }
            goToViewpoint('pond_ripples');
            gameManager.startRhythm();
            panelEl?.classList.remove('sheet-open');
        }
    });
    btnRhythmBeat?.addEventListener('click', () => gameManager.handleBeatAssistTap());
    document.getElementById('btn-mobile-beat')?.addEventListener('click', () => {
        if (!gameManager.rhythmActive) {
            goToViewpoint('pond_ripples');
            gameManager.startRhythm();
        }
        else {
            gameManager.handleBeatAssistTap();
        }
    });
    // Keyboard Spacebar for desktop beat hit
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space' && gameManager.rhythmActive) {
            e.preventDefault();
            gameManager.handleBeatAssistTap();
        }
    });
    // Diorama prop buttons
    document.querySelectorAll('.prop-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const key = btn.dataset.prop ?? '';
            if (key === 'umbrella') {
                gameManager.cycleUmbrella();
            }
            else if (isToggleablePropKey(key)) {
                gameManager.toggleProp(key);
            }
        });
    });
    // Weather presets & manual sliders
    document.querySelectorAll('.preset-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const preset = btn.dataset.preset ?? '';
            if (isWeatherPreset(preset)) {
                gameManager.applyWeatherPreset(preset);
            }
        });
    });
    sliderRain?.addEventListener('input', () => {
        gameManager.setManualRain(Number(sliderRain.value) / 100);
    });
    sliderSun?.addEventListener('input', () => {
        gameManager.setManualSunlight(Number(sliderSun.value) / 100);
    });
    // Mobile Drawer Toggle (sync body.sheet-is-open so joystick/quick-bar hide cleanly)
    function setMobileSheetOpen(open) {
        panelEl?.classList.toggle('sheet-open', open);
        document.body.classList.toggle('sheet-is-open', open);
    }
    document.getElementById('btn-mobile-drawer')?.addEventListener('click', () => {
        setMobileSheetOpen(!panelEl?.classList.contains('sheet-open'));
    });
    document.getElementById('btn-close-sheet-1')?.addEventListener('click', () => {
        setMobileSheetOpen(false);
    });
    document.getElementById('btn-close-sheet-2')?.addEventListener('click', () => {
        setMobileSheetOpen(false);
    });
    // Pure Wallpaper Mode (Hide / Restore all HUD)
    const wallpaperTargets = [
        'top-bar',
        'control-panel',
        'bottom-nav',
        'touch-joystick',
        'mobile-quick-bar',
    ];
    const btnExitWallpaper = document.getElementById('btn-exit-wallpaper');
    function setWallpaperMode(enabled) {
        wallpaperTargets.forEach((id) => {
            document.getElementById(id)?.classList.toggle('hidden', enabled);
        });
        btnExitWallpaper?.classList.toggle('hidden', !enabled);
        if (enabled) {
            showToast('🖼️ 已进入纯享治愈壁纸模式，点击右上角可恢复界面');
        }
    }
    document.getElementById('btn-wallpaper')?.addEventListener('click', () => setWallpaperMode(true));
    document
        .getElementById('btn-diorama-wallpaper')
        ?.addEventListener('click', () => setWallpaperMode(true));
    btnExitWallpaper?.addEventListener('click', () => setWallpaperMode(false));
    // =========================================================================
    // 6. POINTER / TOUCH RAYCASTING (Pond Ripples + Easter Egg Props)
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    canvas.addEventListener('pointerdown', (e) => {
        pointerDownPos = { x: e.clientX, y: e.clientY };
        camTransition = null;
    });
    canvas.addEventListener('pointerup', (e) => {
        const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        if (dist > 14)
            return; // Ignore orbit drags
        const rect = canvas.getBoundingClientRect();
        pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNDC, camera);
        // 1. Check Safe Homage Easter Egg Props first
        const propHits = raycaster.intersectObjects(charactersAndProps.clickableTargets, true);
        const firstPropHit = propHits[0];
        if (firstPropHit) {
            gameManager.handleEasterEggClick(firstPropHit.object.userData);
            return;
        }
        // 2. Check Interactive Pond Water Surface
        const waterHits = raycaster.intersectObject(terrainAndPond.waterMesh, false);
        const firstWaterHit = waterHits[0];
        if (firstWaterHit) {
            gameManager.handlePondTap(firstWaterHit.point);
        }
    });
    // =========================================================================
    // 7. MOBILE VIRTUAL THUMBSTICK (Smooth Garden Stroll)
    // =========================================================================
    const joyEl = document.getElementById('touch-joystick');
    const joyKnob = document.getElementById('joystick-knob');
    const joyVec = { x: 0, y: 0 };
    let joyPointerId = null;
    function updateJoystick(e) {
        const baseEl = joyEl?.querySelector('.joystick-base');
        if (!baseEl || !joyKnob)
            return;
        const base = baseEl.getBoundingClientRect();
        const cx = base.left + base.width / 2;
        const cy = base.top + base.height / 2;
        const maxR = base.width * 0.38;
        let dx = e.clientX - cx;
        let dy = e.clientY - cy;
        const len = Math.hypot(dx, dy);
        if (len > maxR) {
            dx = (dx / len) * maxR;
            dy = (dy / len) * maxR;
        }
        joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        joyVec.x = dx / maxR;
        joyVec.y = dy / maxR;
    }
    function resetJoystick() {
        joyPointerId = null;
        joyVec.x = 0;
        joyVec.y = 0;
        if (joyKnob)
            joyKnob.style.transform = 'translate(0px, 0px)';
    }
    joyEl?.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        joyPointerId = e.pointerId;
        joyEl.setPointerCapture(e.pointerId);
        updateJoystick(e);
    });
    joyEl?.addEventListener('pointermove', (e) => {
        if (e.pointerId !== joyPointerId)
            return;
        updateJoystick(e);
    });
    joyEl?.addEventListener('pointerup', resetJoystick);
    joyEl?.addEventListener('pointercancel', resetJoystick);
    // =========================================================================
    // 8. MAIN RENDER & WEATHER-LIGHTING LOOP
    // =========================================================================
    const clock = new THREE.Clock();
    const rainFogColor = new THREE.Color('#6f968e');
    const sunFogColor = new THREE.Color('#a4d4c6');
    const rainSkyHemi = new THREE.Color('#a6d6d2');
    const sunSkyHemi = new THREE.Color('#e8f8ff');
    const rainSunColor = new THREE.Color('#d2ebea');
    const goldenSunColor = new THREE.Color('#ffefb8');
    function animate() {
        requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.elapsedTime;
        // Smooth camera transitions
        if (camTransition) {
            camTransition.t += dt / camTransition.duration;
            const p = Math.min(1, camTransition.t);
            const ease = 1 - Math.pow(1 - p, 3);
            camera.position.lerpVectors(camTransition.startPos, camTransition.endPos, ease);
            controls.target.lerpVectors(camTransition.startTarget, camTransition.endTarget, ease);
            if (p >= 1)
                camTransition = null;
        }
        // Mobile thumbstick camera strolling with soft boundary clamping
        if (Math.abs(joyVec.x) > 0.04 || Math.abs(joyVec.y) > 0.04) {
            const forward = new THREE.Vector3();
            camera.getWorldDirection(forward);
            forward.y = 0;
            forward.normalize();
            const right = new THREE.Vector3()
                .crossVectors(forward, new THREE.Vector3(0, 1, 0))
                .normalize();
            const move = new THREE.Vector3()
                .addScaledVector(right, joyVec.x * dt * 3.6)
                .addScaledVector(forward, -joyVec.y * dt * 3.6);
            camera.position.add(move);
            controls.target.add(move);
        }
        // Keep camera above ground and within garden envelope
        camera.position.y = Math.max(0.65, Math.min(15.5, camera.position.y));
        const rHoriz = Math.hypot(camera.position.x, camera.position.z);
        if (rHoriz > 24) {
            camera.position.x *= 24 / rHoriz;
            camera.position.z *= 24 / rHoriz;
        }
        controls.update();
        // Update gameplay & weather interpolation
        gameManager.update(dt);
        const s = gameManager.sunlightCurrent;
        const r = gameManager.rainCurrent;
        // Synchronize sky, water, fog & dynamic lights with sunlightProgress (0 -> 1)
        terrainAndPond.skyMat.uniforms.uSunlight.value = s;
        terrainAndPond.waterMat.uniforms.uSunlight.value = s;
        terrainAndPond.waterMat.uniforms.uRainIntensity.value = r;
        fog.color.copy(rainFogColor).lerp(sunFogColor, s);
        fog.density = 0.0175 - s * 0.0065;
        hemiLight.color.copy(rainSkyHemi).lerp(sunSkyHemi, s);
        hemiLight.intensity = 0.92 + s * 0.42;
        sunLight.color.copy(rainSunColor).lerp(goldenSunColor, s);
        sunLight.intensity = 0.55 + s * 1.65;
        renderer.toneMappingExposure = 1.02 + s * 0.14;
        // Update scene subsystems
        terrainAndPond.update(elapsed);
        pavilionAndBridge.update(elapsed);
        foliageAndSkyline.update(elapsed, dt, r, s);
        charactersAndProps.update(elapsed);
        renderer.render(scene, camera);
    }
    animate();
    // Resize handler
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
    // Debug & Automated QA Hook (Stage 06)
    window.__SHINJUKU_DEBUG__ = {
        goToViewpoint,
        setWeather(sunlight, rain) {
            gameManager.setManualSunlight(sunlight);
            gameManager.setManualRain(rain);
            gameManager.sunlightCurrent = sunlight;
            gameManager.rainCurrent = rain;
        },
        startRhythm: () => gameManager.startRhythm(),
        setMode: (m) => gameManager.setMode(m),
        cycleUmbrella: () => gameManager.cycleUmbrella(),
        setWallpaperMode,
        getStats: () => ({
            drawCalls: renderer.info.render.drawCalls,
            triangles: renderer.info.render.triangles,
            sunlight: gameManager.sunlightCurrent,
            rain: gameManager.rainCurrent,
            mode: gameManager.mode,
            backend,
        }),
    };
}
void boot();
