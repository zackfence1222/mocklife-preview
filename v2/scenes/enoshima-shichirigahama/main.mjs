import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createWebGPUSceneRenderer } from '../_helpers/webgpu-renderer.mjs';
import { buildTerrainAndCoast, getRouteElevation, } from './assets/terrainAndCoast.mjs';
import { buildBridgeAndNakamise } from './assets/bridgeAndNakamise.mjs';
import { buildShrineAndLighthouse } from './assets/shrineAndLighthouse.mjs';
import { buildCatsKitesAndEggs, } from './assets/catsKitesAndEggs.mjs';
import { EnoshimaGameManager, } from './gameplay/gameManager.mjs';
import { EnoshimaAudioEngine } from './utils/audioEngine.mjs';
// =========================================================================
// CAMERA PRESETS (Frozen Stage 02 Route + Holdout Views)
// =========================================================================
const CAMERA_PRESETS = {
    long_scroll_overview: {
        label: '长卷全景',
        pos: [38, 22, 46],
        target: [0, 11, -18],
    },
    beach_sunset: {
        label: '夕阳沙滩',
        pos: [-16, 4.2, 82],
        target: [-6, 1.8, 66],
    },
    benten_bridge: {
        label: '跨海大桥',
        pos: [0.6, 5.2, 54],
        target: [0, 7.5, -12],
    },
    nakamise_street: {
        label: '仲见世通',
        pos: [0.4, 5.4, 18.2],
        target: [0, 6.4, -18],
    },
    shrine_steps: {
        label: '神社石阶',
        pos: [0.5, 9.5, -19.5],
        target: [0, 15.8, -50],
    },
    sea_candle_deck: {
        label: '海烛展望',
        pos: [22, 28.0, -26],
        target: [-1, 34.0, -68],
    },
    // Holdout QA viewpoints
    holdout_bridge_side: {
        label: 'QA桥侧',
        pos: [28, 12, 42],
        target: [0, 7, -8],
    },
    holdout_lookback: {
        label: 'QA回望',
        pos: [-1.2, 23.8, -53],
        target: [0, 5.5, 46],
    },
};
// =========================================================================
// TIME-OF-DAY PRESETS (Stage 05 Multi-Channel Calibrated Lighting)
// =========================================================================
const TIME_PRESETS = {
    sunset: {
        label: '湘南夕阳',
        sunDir: [-0.82, 0.22, -0.52],
        sunColor: 0xffb36b,
        sunIntensity: 2.35,
        hemiSky: 0xff9e7d,
        hemiGround: 0x47365e,
        hemiIntensity: 1.05,
        ambientColor: 0x6b4875,
        ambientIntensity: 0.42,
        fogColor: 0xf09f7a,
        fogDensity: 0.0021,
        sky: {
            zenith: '#273578',
            upperMid: '#8e518d',
            mid: '#f47c5d',
            horizon: '#ffd48d',
            sun: '#fff9db',
            halo: '#ffaa5b',
            cloudTint: '#ffe2b8',
            cloudShadow: '#7a4d7d',
            stars: 0.22,
        },
        ocean: {
            shallow: '#2a9ab0',
            mid: '#20508c',
            deep: '#19285e',
            foam: '#ffeed8',
            sparkle: '#ffdd96',
            horizon: '#f7b585',
        },
        cloudColor: 0xffead1,
        cloudEmissive: 0xff9661,
        lanternIntensity: 0.85,
        beamOpacity: 0.22,
        towerRingColor: 0x80e5ff,
    },
    afternoon: {
        label: '青春晴午',
        sunDir: [-0.55, 0.68, -0.48],
        sunColor: 0xfff8e6,
        sunIntensity: 2.45,
        hemiSky: 0x8fd6ff,
        hemiGround: 0x4c7a80,
        hemiIntensity: 1.15,
        ambientColor: 0x8ac4ff,
        ambientIntensity: 0.45,
        fogColor: 0xc2ebff,
        fogDensity: 0.0014,
        sky: {
            zenith: '#146ce0',
            upperMid: '#3798f2',
            mid: '#6ec4ff',
            horizon: '#d8f6ff',
            sun: '#fffdf0',
            halo: '#ffe9b0',
            cloudTint: '#ffffff',
            cloudShadow: '#8bbde8',
            stars: 0.0,
        },
        ocean: {
            shallow: '#2ad1de',
            mid: '#1487de',
            deep: '#0d4fa6',
            foam: '#f7feff',
            sparkle: '#fffbe6',
            horizon: '#c8f1ff',
        },
        cloudColor: 0xffffff,
        cloudEmissive: 0x99ccff,
        lanternIntensity: 0.22,
        beamOpacity: 0.04,
        towerRingColor: 0xdcf7ff,
    },
    dusk: {
        label: '逢魔蓝调',
        sunDir: [-0.88, 0.07, -0.46],
        sunColor: 0xd97398,
        sunIntensity: 1.35,
        hemiSky: 0x5c5b9e,
        hemiGround: 0x221b38,
        hemiIntensity: 0.88,
        ambientColor: 0x3b3366,
        ambientIntensity: 0.52,
        fogColor: 0x4a3e73,
        fogDensity: 0.0025,
        sky: {
            zenith: '#11163b',
            upperMid: '#2d2866',
            mid: '#703d78',
            horizon: '#d97a73',
            sun: '#ffd1a8',
            halo: '#e06c75',
            cloudTint: '#c47c99',
            cloudShadow: '#2b244d',
            stars: 0.85,
        },
        ocean: {
            shallow: '#225978',
            mid: '#183263',
            deep: '#0e1738',
            foam: '#d1c2e0',
            sparkle: '#ffb88c',
            horizon: '#8a597d',
        },
        cloudColor: 0xc89cb8,
        cloudEmissive: 0x5e3866,
        lanternIntensity: 1.45,
        beamOpacity: 0.36,
        towerRingColor: 0x5ef2ff,
    },
};
function requireElement(id) {
    const el = document.getElementById(id);
    if (!el)
        throw new Error(`Missing required element #${id}`);
    return el;
}
async function boot() {
    // =========================================================================
    // RENDERER, SCENE, CAMERA & CONTROLS (WebGPU-first with WebGL2 fallback)
    // =========================================================================
    const canvas = requireElement('scene-canvas');
    const { renderer } = await createWebGPUSceneRenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance',
        toneMappingExposure: 1.08,
        shadowMapEnabled: true,
    });
    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0xf09f7a, 0.0021);
    scene.fog = fog;
    const camera = new THREE.PerspectiveCamera(window.innerWidth / window.innerHeight < 0.85 ? 60 : 48, window.innerWidth / window.innerHeight, 0.25, 1600);
    scene.add(camera); // needed so foreground held Tako Senbei attaches cleanly to camera
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.72;
    controls.zoomSpeed = 1.15;
    controls.panSpeed = 0.85;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 2.0;
    controls.maxDistance = 150.0;
    controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
    };
    // =========================================================================
    // LIGHTING RIG
    // =========================================================================
    const sunLight = new THREE.DirectionalLight(0xffb36b, 2.35);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 260;
    const d = 95;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0006;
    scene.add(sunLight);
    const hemiLight = new THREE.HemisphereLight(0xff9e7d, 0x47365e, 1.05);
    scene.add(hemiLight);
    const ambientLight = new THREE.AmbientLight(0x6b4875, 0.42);
    scene.add(ambientLight);
    // =========================================================================
    // BUILD ALL 3D SCENE MODULES
    // =========================================================================
    const terrain = buildTerrainAndCoast();
    scene.add(terrain.root);
    const bridgeAndNakamise = buildBridgeAndNakamise();
    scene.add(bridgeAndNakamise.root);
    const shrineAndLighthouse = buildShrineAndLighthouse();
    scene.add(shrineAndLighthouse.root);
    const wildlife = buildCatsKitesAndEggs();
    scene.add(wildlife.root);
    const audio = new EnoshimaAudioEngine();
    // =========================================================================
    // CAMERA SMOOTH TRANSITION HELPER
    // =========================================================================
    let camTween = null;
    function flyCameraTo(posArr, targetArr, duration = 0.9) {
        camTween = {
            startPos: camera.position.clone(),
            endPos: new THREE.Vector3(posArr[0], posArr[1], posArr[2]),
            startTarget: controls.target.clone(),
            endTarget: new THREE.Vector3(targetArr[0], targetArr[1], targetArr[2]),
            t: 0,
            duration,
        };
    }
    function setPresetView(presetKey, instant = false) {
        const p = CAMERA_PRESETS[presetKey];
        if (!p)
            return;
        if (instant) {
            camTween = null;
            camera.position.set(p.pos[0], p.pos[1], p.pos[2]);
            controls.target.set(p.target[0], p.target[1], p.target[2]);
            controls.update();
        }
        else {
            flyCameraTo(p.pos, p.target, 0.85);
        }
        document.querySelectorAll('.view-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.view === presetKey);
        });
    }
    // =========================================================================
    // TIME-OF-DAY APPLICATION
    // =========================================================================
    function applyTimeOfDay(key) {
        const t = TIME_PRESETS[key];
        if (!t)
            return;
        const sDir = new THREE.Vector3(t.sunDir[0], t.sunDir[1], t.sunDir[2]).normalize();
        sunLight.position.copy(sDir).multiplyScalar(135);
        sunLight.color.setHex(t.sunColor);
        sunLight.intensity = t.sunIntensity;
        hemiLight.color.setHex(t.hemiSky);
        hemiLight.groundColor.setHex(t.hemiGround);
        hemiLight.intensity = t.hemiIntensity;
        ambientLight.color.setHex(t.ambientColor);
        ambientLight.intensity = t.ambientIntensity;
        fog.color.setHex(t.fogColor);
        fog.density = t.fogDensity;
        // Sky uniforms
        const su = terrain.skyMat.uniforms;
        su.uSunDir.value.copy(sDir);
        su.uZenithColor.value.set(t.sky.zenith);
        su.uUpperMidColor.value.set(t.sky.upperMid);
        su.uMidSkyColor.value.set(t.sky.mid);
        su.uHorizonColor.value.set(t.sky.horizon);
        su.uSunColor.value.set(t.sky.sun);
        su.uSunHaloColor.value.set(t.sky.halo);
        su.uCloudTint.value.set(t.sky.cloudTint);
        su.uCloudShadow.value.set(t.sky.cloudShadow);
        su.uStarIntensity.value = t.sky.stars;
        // Ocean uniforms
        const ou = terrain.oceanMat.uniforms;
        ou.uSunDir.value.copy(sDir);
        ou.uShallowColor.value.set(t.ocean.shallow);
        ou.uMidColor.value.set(t.ocean.mid);
        ou.uDeepColor.value.set(t.ocean.deep);
        ou.uFoamColor.value.set(t.ocean.foam);
        ou.uSparkleColor.value.set(t.ocean.sparkle);
        ou.uHorizonColor.value.set(t.ocean.horizon);
        terrain.cloudMat.color.setHex(t.cloudColor);
        terrain.cloudMat.emissive.setHex(t.cloudEmissive);
        bridgeAndNakamise.lanternMaterials.forEach((m) => {
            m.emissiveIntensity = t.lanternIntensity;
        });
        shrineAndLighthouse.beamMat.opacity = t.beamOpacity;
        shrineAndLighthouse.towerLightRingMat.color.setHex(t.towerRingColor);
        document.querySelectorAll('.time-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.time === key);
        });
    }
    // =========================================================================
    // UI DOM ELEMENTS & GAME MANAGER WIRING
    // =========================================================================
    const toastEl = requireElement('toast');
    let toastTimeout;
    function showToast(msg, variant = '') {
        toastEl.textContent = msg;
        toastEl.className = `toast show ${variant}`;
        if (toastTimeout !== undefined)
            clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => {
            toastEl.classList.remove('show');
        }, 3400);
    }
    const elCatsCount = requireElement('count-cats');
    const elSenbeiCount = requireElement('count-senbei');
    const elStickersCount = requireElement('count-stickers');
    const elEggsCount = requireElement('count-eggs');
    const elTotalProgress = requireElement('total-progress');
    const elMobileProgress = document.getElementById('mobile-progress');
    const elMobileQuickBar = document.getElementById('mobile-quick-bar');
    const elTouchJoystick = document.getElementById('touch-joystick');
    const elJoystickKnob = document.getElementById('joystick-knob');
    const elChecklistItems = requireElement('checklist-items');
    const elVictoryModal = requireElement('victory-modal');
    const elKdHud = requireElement('kite-dodge-hud');
    const elKdHp = requireElement('kd-hp');
    const elKdWave = requireElement('kd-wave');
    const elKdScore = requireElement('kd-score');
    const elKdStatus = requireElement('kd-status');
    const elKdBanner = requireElement('kd-banner');
    const elModeToggleBtn = requireElement('btn-mode-toggle');
    const elHiddenHud = requireElement('hidden-object-panel');
    function renderChecklist(progress) {
        elCatsCount.textContent = `${progress.catsFound}/${progress.catsTotal}`;
        elSenbeiCount.textContent = `${progress.senbeiFound}/${progress.senbeiTotal}`;
        elStickersCount.textContent = `${progress.stickersFound}/${progress.stickersTotal}`;
        elEggsCount.textContent = `${progress.eggsFound}/${progress.eggsTotal}`;
        elTotalProgress.textContent = `${progress.found} / ${progress.total}`;
        if (elMobileProgress) {
            elMobileProgress.textContent = `${progress.found}/${progress.total}`;
        }
        elChecklistItems.innerHTML = wildlife.collectibles
            .map((c) => {
            const icon = c.category === 'cat'
                ? '🐱'
                : c.category === 'senbei'
                    ? '🦅'
                    : c.category === 'sticker'
                        ? '🎸'
                        : '✨';
            return `<div class="cl-item ${c.found ? 'found' : ''}" data-id="${c.id}">
        <span class="cl-icon">${icon}</span>
        <span class="cl-name">${c.name}</span>
        <span class="cl-zone">${c.found ? '✓' : c.zone}</span>
      </div>`;
        })
            .join('');
    }
    const game = new EnoshimaGameManager({
        scene,
        camera,
        collectibles: wildlife.collectibles,
        audio,
        callbacks: {
            onItemFound(item, progress) {
                renderChecklist(progress);
                showToast(`🎉 发现【${item.name}】！ (${progress.found}/${progress.total})`, 'success');
            },
            onAllFound() {
                elVictoryModal.classList.add('open');
            },
            onHintTriggered(item, targetWorld) {
                showToast(`💡 提示：${item.hint}`, 'hint');
                if (item.cameraPos) {
                    flyCameraTo(item.cameraPos, [targetWorld.x, targetWorld.y, targetWorld.z], 0.95);
                }
            },
            onKiteDodgeUpdate(state, msg) {
                elKdHp.textContent =
                    '🍘'.repeat(Math.max(0, state.hp)) +
                        '✖'.repeat(Math.max(0, 3 - state.hp));
                elKdWave.textContent = `${state.wave} / ${state.maxWaves}`;
                elKdScore.textContent = `${state.score}`;
                elKdStatus.textContent = msg;
            },
            onKiteDodgeFeedback(text, kind, state) {
                elKdHp.textContent =
                    '🍘'.repeat(Math.max(0, state.hp)) +
                        '✖'.repeat(Math.max(0, 3 - state.hp));
                elKdScore.textContent = `${state.score}`;
                elKdBanner.textContent = text;
                elKdBanner.className = `kd-banner show ${kind}`;
                setTimeout(() => elKdBanner.classList.remove('show'), 950);
            },
            onKiteDodgeFinish(won, state) {
                const rank = state.score >= 2200
                    ? 'S · 仙贝守护神'
                    : state.score >= 1300
                        ? 'A · 湘南老鹰克星'
                        : 'B · 惊险保住仙贝';
                elKdStatus.textContent = won
                    ? `🏆 通关！最终得分 ${state.score}（评级：${rank}）`
                    : `🦅 章鱼仙贝被老鹰吃光啦… 得分 ${state.score}，再试一次吧！`;
                showToast(won
                    ? `🏆 保护章鱼仙贝成功！评级：${rank}`
                    : '🦅 仙贝被抢光啦！点击重新挑战', won ? 'success' : 'hint');
            },
        },
    });
    renderChecklist(game.getProgress());
    // =========================================================================
    // POINTER & MULTI-TOUCH RAYCASTING (Hidden Object Tap & Kite-Dodge Action)
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const hitMeshes = wildlife.collectibles.map((c) => c.hitbox);
    function spawnTapRipple(x, y, isHit = false) {
        const el = document.createElement('div');
        el.className = `tap-ripple${isHit ? ' hit' : ''}`;
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 440);
    }
    function raycastCollectibleAt(clientX, clientY, forgivingTouch = false) {
        const offsets = forgivingTouch
            ? [
                [0, 0],
                [16, 0],
                [-16, 0],
                [0, 16],
                [0, -16],
            ]
            : [[0, 0]];
        for (const [ox, oy] of offsets) {
            pointer.x = ((clientX + ox) / window.innerWidth) * 2 - 1;
            pointer.y = -((clientY + oy) / window.innerHeight) * 2 + 1;
            raycaster.setFromCamera(pointer, camera);
            const hits = raycaster.intersectObjects(hitMeshes, false);
            const firstHit = hits[0];
            if (firstHit) {
                const id = firstHit.object.userData.collectibleId;
                if (id)
                    return id;
            }
        }
        return null;
    }
    const activeCanvasPointers = new Set();
    let hadMultiTouch = false;
    let pointerDownPos = { x: 0, y: 0 };
    canvas.addEventListener('pointerdown', (e) => {
        camTween = null; // Let user immediately take over camera on touch/drag
        activeCanvasPointers.add(e.pointerId);
        if (activeCanvasPointers.size > 1) {
            hadMultiTouch = true;
        }
        else {
            hadMultiTouch = false;
            pointerDownPos = { x: e.clientX, y: e.clientY };
        }
        // In Kite-Dodge mode, immediate tap/click triggers dodge for zero latency!
        if (game.mode === 'kite_dodge' && game.kdState.running) {
            spawnTapRipple(e.clientX, e.clientY, true);
            navigator.vibrate?.(15);
            game.handleKiteDodgeAction();
        }
    });
    canvas.addEventListener('pointercancel', (e) => {
        activeCanvasPointers.delete(e.pointerId);
    });
    canvas.addEventListener('pointerup', (e) => {
        activeCanvasPointers.delete(e.pointerId);
        if (game.mode !== 'hidden_object')
            return;
        if (hadMultiTouch) {
            if (activeCanvasPointers.size === 0)
                hadMultiTouch = false;
            return;
        }
        const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        const isTouch = e.pointerType === 'touch';
        const tapThreshold = isTouch ? 16 : 7;
        if (dist > tapThreshold)
            return; // was an orbit drag
        const hitId = raycastCollectibleAt(e.clientX, e.clientY, isTouch);
        if (hitId) {
            const collected = game.tryCollectById(hitId);
            if (isTouch)
                spawnTapRipple(e.clientX, e.clientY, Boolean(collected));
            if (collected)
                navigator.vibrate?.(22);
        }
        else if (isTouch) {
            spawnTapRipple(e.clientX, e.clientY, false);
        }
    });
    // =========================================================================
    // VIRTUAL TOUCH THUMBSTICK (Left-Thumb Stroll, Multi-Touch Safe)
    // =========================================================================
    const joyState = { active: false, pointerId: null, x: 0, y: 0, maxRadius: 26 };
    function updateJoystickFromEvent(e) {
        if (!elTouchJoystick || !elJoystickKnob)
            return;
        const base = elTouchJoystick.querySelector('.joystick-base');
        if (!base)
            return;
        const rect = base.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        let dx = e.clientX - cx;
        let dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > joyState.maxRadius) {
            dx = (dx / dist) * joyState.maxRadius;
            dy = (dy / dist) * joyState.maxRadius;
        }
        joyState.x = dx / joyState.maxRadius;
        joyState.y = dy / joyState.maxRadius;
        elJoystickKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    }
    function resetJoystick() {
        joyState.active = false;
        joyState.pointerId = null;
        joyState.x = 0;
        joyState.y = 0;
        if (elJoystickKnob) {
            elJoystickKnob.style.transform = 'translate3d(0, 0, 0)';
        }
    }
    elTouchJoystick?.addEventListener('pointerdown', (e) => {
        if (game.mode !== 'hidden_object')
            return;
        e.stopPropagation();
        camTween = null;
        joyState.active = true;
        joyState.pointerId = e.pointerId;
        elTouchJoystick.setPointerCapture?.(e.pointerId);
        updateJoystickFromEvent(e);
    });
    elTouchJoystick?.addEventListener('pointermove', (e) => {
        if (!joyState.active || e.pointerId !== joyState.pointerId)
            return;
        e.stopPropagation();
        updateJoystickFromEvent(e);
    });
    elTouchJoystick?.addEventListener('pointerup', (e) => {
        if (e.pointerId !== joyState.pointerId)
            return;
        e.stopPropagation();
        resetJoystick();
    });
    elTouchJoystick?.addEventListener('pointercancel', (e) => {
        if (e.pointerId !== joyState.pointerId)
            return;
        resetJoystick();
    });
    function closeMobileDrawer() {
        elHiddenHud.classList.remove('mobile-open');
        elMobileQuickBar?.classList.remove('drawer-open');
        elTouchJoystick?.classList.remove('drawer-open');
    }
    // Tap any unfound item in the checklist to glide & highlight it!
    elChecklistItems.addEventListener('click', (e) => {
        const target = e.target instanceof Element ? e.target : null;
        const row = target?.closest('.cl-item');
        if (!row || row.classList.contains('found'))
            return;
        const id = row.dataset.id;
        if (id) {
            closeMobileDrawer();
            game.triggerHint(id);
        }
    });
    // Swipe-down gesture on mobile bottom sheet header to dismiss
    let sheetSwipeStartY = null;
    elHiddenHud.addEventListener('touchstart', (e) => {
        if (window.innerWidth > 768)
            return;
        const target = e.target instanceof Element ? e.target : null;
        if (target?.closest('.checklist-items'))
            return; // let list scroll natively
        const firstTouch = e.touches[0];
        if (firstTouch)
            sheetSwipeStartY = firstTouch.clientY;
    }, { passive: true });
    elHiddenHud.addEventListener('touchend', (e) => {
        if (sheetSwipeStartY === null)
            return;
        const changedTouch = e.changedTouches[0];
        if (!changedTouch) {
            sheetSwipeStartY = null;
            return;
        }
        const dy = changedTouch.clientY - sheetSwipeStartY;
        sheetSwipeStartY = null;
        if (dy > 42)
            closeMobileDrawer();
    }, { passive: true });
    canvas.addEventListener('pointermove', (e) => {
        if (game.mode !== 'hidden_object') {
            canvas.style.cursor = 'pointer';
            return;
        }
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(hitMeshes, false);
        const unfoundHit = hits.find((h) => {
            const c = wildlife.collectibles.find((x) => x.id === h.object.userData.collectibleId);
            return Boolean(c && !c.found);
        });
        canvas.style.cursor = unfoundHit ? 'pointer' : 'grab';
    });
    // Keyboard support: Space for Kite-Dodge, WASD for gentle stroll
    const keysDown = new Set();
    window.addEventListener('keydown', (e) => {
        keysDown.add(e.code);
        if (e.code === 'Space' && game.mode === 'kite_dodge') {
            e.preventDefault();
            game.handleKiteDodgeAction();
        }
    });
    window.addEventListener('keyup', (e) => keysDown.delete(e.code));
    // =========================================================================
    // BUTTON LISTENERS
    // =========================================================================
    function enterKiteDodgeMode() {
        camTween = null;
        controls.enabled = false;
        resetJoystick();
        closeMobileDrawer();
        toastEl.classList.remove('show');
        elHiddenHud.classList.add('hidden');
        elMobileQuickBar?.classList.add('hidden');
        elTouchJoystick?.classList.add('hidden');
        elKdHud.classList.remove('hidden');
        elModeToggleBtn.textContent =
            window.innerWidth <= 768 ? '🗺️ 返回寻物' : '🗺️ 返回长卷寻物';
        elModeToggleBtn.classList.add('active');
        game.startKiteDodge();
    }
    function exitKiteDodgeMode() {
        game.stopKiteDodge();
        controls.enabled = true;
        elKdHud.classList.add('hidden');
        elHiddenHud.classList.remove('hidden');
        elMobileQuickBar?.classList.remove('hidden');
        elTouchJoystick?.classList.remove('hidden');
        elModeToggleBtn.textContent =
            window.innerWidth <= 768 ? '🦅 仙贝作战' : '🦅 保护仙贝大作战';
        elModeToggleBtn.classList.remove('active');
        setPresetView('long_scroll_overview');
    }
    document.querySelectorAll('.view-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            if (game.mode === 'kite_dodge')
                exitKiteDodgeMode();
            const view = btn.dataset.view;
            if (view)
                setPresetView(view);
        });
    });
    document.querySelectorAll('.time-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const timeKey = btn.dataset.time;
            if (timeKey)
                applyTimeOfDay(timeKey);
        });
    });
    function triggerHintAction() {
        if (game.mode === 'kite_dodge')
            exitKiteDodgeMode();
        closeMobileDrawer();
        const item = game.triggerHint();
        if (!item)
            showToast('✨ 所有 15 个目标已全部集齐！', 'success');
    }
    requireElement('btn-hint').addEventListener('click', triggerHintAction);
    document
        .getElementById('btn-mobile-hint')
        ?.addEventListener('click', triggerHintAction);
    document
        .getElementById('btn-mobile-drawer')
        ?.addEventListener('click', () => {
        const open = elHiddenHud.classList.toggle('mobile-open');
        elMobileQuickBar?.classList.toggle('drawer-open', open);
        elTouchJoystick?.classList.toggle('drawer-open', open);
    });
    document
        .getElementById('btn-close-sheet')
        ?.addEventListener('click', closeMobileDrawer);
    const audioBtn = requireElement('btn-audio');
    function updateAudioButtonLabel(on) {
        const isMobile = window.innerWidth <= 768;
        audioBtn.textContent = isMobile
            ? on
                ? '🔊 音效'
                : '🔇 静音'
            : on
                ? '🔊 海风音效: 开'
                : '🔇 海风音效: 关';
        audioBtn.classList.toggle('active', on);
    }
    updateAudioButtonLabel(false);
    audioBtn.addEventListener('click', () => {
        const on = audio.toggleMute();
        updateAudioButtonLabel(on);
    });
    if (window.innerWidth <= 768) {
        elModeToggleBtn.textContent = '🦅 仙贝作战';
    }
    elModeToggleBtn.addEventListener('click', () => {
        if (game.mode === 'hidden_object')
            enterKiteDodgeMode();
        else
            exitKiteDodgeMode();
    });
    requireElement('btn-kd-action').addEventListener('click', () => {
        game.handleKiteDodgeAction();
    });
    requireElement('btn-kd-restart').addEventListener('click', () => {
        game.startKiteDodge();
    });
    requireElement('btn-kd-exit').addEventListener('click', () => {
        exitKiteDodgeMode();
    });
    requireElement('btn-toggle-list').addEventListener('click', () => {
        elChecklistItems.classList.toggle('collapsed');
    });
    requireElement('btn-close-victory').addEventListener('click', () => {
        elVictoryModal.classList.remove('open');
    });
    // =========================================================================
    // INITIALIZE VIEW & LIGHTING
    // =========================================================================
    applyTimeOfDay('sunset');
    const urlView = new URLSearchParams(window.location.search).get('view');
    setPresetView(urlView && CAMERA_PRESETS[urlView] ? urlView : 'long_scroll_overview', true);
    // =========================================================================
    // STAGE 06 QA AUTOMATION HOOK
    // =========================================================================
    window.__ENOSHIMA_QA__ = {
        setView: (key) => setPresetView(key, true),
        setTime: (key) => applyTimeOfDay(key),
        enterKiteDodge: () => enterKiteDodgeMode(),
        exitKiteDodge: () => exitKiteDodgeMode(),
        collectById: (id) => game.tryCollectById(id),
        getProgress: () => game.getProgress(),
        listPresets: () => Object.keys(CAMERA_PRESETS),
        getCameraState: () => ({
            pos: camera.position.toArray(),
            target: controls.target.toArray(),
        }),
    };
    // =========================================================================
    // MAIN ANIMATION LOOP
    // =========================================================================
    const clock = new THREE.Clock();
    function animate() {
        requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.elapsedTime;
        // Update shaders
        terrain.skyMat.uniforms.uTime.value = elapsed;
        terrain.oceanMat.uniforms.uTime.value = elapsed;
        // Slow drift of anime clouds & rotating Sea Candle beacon beam
        terrain.cloudGroup.position.x = Math.sin(elapsed * 0.015) * 10;
        shrineAndLighthouse.beamGroup.rotation.y = elapsed * 0.45;
        // Update cats, circling kites & hint rings
        wildlife.update(elapsed, dt, game.activeHintId);
        // Update gameplay manager (particles & Kite-Dodge mini-game)
        game.update(elapsed, dt);
        // Smooth camera glide
        if (camTween && game.mode === 'hidden_object') {
            camTween.t += dt / camTween.duration;
            const ease = camTween.t >= 1 ? 1 : 1 - Math.pow(1 - camTween.t, 3);
            camera.position.lerpVectors(camTween.startPos, camTween.endPos, ease);
            controls.target.lerpVectors(camTween.startTarget, camTween.endTarget, ease);
            if (camTween.t >= 1)
                camTween = null;
        }
        // Gentle WASD keyboard OR Mobile Virtual Joystick stroll along the scroll
        const moveRightInput = (keysDown.has('KeyD') || keysDown.has('ArrowRight') ? 1 : 0) -
            (keysDown.has('KeyA') || keysDown.has('ArrowLeft') ? 1 : 0) +
            (joyState.active ? joyState.x : 0);
        const moveFwdInput = (keysDown.has('KeyW') || keysDown.has('ArrowUp') ? 1 : 0) -
            (keysDown.has('KeyS') || keysDown.has('ArrowDown') ? 1 : 0) +
            (joyState.active ? -joyState.y : 0);
        if (game.mode === 'hidden_object' &&
            !camTween &&
            (Math.abs(moveRightInput) > 0.05 || Math.abs(moveFwdInput) > 0.05)) {
            const fwd = new THREE.Vector3();
            camera.getWorldDirection(fwd);
            fwd.y = 0;
            if (fwd.lengthSq() > 0.0001)
                fwd.normalize();
            const right = new THREE.Vector3()
                .crossVectors(fwd, new THREE.Vector3(0, 1, 0))
                .normalize();
            const spd = 13.5 * dt;
            const delta = new THREE.Vector3();
            delta.addScaledVector(fwd, moveFwdInput * spd);
            delta.addScaledVector(right, moveRightInput * spd);
            camera.position.add(delta);
            controls.target.add(delta);
        }
        // Soft collision floor clamp so camera never clips underwater or below ground
        if (game.mode === 'hidden_object') {
            const minGroundY = Math.abs(camera.position.x) < 9 &&
                camera.position.z < 64 &&
                camera.position.z > -82
                ? getRouteElevation(camera.position.z) + 1.2
                : 1.5;
            if (camera.position.y < minGroundY)
                camera.position.y = minGroundY;
            controls.update();
        }
        renderer.render(scene, camera);
    }
    window.addEventListener('resize', () => {
        const aspect = window.innerWidth / window.innerHeight;
        camera.aspect = aspect;
        camera.fov = aspect < 0.85 ? 60 : 48;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        updateAudioButtonLabel(!audio.muted);
        if (game.mode === 'hidden_object') {
            elModeToggleBtn.textContent =
                window.innerWidth <= 768 ? '🦅 仙贝作战' : '🦅 保护仙贝大作战';
        }
        else {
            elModeToggleBtn.textContent =
                window.innerWidth <= 768 ? '🗺️ 返回寻物' : '🗺️ 返回长卷寻物';
        }
    });
    animate();
}
void boot();
