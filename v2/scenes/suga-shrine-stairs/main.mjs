import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createWebGPUSceneRenderer } from '../_helpers/webgpu-renderer.mjs';
import { createShinkaiSkyMaterial } from './shaders/animeShaders.mjs';
import { buildSugaStaircase, getStairHeightAtZ } from './assets/sugaStaircase.mjs';
import { buildYotsuyaTown } from './assets/yotsuyaTown.mjs';
import { buildTravelersAndEasterEggs } from './assets/animeTravelers.mjs';
import { AnimeAudioEngine } from './utils/audioEngine.mjs';
import { MEMORY_CHAPTERS, SugaGameManager, } from './gameplay/gameManager.mjs';
// Stage 02 Frozen Acceptance Camera Presets
const CAMERA_PRESETS = {
    mid_stair_reunion: {
        pos: new THREE.Vector3(1.05, 5.15, -3.1),
        target: new THREE.Vector3(-0.1, 4.35, -10.8),
        fov: 48,
    },
    iconic_top_down: {
        pos: new THREE.Vector3(0.35, 9.25, -18.6),
        target: new THREE.Vector3(0.0, 3.3, 12.0),
        fov: 46,
    },
    lower_approach_up: {
        pos: new THREE.Vector3(0.45, 1.85, 4.4),
        target: new THREE.Vector3(0.0, 6.2, -15.0),
        fov: 50,
    },
    shrine_gate_overlook: {
        pos: new THREE.Vector3(-1.65, 9.5, -20.4),
        target: new THREE.Vector3(0.2, 4.2, 6.0),
        fov: 48,
    },
    side_alley_view: {
        pos: new THREE.Vector3(-2.65, 2.45, 11.8),
        target: new THREE.Vector3(0.4, 4.0, -7.5),
        fov: 50,
    },
};
function getRequiredElement(id) {
    const el = document.getElementById(id);
    if (!el) {
        throw new Error(`[suga-shrine-stairs] Missing required DOM element #${id}`);
    }
    return el;
}
async function boot() {
    // --- Core Scene Setup (WebGPU-first with automatic WebGL2 fallback) ---
    const canvas = getRequiredElement('scene-canvas');
    const { renderer, backend } = await createWebGPUSceneRenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance',
        toneMappingExposure: 1.08,
        shadowMapEnabled: true,
    });
    const scene = new THREE.Scene();
    const fogColorNoon = new THREE.Color(0x9fd4ff);
    const fogColorDusk = new THREE.Color(0xb8628a);
    const sceneFog = new THREE.FogExp2(fogColorNoon.getHex(), 0.0042);
    scene.fog = sceneFog;
    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.15, 600);
    camera.position.copy(CAMERA_PRESETS.mid_stair_reunion.pos);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.minPolarAngle = 0.22;
    controls.minDistance = 2.0;
    controls.maxDistance = 38.0;
    controls.target.copy(CAMERA_PRESETS.mid_stair_reunion.target);
    controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.update();
    // --- Custom Makoto Shinkai Sky Dome (TSL NodeMaterial) ---
    const skyMat = createShinkaiSkyMaterial();
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 24), skyMat);
    skyDome.name = 'shinkai_sky_dome';
    scene.add(skyDome);
    // --- Dual-Time Lighting Rig (Stage 05 Multi-Channel Calibrated) ---
    const hemiLight = new THREE.HemisphereLight(0x88ccff, 0x9c8f88, 0.95);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight(0xfffaf0, 2.05);
    sunLight.position.set(14, 28, 12);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 85;
    const sc = 24;
    sunLight.shadow.camera.left = -sc;
    sunLight.shadow.camera.right = sc;
    sunLight.shadow.camera.top = sc;
    sunLight.shadow.camera.bottom = -sc;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    // Soft pastel anime rim/bounce fill light (prevents harsh black shadows)
    const fillLight = new THREE.DirectionalLight(0xb8d8ff, 0.55);
    fillLight.position.set(-16, 12, -14);
    scene.add(fillLight);
    // --- Assemble Stage 04 Assets ---
    const staircase = buildSugaStaircase();
    scene.add(staircase.group);
    const town = buildYotsuyaTown();
    scene.add(town.group);
    const travelers = buildTravelersAndEasterEggs();
    scene.add(travelers.group);
    // --- Gameplay & Audio Engine ---
    const audio = new AnimeAudioEngine();
    // UI DOM References
    const elFlash = getRequiredElement('screen-flash');
    const elToast = getRequiredElement('toast-banner');
    const elStatFragments = getRequiredElement('stat-fragments');
    const elStatEggs = getRequiredElement('stat-eggs');
    const elBtnAudio = getRequiredElement('btn-audio');
    const elBtnModePuzzle = getRequiredElement('btn-mode-puzzle');
    const elBtnModePhoto = getRequiredElement('btn-mode-photo');
    const elPanelPuzzle = getRequiredElement('panel-puzzle');
    const elPanelPhoto = getRequiredElement('panel-photo');
    const elViewfinder = getRequiredElement('photo-viewfinder');
    const elVfRank = getRequiredElement('vf-rank');
    const elVfScoreText = getRequiredElement('vf-score-text');
    const elTimelineSlider = getRequiredElement('timeline-slider');
    const elPhotoTimeSlider = getRequiredElement('photo-time-slider');
    const elPhotoTimeVal = getRequiredElement('photo-time-val');
    const elPhotoFovSlider = getRequiredElement('photo-fov-slider');
    const elFovVal = getRequiredElement('fov-val');
    const elResonancePct = getRequiredElement('resonance-pct');
    const elResonanceFill = getRequiredElement('resonance-fill');
    const elPuzzleHint = getRequiredElement('puzzle-hint');
    const elBtnLockReunion = getRequiredElement('btn-lock-reunion');
    const elBtnShutter = getRequiredElement('btn-shutter');
    const elMemoryModal = getRequiredElement('memory-modal');
    const elMemoryTitle = getRequiredElement('memory-title');
    const elMemorySubtitle = getRequiredElement('memory-subtitle');
    const elMemoryQuote = getRequiredElement('memory-quote');
    const elBtnMemoryNext = getRequiredElement('btn-memory-next');
    const elPostcardModal = getRequiredElement('postcard-modal');
    const elPostcardImg = getRequiredElement('postcard-img');
    const elPostcardRank = getRequiredElement('postcard-rank');
    const elPostcardCaption = getRequiredElement('postcard-caption');
    const elBtnDownloadPhoto = getRequiredElement('btn-download-photo');
    const elBtnClosePostcard = getRequiredElement('btn-close-postcard');
    let toastTimer;
    function showToast(msg, duration = 3200) {
        elToast.textContent = msg;
        elToast.classList.remove('hidden');
        if (toastTimer !== undefined) {
            window.clearTimeout(toastTimer);
        }
        toastTimer = window.setTimeout(() => {
            elToast.classList.add('hidden');
        }, duration);
    }
    function triggerScreenFlash() {
        elFlash.classList.add('active');
        window.setTimeout(() => elFlash.classList.remove('active'), 110);
    }
    // Camera smooth transition state
    let camTransition = null;
    function goToCameraPreset(presetKey) {
        if (!presetKey || !(presetKey in CAMERA_PRESETS))
            return;
        const p = CAMERA_PRESETS[presetKey];
        camTransition = {
            startPos: camera.position.clone(),
            endPos: p.pos.clone(),
            startTarget: controls.target.clone(),
            endTarget: p.target.clone(),
            startFov: camera.fov,
            endFov: p.fov,
            t: 0,
        };
        document.querySelectorAll('.preset-chip').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.preset === presetKey);
        });
    }
    function syncChapterTabs() {
        document.querySelectorAll('.chap-btn').forEach((btn) => {
            const idx = Number(btn.dataset.chapter);
            const ch = MEMORY_CHAPTERS[idx];
            btn.classList.toggle('active', idx === game.activeChapterIndex);
            if (ch) {
                btn.classList.toggle('unlocked', game.unlockedFragments.has(ch.id));
            }
        });
        elPuzzleHint.textContent = game.getActiveChapter().hint;
    }
    const game = new SugaGameManager(audio, {
        onModeChange(newMode) {
            const isPhoto = newMode === 'photo';
            elBtnModePuzzle.classList.toggle('active', !isPhoto);
            elBtnModePhoto.classList.toggle('active', isPhoto);
            elBtnModePuzzle.setAttribute('aria-selected', String(!isPhoto));
            elBtnModePhoto.setAttribute('aria-selected', String(isPhoto));
            elPanelPuzzle.classList.toggle('hidden', isPhoto);
            elPanelPhoto.classList.toggle('hidden', !isPhoto);
            elViewfinder.classList.toggle('hidden', !isPhoto);
            if (isPhoto) {
                goToCameraPreset('iconic_top_down');
                elPhotoTimeSlider.value = String(Math.round(game.timelineT * 1000));
                showToast('📸 调整俯拍视角与天色，拍出「阶梯延伸向天际」名场面！');
            }
            else {
                camera.fov = 48;
                camera.updateProjectionMatrix();
                goToCameraPreset(game.getActiveChapter().cameraPreset);
            }
        },
        onChapterChange(chapter) {
            syncChapterTabs();
            goToCameraPreset(chapter.cameraPreset);
        },
        onFragmentUnlocked(chapter, count, total) {
            triggerScreenFlash();
            elStatFragments.textContent = `${count}/${total}`;
            syncChapterTabs();
            elMemoryTitle.textContent = `回忆碎片 ${chapter.roman} · ${chapter.title}`;
            elMemorySubtitle.textContent = chapter.subtitle;
            elMemoryQuote.textContent = chapter.quote;
            elMemoryModal.classList.remove('hidden');
        },
        onEasterEggFound(egg, isNew, count, total) {
            elStatEggs.textContent = `${count}/${total}`;
            triggerScreenFlash();
            showToast(`${isNew ? '🎀 发现致敬彩蛋：' : '🎀 再次观赏：'}${egg.title} — ${egg.desc}`, 4200);
        },
    });
    // --- UI Event Listeners ---
    elBtnModePuzzle.addEventListener('click', () => game.setMode('puzzle'));
    elBtnModePhoto.addEventListener('click', () => game.setMode('photo'));
    elBtnAudio.addEventListener('click', () => {
        const muted = audio.toggleMute();
        elBtnAudio.textContent = muted ? '🔇' : '🔊';
    });
    document.querySelectorAll('.preset-chip').forEach((btn) => {
        btn.addEventListener('click', () => goToCameraPreset(btn.dataset.preset));
    });
    document.querySelectorAll('.chap-btn').forEach((btn) => {
        btn.addEventListener('click', () => game.setChapter(Number(btn.dataset.chapter)));
    });
    elTimelineSlider.addEventListener('input', (e) => {
        const target = e.target;
        const t = Number(target.value) / 1000;
        game.setTimeline(t, true);
        elPhotoTimeSlider.value = target.value;
    });
    elPhotoTimeSlider.addEventListener('input', (e) => {
        const target = e.target;
        const t = Number(target.value) / 1000;
        game.setTimeline(t, true);
        elTimelineSlider.value = target.value;
    });
    elPhotoFovSlider.addEventListener('input', (e) => {
        const target = e.target;
        const fov = Number(target.value);
        camera.fov = fov;
        camera.updateProjectionMatrix();
        elFovVal.textContent = `${Math.round(78 - fov * 0.65)}mm`;
    });
    elBtnLockReunion.addEventListener('click', () => {
        game.triggerReunionUnlock();
    });
    elBtnMemoryNext.addEventListener('click', () => {
        elMemoryModal.classList.add('hidden');
        // Advance to next locked chapter if available
        const nextIdx = MEMORY_CHAPTERS.findIndex((c) => !game.unlockedFragments.has(c.id));
        if (nextIdx !== -1) {
            game.setChapter(nextIdx);
        }
        else {
            showToast('✦ 全部 3 枚回忆碎片已收集完成！试试切换「定格拍照」或寻找 2 个彩蛋吧！', 4500);
        }
    });
    // Mode A Shutter Capture (hides interactive discovery ring for clean postcard output)
    elBtnShutter.addEventListener('click', () => {
        audio.playShutterSound();
        triggerScreenFlash();
        const prevHaloVis = travelers.redCord.halo.visible;
        travelers.redCord.halo.visible = false;
        renderer.render(scene, camera);
        const dataUrl = renderer.domElement.toDataURL('image/png');
        travelers.redCord.halo.visible = prevHaloVis;
        const evalRes = game.evaluatePhotoComposition(camera, game.timelineT, skyMat.uniforms.uCloudDrift.value);
        elPostcardImg.src = dataUrl;
        elPostcardRank.textContent = evalRes.rank;
        elPostcardCaption.textContent = `综合构图 ${evalRes.total} 分 · ${evalRes.comment}`;
        elBtnDownloadPhoto.href = dataUrl;
        elPostcardModal.classList.remove('hidden');
    });
    elBtnClosePostcard.addEventListener('click', () => {
        elPostcardModal.classList.add('hidden');
    });
    // Keyboard shortcuts for desktop accessibility
    window.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') {
            const nextT = Math.max(0, game.timelineT - 0.025);
            game.setTimeline(nextT, true);
            elTimelineSlider.value = String(Math.round(nextT * 1000));
        }
        else if (e.key === 'ArrowRight') {
            const nextT = Math.min(1, game.timelineT + 0.025);
            game.setTimeline(nextT, true);
            elTimelineSlider.value = String(Math.round(nextT * 1000));
        }
    });
    // --- Mobile Tap / Click Raycasting for 3D Easter Eggs ---
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = new THREE.Vector2();
    const interactiveHits = [travelers.redCord.hitMesh, town.comet.hitMesh];
    canvas.addEventListener('pointerdown', (e) => {
        audio.ensureContext();
        pointerDownPos.set(e.clientX, e.clientY);
    });
    canvas.addEventListener('pointerup', (e) => {
        const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        if (dist > 12)
            return; // Ignore orbit drags
        const ndc = new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(interactiveHits, false);
        const firstHit = hits[0];
        if (firstHit) {
            const eggId = firstHit.object.userData?.easterEggId;
            if (eggId) {
                game.discoverEasterEgg(eggId);
            }
        }
    });
    // --- Dynamic Dual-Time Lighting & Atmosphere Update ---
    const noonSunPos = new THREE.Vector3(14, 28, 12);
    const duskSunPos = new THREE.Vector3(18, 9.5, 28);
    const noonSunCol = new THREE.Color(0xfffaf0);
    const duskSunCol = new THREE.Color(0xff8c62);
    const noonHemiSky = new THREE.Color(0x7ac6ff);
    const duskHemiSky = new THREE.Color(0xb85ca8);
    const noonHemiGround = new THREE.Color(0xb6ada5);
    const duskHemiGround = new THREE.Color(0x4c2d4a);
    const noonFillCol = new THREE.Color(0xb8dcff);
    const duskFillCol = new THREE.Color(0xff9cc8);
    const skylineNoonCol = new THREE.Color(0x7e9bc7);
    const skylineDuskCol = new THREE.Color(0x633c6e);
    function applyTimeAtmosphere(t, elapsed) {
        skyMat.uniforms.uTime.value = elapsed;
        skyMat.uniforms.uTwilight.value = t;
        skyMat.uniforms.uCloudDrift.value = elapsed * 0.14;
        // Sweep sun direction smoothly from high Noon to low Kataware-doki Sunset
        sunLight.position.lerpVectors(noonSunPos, duskSunPos, t);
        sunLight.color.lerpColors(noonSunCol, duskSunCol, t);
        sunLight.intensity = THREE.MathUtils.lerp(2.1, 1.85, t);
        skyMat.uniforms.uSunDir.value.copy(sunLight.position).normalize();
        hemiLight.color.lerpColors(noonHemiSky, duskHemiSky, t);
        hemiLight.groundColor.lerpColors(noonHemiGround, duskHemiGround, t);
        hemiLight.intensity = THREE.MathUtils.lerp(0.95, 0.88, t);
        fillLight.color.lerpColors(noonFillCol, duskFillCol, t);
        fillLight.intensity = THREE.MathUtils.lerp(0.52, 0.72, t);
        sceneFog.color.lerpColors(fogColorNoon, fogColorDusk, t);
        sceneFog.density = THREE.MathUtils.lerp(0.0038, 0.0048, t);
        town.skylineMat.color.lerpColors(skylineNoonCol, skylineDuskCol, t);
        // Warm house windows (crisp emissiveMap) & shrine lanterns fade on as dusk deepens
        const glowFactor = THREE.MathUtils.smoothstep(t, 0.45, 0.90);
        for (const m of town.windowGlowMats) {
            m.emissiveIntensity = glowFactor * 1.15;
        }
        staircase.lanternGlowMat.emissiveIntensity = 0.15 + glowFactor * 1.65;
        // Splitting Comet blazes vividly in Kataware-doki, subtle crystalline whisper in late afternoon
        const cometAlpha = THREE.MathUtils.smoothstep(t, 0.36, 0.82);
        for (const cm of town.comet.materials) {
            cm.uniforms.uTime.value = elapsed;
            cm.uniforms.uOpacity.value = cometAlpha * 0.95;
        }
        town.comet.coreMat.opacity = cometAlpha;
        town.comet.group.visible = cometAlpha > 0.02;
        // Photo mode time label
        if (t < 0.35)
            elPhotoTimeVal.textContent = '晴朗正午';
        else if (t < 0.68)
            elPhotoTimeVal.textContent = '黄金午后';
        else
            elPhotoTimeVal.textContent = '逢魔时刻';
    }
    // --- Resize Handler ---
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
    // --- Main Animation Loop ---
    const clock = new THREE.Clock();
    let lastPhotoEvalAt = 0;
    function animate() {
        requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.elapsedTime;
        // Smooth camera preset transition
        if (camTransition) {
            camTransition.t = Math.min(1, camTransition.t + dt * 2.2);
            const e = 1 - Math.pow(1 - camTransition.t, 3);
            camera.position.lerpVectors(camTransition.startPos, camTransition.endPos, e);
            controls.target.lerpVectors(camTransition.startTarget, camTransition.endTarget, e);
            camera.fov = THREE.MathUtils.lerp(camTransition.startFov, camTransition.endFov, e);
            camera.updateProjectionMatrix();
            if (camTransition.t >= 1)
                camTransition = null;
        }
        controls.update();
        // Stage 02 Collision Guard: Prevent camera from ever clipping below staircase or street
        const minCamY = getStairHeightAtZ(camera.position.z) + 0.85;
        if (camera.position.y < minCamY) {
            camera.position.y = minCamY;
        }
        // Update gameplay & resonance
        const state = game.update(dt);
        // Update dual-time atmosphere
        applyTimeAtmosphere(game.timelineT, elapsed);
        // Update anime travelers & braided red cord
        travelers.update(elapsed, game.timelineT, state.resonance, state.chapter);
        // Update Puzzle HUD meters
        const pct = Math.round(state.resonance * 100);
        elResonancePct.textContent = `${pct}%`;
        elResonanceFill.style.width = `${pct}%`;
        const showCta = game.mode === 'puzzle' &&
            state.resonance > 0.72 &&
            !game.unlockedFragments.has(state.chapter.id);
        elBtnLockReunion.classList.toggle('hidden', !showCta);
        // Periodic Mode A composition readout
        if (game.mode === 'photo' && elapsed - lastPhotoEvalAt > 0.18) {
            lastPhotoEvalAt = elapsed;
            const ev = game.evaluatePhotoComposition(camera, game.timelineT, skyMat.uniforms.uCloudDrift.value);
            elVfRank.textContent = ev.rank;
            elVfScoreText.textContent = `构图 ${ev.total} · ${ev.comment}`;
        }
        renderer.render(scene, camera);
    }
    syncChapterTabs();
    applyTimeAtmosphere(game.timelineT, 0);
    animate();
    // Expose clean QA inspection hook for Stage 06 verification
    window.__SUGA_DEBUG__ = {
        setPreset: goToCameraPreset,
        setTimeline: (t) => {
            game.setTimeline(t, false);
            elTimelineSlider.value = String(Math.round(t * 1000));
            elPhotoTimeSlider.value = String(Math.round(t * 1000));
        },
        setMode: (m) => game.setMode(m),
        setChapter: (i) => game.setChapter(i),
        discoverEgg: (id) => game.discoverEasterEgg(id),
        getStats: () => ({
            mode: game.mode,
            timelineT: game.timelineT,
            resonance: game.resonance,
            unlockedFragments: Array.from(game.unlockedFragments),
            discoveredEggs: Array.from(game.discoveredEggs),
            backend,
            drawCalls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
        }),
    };
}
void boot();
