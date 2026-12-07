import * as THREE from 'three/webgpu';
import { createWebGPUSceneRenderer } from '../_helpers/webgpu-renderer.mjs';
import { createTokyoAnimeSkyMaterial } from './shaders/animeShaders.mjs';
import { buildStreetAndBuildings } from './assets/streetAndBuildings.mjs';
import { buildShelterStairs, getStairFloorY } from './assets/shelterStairs.mjs';
import { buildLivehouseStage } from './assets/livehouseStage.mjs';
import { buildStreetProps } from './assets/streetProps.mjs';
import { buildAnimeBand } from './assets/animeBand.mjs';
import { buildHiddenObjects } from './assets/hiddenObjects.mjs';
import { RockAudioEngine } from './utils/rockAudio.mjs';
function requireElement(id) {
    const el = document.getElementById(id);
    if (!el) {
        throw new Error(`Missing required DOM element: #${id}`);
    }
    return el;
}
async function boot() {
    // =========================================================================
    // 1. RENDERER, SCENE, CAMERA & LIGHTING RIG
    // =========================================================================
    const container = requireElement('canvas-container');
    const { renderer } = await createWebGPUSceneRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        toneMappingExposure: 1.08,
        shadowMapEnabled: true,
    });
    container.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x16142c, 0.016);
    scene.fog = fog;
    const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 180);
    // Sky Dome
    const skyMat = createTokyoAnimeSkyMaterial();
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(95, 24, 16), skyMat);
    scene.add(skyDome);
    // Lights
    const hemiLight = new THREE.HemisphereLight(0x7c8ce0, 0x261d3a, 0.95);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight(0xffb8d0, 1.35);
    sunLight.position.set(-10, 16, 12);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 45;
    const d = 14;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    // Street & Signboard Accent Lights
    const shelterSignLight = new THREE.PointLight(0xff4d79, 2.8, 9.5);
    shelterSignLight.position.set(0, 2.7, -1.0);
    scene.add(shelterSignLight);
    const vendingLight = new THREE.PointLight(0x74c0fc, 2.2, 6.5);
    vendingLight.position.set(2.1, 1.5, -1.1);
    scene.add(vendingLight);
    const vintageLight = new THREE.PointLight(0xffd08a, 2.4, 8.5);
    vintageLight.position.set(-5.8, 2.4, -0.8);
    scene.add(vintageLight);
    const musicLight = new THREE.PointLight(0x63e6be, 2.4, 8.5);
    musicLight.position.set(6.0, 2.4, -0.8);
    scene.add(musicLight);
    // Stairwell Bulkhead Lights
    const stairLight1 = new THREE.PointLight(0xffc978, 2.6, 7.0);
    stairLight1.position.set(0, 0.4, -3.5);
    scene.add(stairLight1);
    const stairLight2 = new THREE.PointLight(0xff6b9d, 2.2, 7.5);
    stairLight2.position.set(0, -1.3, -6.2);
    scene.add(stairLight2);
    // B1F Livehouse Dynamic Stage Lights
    const stageHeroLight = new THREE.PointLight(0xfff1c9, 3.6, 12.0);
    stageHeroLight.position.set(0, -0.85, -13.8);
    scene.add(stageHeroLight);
    const stageLeftRim = new THREE.PointLight(0xff4d8d, 2.4, 13.0);
    stageLeftRim.position.set(-3.8, -1.1, -15.5);
    scene.add(stageLeftRim);
    const stageRightRim = new THREE.PointLight(0x45f0df, 2.4, 13.0);
    stageRightRim.position.set(3.8, -1.1, -15.5);
    scene.add(stageRightRim);
    const hallFillLight = new THREE.PointLight(0x8a75ff, 1.8, 12.0);
    hallFillLight.position.set(0, -1.1, -10.0);
    scene.add(hallFillLight);
    // =========================================================================
    // 2. ASSEMBLE ALL RECONSTRUCTED 3D ZONES
    // =========================================================================
    const streetGroup = buildStreetAndBuildings();
    scene.add(streetGroup);
    const stairsGroup = buildShelterStairs();
    scene.add(stairsGroup);
    const livehouse = buildLivehouseStage();
    scene.add(livehouse.root);
    const streetProps = buildStreetProps();
    scene.add(streetProps.root);
    const band = buildAnimeBand();
    scene.add(band.root);
    const hiddenObjects = buildHiddenObjects();
    scene.add(hiddenObjects.root);
    const audio = new RockAudioEngine();
    // =========================================================================
    // 3. TIME-OF-DAY PRESETS (霓虹初夜 / 下北泽黄昏 / 晴朗午后)
    // =========================================================================
    const TIME_PRESETS = {
        night: {
            zenith: '#0c1130',
            mid: '#27295e',
            horizon: '#ff6e8c',
            cloud: '#ffb5c9',
            cloudShadow: '#3a2e66',
            stars: 0.92,
            fog: 0x16142c,
            hemiSky: 0x7c8ce0,
            hemiGround: 0x261d3a,
            hemiInt: 0.98,
            sunColor: 0xffb8d0,
            sunInt: 1.25,
            sunPos: [-10, 16, 12],
            neonBoost: 1.0,
        },
        sunset: {
            zenith: '#2a225c',
            mid: '#b84a6a',
            horizon: '#ff9e5e',
            cloud: '#ffd8a8',
            cloudShadow: '#73345e',
            stars: 0.35,
            fog: 0x3b233d,
            hemiSky: 0xffb48a,
            hemiGround: 0x3b2640,
            hemiInt: 1.15,
            sunColor: 0xff9f5a,
            sunInt: 1.85,
            sunPos: [-16, 8, 9],
            neonBoost: 0.85,
        },
        afternoon: {
            zenith: '#1d72e8',
            mid: '#5ec2ff',
            horizon: '#d8f5ff',
            cloud: '#ffffff',
            cloudShadow: '#9cc4eb',
            stars: 0.0,
            fog: 0x99d6ff,
            hemiSky: 0xbce6ff,
            hemiGround: 0x5c5b70,
            hemiInt: 1.35,
            sunColor: 0xfff5db,
            sunInt: 2.1,
            sunPos: [10, 20, 12],
            neonBoost: 0.45,
        },
    };
    let currentTimeKey = 'night';
    function applyTimePreset(key) {
        if (key !== 'night' && key !== 'sunset' && key !== 'afternoon')
            return;
        const p = TIME_PRESETS[key];
        currentTimeKey = key;
        skyMat.uniforms.uZenithColor.value.set(p.zenith);
        skyMat.uniforms.uMidSkyColor.value.set(p.mid);
        skyMat.uniforms.uHorizonColor.value.set(p.horizon);
        skyMat.uniforms.uCloudColor.value.set(p.cloud);
        skyMat.uniforms.uCloudShadow.value.set(p.cloudShadow);
        skyMat.uniforms.uStarStrength.value = p.stars;
        fog.color.setHex(p.fog);
        hemiLight.color.setHex(p.hemiSky);
        hemiLight.groundColor.setHex(p.hemiGround);
        hemiLight.intensity = p.hemiInt;
        sunLight.color.setHex(p.sunColor);
        sunLight.intensity = p.sunInt;
        sunLight.position.set(...p.sunPos);
        shelterSignLight.intensity = 2.8 * p.neonBoost;
        vendingLight.intensity = 2.2 * p.neonBoost;
        vintageLight.intensity = 2.4 * p.neonBoost;
        musicLight.intensity = 2.4 * p.neonBoost;
        document.querySelectorAll('#time-buttons .seg-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.time === key);
        });
    }
    // =========================================================================
    // 4. CAMERA PRESETS, SMOOTH ORBIT & MOBILE TOUCH / WALK CONTROLS
    // =========================================================================
    const CAMERA_PRESETS = {
        street_entrance: { pos: [0.2, 1.72, 4.1], target: [0.0, 1.55, -2.5], fov: 50 },
        poster_stairs: { pos: [0.0, 1.25, -1.55], target: [0.0, -1.55, -6.8], fov: 55 },
        livehouse_stage: { pos: [0.0, -1.68, -10.6], target: [0.0, -1.78, -15.5], fov: 50 },
        music_vending: { pos: [2.3, 1.58, 2.55], target: [4.6, 1.35, -2.4], fov: 48 },
        vintage_alley: { pos: [-2.3, 1.48, 2.45], target: [-4.7, 1.22, -2.2], fov: 48 },
        district_overview: { pos: [9.2, 8.6, 9.0], target: [0.0, 1.2, -3.0], fov: 46 },
    };
    function isCameraPresetKey(name) {
        return Object.prototype.hasOwnProperty.call(CAMERA_PRESETS, name);
    }
    const camState = {
        pos: new THREE.Vector3(...CAMERA_PRESETS.street_entrance.pos),
        target: new THREE.Vector3(...CAMERA_PRESETS.street_entrance.target),
        goalPos: new THREE.Vector3(...CAMERA_PRESETS.street_entrance.pos),
        goalTarget: new THREE.Vector3(...CAMERA_PRESETS.street_entrance.target),
        goalFov: CAMERA_PRESETS.street_entrance.fov,
        lerping: false,
        walkMode: false,
        yaw: 0,
        pitch: 0,
    };
    camera.position.copy(camState.pos);
    camera.lookAt(camState.target);
    function goToPreset(name, instant = false) {
        if (!isCameraPresetKey(name))
            return;
        const p = CAMERA_PRESETS[name];
        camState.goalPos.set(...p.pos);
        camState.goalTarget.set(...p.target);
        camState.goalFov = p.fov;
        if (instant) {
            camState.pos.copy(camState.goalPos);
            camState.target.copy(camState.goalTarget);
            camera.fov = p.fov;
            camera.updateProjectionMatrix();
            camState.lerping = false;
        }
        else {
            camState.lerping = true;
        }
        // Sync yaw/pitch for walk mode
        const dir = camState.goalTarget.clone().sub(camState.goalPos).normalize();
        camState.yaw = Math.atan2(-dir.x, -dir.z);
        camState.pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.75, 0.75));
        document.querySelectorAll('#camera-buttons .cam-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.cam === name);
        });
    }
    function focusCameraAt(posVec, targetVec) {
        camState.goalPos.copy(posVec);
        camState.goalTarget.copy(targetVec);
        camState.goalFov = 46;
        camState.lerping = true;
    }
    // =========================================================================
    // 5. GAMEPLAY D: 轻节奏/时机交互 (SHELTER 芒果纸箱 Live 节奏挑战)
    // =========================================================================
    const RHYTHM_BPM = 132;
    const BEAT_SEC = 60 / RHYTHM_BPM;
    const BOX_BREAK_COMBO = 12;
    const APPROACH_TIME = 1.65; // seconds from top of highway to hit line
    const rhythmState = {
        active: false,
        elapsed: 0,
        songDuration: 36.0,
        notes: [],
        score: 0,
        combo: 0,
        maxCombo: 0,
        perfect: 0,
        great: 0,
        miss: 0,
        boxBroken: false,
        lastStep: -1,
        laneFlash: [0, 0, 0],
    };
    function generateSongChart() {
        const chart = [];
        // 56 rhythmic J-Rock notes across 3 lanes (0: Left, 1: Center, 2: Right)
        const patterns = [
            [0, 1, 2, 1],
            [0, 0, 2, 1],
            [2, 1, 0, 1],
            [0, 2, 1, 2],
            [1, 0, 1, 2],
        ];
        let t = 2.0; // 2s lead-in countdown
        let idx = 0;
        while (t < rhythmState.songDuration - 1.5) {
            const pat = patterns[Math.floor(idx / 4) % patterns.length] ?? [0, 1, 2, 1];
            const lane = pat[idx % 4] ?? 0;
            chart.push({
                id: idx,
                time: t,
                lane,
                hit: false,
                missed: false,
            });
            // Speed up slightly in the energetic second half after box-break window
            const stepBeats = t > 18 ? (idx % 3 === 0 ? 0.5 : 1.0) : (idx % 4 === 3 ? 0.5 : 1.0);
            t += BEAT_SEC * stepBeats;
            idx++;
        }
        return chart;
    }
    const rhythmOverlay = requireElement('rhythm-overlay');
    const rhythmCanvas = requireElement('rhythm-canvas');
    const rhythmCtx = rhythmCanvas.getContext('2d');
    if (!rhythmCtx) {
        throw new Error('Failed to acquire 2D context for #rhythm-canvas');
    }
    const rhythmScoreEl = requireElement('rhythm-score');
    const rhythmComboEl = requireElement('rhythm-combo');
    const rhythmStatusEl = requireElement('rhythm-status');
    const rhythmJudgeEl = requireElement('rhythm-judge');
    const boxBreakBanner = requireElement('box-break-banner');
    const rhythmResultModal = requireElement('rhythm-result-modal');
    const concertFlashEl = requireElement('concert-flash');
    const controlDockEl = requireElement('control-dock');
    const rhythmProgressFillEl = requireElement('rhythm-progress-fill');
    let judgeTimer;
    function showJudgement(text, cls) {
        rhythmJudgeEl.textContent = text;
        rhythmJudgeEl.className = `rhythm-judge show ${cls}`;
        window.clearTimeout(judgeTimer);
        judgeTimer = window.setTimeout(() => {
            rhythmJudgeEl.classList.remove('show');
        }, 420);
    }
    function startRhythmGame() {
        audio.ensureContext();
        if (huntState.active)
            exitHuntMode();
        camState.walkMode = false;
        updateWalkUI();
        goToPreset('livehouse_stage');
        band.resetBox(true);
        rhythmState.active = true;
        rhythmState.elapsed = 0;
        rhythmState.notes = generateSongChart();
        rhythmState.score = 0;
        rhythmState.combo = 0;
        rhythmState.maxCombo = 0;
        rhythmState.perfect = 0;
        rhythmState.great = 0;
        rhythmState.miss = 0;
        rhythmState.boxBroken = false;
        rhythmState.lastStep = -1;
        rhythmState.laneFlash = [0, 0, 0];
        rhythmOverlay.classList.remove('hidden');
        rhythmResultModal.classList.add('hidden');
        boxBreakBanner.classList.add('hidden');
        controlDockEl.classList.add('hidden');
        updateRhythmHUD();
    }
    function exitRhythmGame() {
        rhythmState.active = false;
        rhythmOverlay.classList.add('hidden');
        rhythmResultModal.classList.add('hidden');
        boxBreakBanner.classList.add('hidden');
        controlDockEl.classList.remove('hidden');
    }
    function updateRhythmHUD() {
        rhythmScoreEl.textContent = rhythmState.score.toString().padStart(6, '0');
        rhythmComboEl.textContent = `${rhythmState.combo} COMBO`;
        if (rhythmState.boxBroken) {
            rhythmStatusEl.textContent = '🌟 聚光灯全开 · 纸箱突破 x2';
            rhythmStatusEl.classList.add('broken');
        }
        else {
            const left = Math.max(0, BOX_BREAK_COMBO - rhythmState.combo);
            rhythmStatusEl.textContent = `📦 芒果纸箱中 · 再连击 ${left} 次冲破纸箱！`;
            rhythmStatusEl.classList.remove('broken');
        }
    }
    function triggerBoxBreakMoment() {
        rhythmState.boxBroken = true;
        band.triggerBoxBreak();
        audio.playBoxBreakFanfare();
        concertFlashEl.classList.add('flash');
        window.setTimeout(() => concertFlashEl.classList.remove('flash'), 380);
        boxBreakBanner.classList.remove('hidden');
        window.setTimeout(() => boxBreakBanner.classList.add('hidden'), 2600);
    }
    function handleLaneHit(lane) {
        if (!rhythmState.active)
            return;
        audio.ensureContext();
        if (lane === 0 || lane === 1 || lane === 2) {
            rhythmState.laneFlash[lane] = 1.0;
        }
        // Find closest unhit note in this lane within timing window
        let bestNote = null;
        let bestDiff = Infinity;
        for (const n of rhythmState.notes) {
            if (n.hit || n.missed || n.lane !== lane)
                continue;
            const diff = Math.abs(n.time - rhythmState.elapsed);
            if (diff < bestDiff) {
                bestDiff = diff;
                bestNote = n;
            }
        }
        if (bestNote && bestDiff <= 0.24) {
            bestNote.hit = true;
            const isPerfect = bestDiff <= 0.11;
            const mult = rhythmState.boxBroken ? 2 : 1;
            rhythmState.combo++;
            rhythmState.maxCombo = Math.max(rhythmState.maxCombo, rhythmState.combo);
            if (isPerfect) {
                rhythmState.perfect++;
                rhythmState.score += 300 * mult;
                showJudgement(rhythmState.boxBroken ? 'PERFECT!! x2' : 'PERFECT!', 'perfect');
                audio.playHitNote(lane, 'PERFECT');
            }
            else {
                rhythmState.great++;
                rhythmState.score += 180 * mult;
                showJudgement('GREAT!', 'great');
                audio.playHitNote(lane, 'GREAT');
            }
            band.triggerStrumPulse();
            if (!rhythmState.boxBroken && rhythmState.combo >= BOX_BREAK_COMBO) {
                triggerBoxBreakMoment();
            }
            updateRhythmHUD();
        }
        else {
            // Tapped empty lane — gentle feedback without breaking flow if no note near
            band.triggerStrumPulse();
        }
    }
    function finishRhythmGame() {
        rhythmState.active = false;
        rhythmOverlay.classList.add('hidden');
        const total = rhythmState.notes.length || 1;
        const acc = Math.round(((rhythmState.perfect + rhythmState.great * 0.7) / total) * 100);
        let rank = 'C';
        if (acc >= 92 && rhythmState.boxBroken)
            rank = 'S+';
        else if (acc >= 82)
            rank = 'S';
        else if (acc >= 68)
            rank = 'A';
        else if (acc >= 50)
            rank = 'B';
        requireElement('res-rank').textContent = rank;
        requireElement('res-score').textContent = String(rhythmState.score);
        requireElement('res-combo').textContent = String(rhythmState.maxCombo);
        requireElement('res-acc').textContent = `${acc}%`;
        requireElement('res-box-badge').textContent = rhythmState.boxBroken
            ? '🌟 已冲破芒果纸箱 · 全场聚光灯达成！'
            : '📦 仍躲在芒果纸箱里（12连击即可破壳！）';
        rhythmResultModal.classList.remove('hidden');
    }
    function updateAndRenderRhythm(dt) {
        if (!rhythmState.active || !rhythmCtx)
            return;
        rhythmState.elapsed += dt;
        // Trigger procedural J-Rock backing groove every 8th note
        const currentStep = Math.floor(rhythmState.elapsed / (BEAT_SEC * 0.5));
        if (currentStep !== rhythmState.lastStep) {
            rhythmState.lastStep = currentStep;
            audio.playBackingStep(currentStep, rhythmState.boxBroken);
        }
        // Check missed notes
        for (const n of rhythmState.notes) {
            if (!n.hit && !n.missed && rhythmState.elapsed - n.time > 0.24) {
                n.missed = true;
                rhythmState.miss++;
                rhythmState.combo = 0;
                showJudgement('MISS', 'miss');
                audio.playMiss();
                updateRhythmHUD();
            }
        }
        // Render crisp 3-lane mobile rhythm highway
        const cw = rhythmCanvas.clientWidth || 340;
        const ch = rhythmCanvas.clientHeight || 190;
        if (rhythmCanvas.width !== cw * 2 || rhythmCanvas.height !== ch * 2) {
            rhythmCanvas.width = cw * 2;
            rhythmCanvas.height = ch * 2;
        }
        rhythmCtx.save();
        rhythmCtx.scale(2, 2);
        rhythmCtx.clearRect(0, 0, cw, ch);
        const laneW = cw / 3;
        const hitY = ch - 24;
        const laneColors = ['#ff4d8d', '#ffd43b', '#45f0df'];
        // Lane backgrounds & flash
        for (let i = 0; i < 3; i++) {
            const flash = Math.max(0, (rhythmState.laneFlash[i] ?? 0) - dt * 5.5);
            rhythmState.laneFlash[i] = flash;
            const laneColor = laneColors[i] ?? '#ff4d8d';
            rhythmCtx.fillStyle = `rgba(22, 18, 38, ${0.46 + flash * 0.25})`;
            rhythmCtx.fillRect(i * laneW + 3, 0, laneW - 6, ch);
            if (flash > 0.02) {
                rhythmCtx.fillStyle = laneColor;
                rhythmCtx.globalAlpha = flash * 0.35;
                rhythmCtx.fillRect(i * laneW + 3, 0, laneW - 6, ch);
                rhythmCtx.globalAlpha = 1;
            }
            // Target hit circle
            rhythmCtx.strokeStyle = laneColor;
            rhythmCtx.lineWidth = 3;
            rhythmCtx.beginPath();
            rhythmCtx.arc(i * laneW + laneW * 0.5, hitY, 16, 0, Math.PI * 2);
            rhythmCtx.stroke();
        }
        // Judgement line
        rhythmCtx.strokeStyle = 'rgba(255,255,255,0.75)';
        rhythmCtx.lineWidth = 2;
        rhythmCtx.beginPath();
        rhythmCtx.moveTo(6, hitY);
        rhythmCtx.lineTo(cw - 6, hitY);
        rhythmCtx.stroke();
        // Falling notes
        for (const n of rhythmState.notes) {
            if (n.hit || n.missed)
                continue;
            const dtNote = n.time - rhythmState.elapsed;
            if (dtNote > APPROACH_TIME || dtNote < -0.25)
                continue;
            const progress = 1 - dtNote / APPROACH_TIME;
            const ny = progress * hitY;
            const nx = n.lane * laneW + laneW * 0.5;
            rhythmCtx.fillStyle = laneColors[n.lane] ?? '#ff4d8d';
            rhythmCtx.strokeStyle = '#ffffff';
            rhythmCtx.lineWidth = 2.5;
            rhythmCtx.beginPath();
            rhythmCtx.roundRect(nx - 24, ny - 9, 48, 18, 9);
            rhythmCtx.fill();
            rhythmCtx.stroke();
        }
        rhythmCtx.restore();
        // Progress bar
        const pct = Math.min(100, (rhythmState.elapsed / rhythmState.songDuration) * 100);
        rhythmProgressFillEl.style.width = `${pct}%`;
        if (rhythmState.elapsed >= rhythmState.songDuration) {
            finishRhythmGame();
        }
    }
    // =========================================================================
    // 6. GAMEPLAY B: 高密度寻物 (4 件乐队装备 + 1 只纸箱里的社恐小猫)
    // =========================================================================
    const huntState = {
        active: false,
        foundCount: 0,
    };
    const huntHud = requireElement('hunt-hud');
    const huntChecklist = requireElement('hunt-checklist');
    const huntToast = requireElement('hunt-toast');
    const huntCompleteModal = requireElement('hunt-complete-modal');
    const huntCountEl = requireElement('hunt-count');
    function renderHuntChecklist() {
        huntChecklist.innerHTML = hiddenObjects.targets
            .map((t) => `<span class="hunt-pill ${t.found ? 'found' : ''}" data-id="${t.id}">${t.emoji} ${t.label}${t.found ? ' ✓' : ''}</span>`)
            .join('');
        huntCountEl.textContent = `${huntState.foundCount}/5`;
    }
    function startHuntMode() {
        audio.ensureContext();
        if (rhythmState.active)
            exitRhythmGame();
        huntState.active = true;
        huntState.foundCount = 0;
        hiddenObjects.resetHiddenObjects();
        goToPreset('street_entrance');
        huntHud.classList.remove('hidden');
        huntCompleteModal.classList.add('hidden');
        renderHuntChecklist();
        showHuntToast('🔍 拖动画面探索街区，点击找到 4 件乐队装备与 1 只社恐小猫！');
    }
    function exitHuntMode() {
        huntState.active = false;
        huntHud.classList.add('hidden');
        huntCompleteModal.classList.add('hidden');
    }
    let toastTimer;
    function showHuntToast(msg) {
        huntToast.textContent = msg;
        huntToast.classList.remove('hidden');
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => huntToast.classList.add('hidden'), 3200);
    }
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    function tryPickHiddenObject(clientX, clientY) {
        if (!huntState.active)
            return;
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(hiddenObjects.hitboxes, false);
        const firstHit = hits[0];
        if (!firstHit)
            return;
        const id = firstHit.object.userData.hiddenTargetId;
        const target = hiddenObjects.targets.find((t) => t.id === id);
        if (!target || target.found)
            return;
        target.found = true;
        huntState.foundCount++;
        audio.playFindChime(id === 'shy_cat');
        renderHuntChecklist();
        showHuntToast(`✨ 找到 ${target.emoji} ${target.label}！${target.desc}`);
        if (huntState.foundCount >= hiddenObjects.targets.length) {
            window.setTimeout(() => {
                huntCompleteModal.classList.remove('hidden');
            }, 900);
        }
    }
    requireElement('btn-hunt-hint').addEventListener('click', () => {
        const unfound = hiddenObjects.targets.find((t) => !t.found);
        if (!unfound)
            return;
        focusCameraAt(unfound.hintCam, unfound.hintLook);
        showHuntToast(`💡 线索指向：${unfound.emoji} ${unfound.label} 就在附近！`);
    });
    // =========================================================================
    // 7. UNIFIED POINTER / MULTI-TOUCH ORBIT, PINCH-ZOOM & MOBILE JOYSTICK
    // =========================================================================
    let isDragging = false;
    let dragMoved = 0;
    let lastX = 0;
    let lastY = 0;
    let pinchDist = 0;
    const activePointers = new Map();
    renderer.domElement.addEventListener('pointerdown', (e) => {
        audio.ensureContext();
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointers.size === 1) {
            isDragging = true;
            dragMoved = 0;
            lastX = e.clientX;
            lastY = e.clientY;
        }
        else if (activePointers.size === 2) {
            const pts = [...activePointers.values()];
            const p0 = pts[0];
            const p1 = pts[1];
            if (p0 && p1) {
                pinchDist = Math.hypot(p0.x - p1.x, p0.y - p1.y);
            }
        }
    });
    renderer.domElement.addEventListener('pointermove', (e) => {
        if (!activePointers.has(e.pointerId))
            return;
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (rhythmState.active)
            return;
        if (activePointers.size === 2) {
            // Two-finger pinch zoom
            const pts = [...activePointers.values()];
            const p0 = pts[0];
            const p1 = pts[1];
            if (!p0 || !p1)
                return;
            const newDist = Math.hypot(p0.x - p1.x, p0.y - p1.y);
            const delta = (pinchDist - newDist) * 0.015;
            pinchDist = newDist;
            const offset = camState.pos.clone().sub(camState.target);
            const len = THREE.MathUtils.clamp(offset.length() + delta, 1.4, 18.0);
            offset.setLength(len);
            camState.pos.copy(camState.target).add(offset);
            camState.lerping = false;
            return;
        }
        if (!isDragging)
            return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        dragMoved += Math.hypot(dx, dy);
        lastX = e.clientX;
        lastY = e.clientY;
        camState.lerping = false;
        if (camState.walkMode) {
            camState.yaw -= dx * 0.0045;
            camState.pitch = THREE.MathUtils.clamp(camState.pitch - dy * 0.0038, -0.65, 0.65);
        }
        else {
            // Orbit around current target
            const offset = camState.pos.clone().sub(camState.target);
            const spherical = new THREE.Spherical().setFromVector3(offset);
            spherical.theta -= dx * 0.0055;
            spherical.phi = THREE.MathUtils.clamp(spherical.phi - dy * 0.0045, 0.25, Math.PI * 0.56);
            offset.setFromSpherical(spherical);
            camState.pos.copy(camState.target).add(offset);
        }
    });
    function endPointer(e) {
        if (activePointers.size === 1 && dragMoved < 12) {
            tryPickHiddenObject(e.clientX, e.clientY);
        }
        activePointers.delete(e.pointerId);
        if (activePointers.size === 0)
            isDragging = false;
    }
    renderer.domElement.addEventListener('pointerup', endPointer);
    renderer.domElement.addEventListener('pointercancel', endPointer);
    renderer.domElement.addEventListener('wheel', (e) => {
        if (rhythmState.active)
            return;
        e.preventDefault();
        camState.lerping = false;
        const offset = camState.pos.clone().sub(camState.target);
        const len = THREE.MathUtils.clamp(offset.length() + e.deltaY * 0.005, 1.4, 18.0);
        offset.setLength(len);
        camState.pos.copy(camState.target).add(offset);
    }, { passive: false });
    // Mobile Virtual Joystick for Walk Mode (walk down SHELTER stairs into B1F!)
    const joyBase = requireElement('joy-base');
    const joyKnob = requireElement('joy-knob');
    const touchJoystick = requireElement('touch-joystick');
    const walkModeBtn = requireElement('btn-walk-mode');
    const joyVec = { x: 0, y: 0 };
    let joyPointerId = null;
    joyBase.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        joyPointerId = e.pointerId;
        joyBase.setPointerCapture(e.pointerId);
    });
    joyBase.addEventListener('pointermove', (e) => {
        if (e.pointerId !== joyPointerId)
            return;
        const r = joyBase.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const maxR = r.width * 0.36;
        let dx = e.clientX - cx;
        let dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
            dx = (dx / dist) * maxR;
            dy = (dy / dist) * maxR;
        }
        joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        joyVec.x = dx / maxR;
        joyVec.y = dy / maxR;
    });
    function resetJoy(e) {
        if (e.pointerId !== joyPointerId)
            return;
        joyPointerId = null;
        joyVec.x = 0;
        joyVec.y = 0;
        joyKnob.style.transform = 'translate(0px, 0px)';
    }
    joyBase.addEventListener('pointerup', resetJoy);
    joyBase.addEventListener('pointercancel', resetJoy);
    // Keyboard input (WASD walk + A/S/D or J/K/L rhythm lanes)
    const keys = {};
    window.addEventListener('keydown', (e) => {
        const k = e.key.toLowerCase();
        keys[k] = true;
        if (rhythmState.active) {
            if (k === 'a' || k === 'j' || k === 'arrowleft')
                handleLaneHit(0);
            if (k === 's' || k === 'k' || k === 'arrowdown')
                handleLaneHit(1);
            if (k === 'd' || k === 'l' || k === 'arrowright')
                handleLaneHit(2);
            if (k === 'escape')
                exitRhythmGame();
        }
    });
    window.addEventListener('keyup', (e) => {
        keys[e.key.toLowerCase()] = false;
    });
    function updateWalkUI() {
        touchJoystick.classList.toggle('hidden', !camState.walkMode);
        walkModeBtn.classList.toggle('active', camState.walkMode);
    }
    // =========================================================================
    // 8. UI BUTTON BINDINGS (MOBILE-FIRST TOUCH PADS & CONTROLS)
    // =========================================================================
    document.querySelectorAll('#camera-buttons .cam-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            camState.walkMode = false;
            updateWalkUI();
            const camName = btn.dataset.cam;
            if (camName)
                goToPreset(camName);
        });
    });
    document.querySelectorAll('#time-buttons .seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const timeName = btn.dataset.time;
            if (timeName)
                applyTimePreset(timeName);
        });
    });
    walkModeBtn.addEventListener('click', () => {
        camState.walkMode = !camState.walkMode;
        camState.lerping = false;
        if (camState.walkMode) {
            // If currently in aerial overview or outside walkable bounds, place neatly on street facing stairs
            if (camState.pos.y > 2.6 || camState.pos.z > 4.8 || camState.pos.z < -13.1) {
                camState.pos.set(0.0, 1.6, 2.6);
                camState.target.set(0.0, 1.5, -2.5);
            }
            const dir = camState.target.clone().sub(camState.pos).normalize();
            camState.yaw = Math.atan2(-dir.x, -dir.z);
            camState.pitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(dir.y, -0.5, 0.5)), -0.45, 0.45);
        }
        updateWalkUI();
    });
    requireElement('btn-rhythm-mode').addEventListener('click', startRhythmGame);
    requireElement('btn-exit-rhythm').addEventListener('click', exitRhythmGame);
    requireElement('btn-rhythm-replay').addEventListener('click', startRhythmGame);
    requireElement('btn-rhythm-back').addEventListener('click', () => {
        exitRhythmGame();
        goToPreset('street_entrance');
    });
    requireElement('btn-hunt-mode').addEventListener('click', () => {
        if (huntState.active)
            exitHuntMode();
        else
            startHuntMode();
    });
    requireElement('btn-exit-hunt').addEventListener('click', exitHuntMode);
    requireElement('btn-hunt-replay').addEventListener('click', startHuntMode);
    requireElement('btn-hunt-to-rhythm').addEventListener('click', startRhythmGame);
    // Mobile Rhythm Touch Pads (pointerdown for zero-latency touch response!)
    document.querySelectorAll('.lane-pad').forEach((pad) => {
        const lane = parseInt(pad.dataset.lane ?? '0', 10);
        pad.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            pad.classList.add('pressed');
            handleLaneHit(lane);
        });
        const release = () => pad.classList.remove('pressed');
        pad.addEventListener('pointerup', release);
        pad.addEventListener('pointerleave', release);
        pad.addEventListener('pointercancel', release);
    });
    const audioBtn = requireElement('btn-audio');
    audioBtn.addEventListener('click', () => {
        audio.ensureContext();
        audio.setMuted(!audio.muted);
        audioBtn.textContent = audio.muted ? '🔇 静音' : '🔊 音效开';
    });
    requireElement('btn-toggle-hud').addEventListener('click', () => {
        document.body.classList.toggle('clean-mode');
    });
    // =========================================================================
    // 9. MAIN ANIMATION LOOP & COLLISION-CLAMPED WALKING
    // =========================================================================
    const clock = new THREE.Clock();
    function animate() {
        requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.elapsedTime;
        skyMat.uniforms.uTime.value = elapsed;
        // Camera smooth transition or free walk
        if (camState.lerping) {
            camState.pos.lerp(camState.goalPos, 1 - Math.exp(-6.5 * dt));
            camState.target.lerp(camState.goalTarget, 1 - Math.exp(-6.5 * dt));
            camera.fov = THREE.MathUtils.lerp(camera.fov, camState.goalFov, 1 - Math.exp(-6.5 * dt));
            camera.updateProjectionMatrix();
            if (camState.pos.distanceTo(camState.goalPos) < 0.02) {
                camState.lerping = false;
            }
        }
        else if (camState.walkMode && !rhythmState.active) {
            const moveFwd = (keys['w'] || keys['arrowup'] ? 1 : 0) -
                (keys['s'] || keys['arrowdown'] ? 1 : 0) -
                joyVec.y;
            const moveStrafe = (keys['d'] || keys['arrowright'] ? 1 : 0) -
                (keys['a'] || keys['arrowleft'] ? 1 : 0) +
                joyVec.x;
            const speed = 3.2 * dt;
            const fwd = new THREE.Vector3(-Math.sin(camState.yaw), 0, -Math.cos(camState.yaw));
            const right = new THREE.Vector3(Math.cos(camState.yaw), 0, -Math.sin(camState.yaw));
            const prevX = camState.pos.x;
            const prevZ = camState.pos.z;
            let nextX = prevX + (fwd.x * moveFwd + right.x * moveStrafe) * speed;
            let nextZ = prevZ + (fwd.z * moveFwd + right.z * moveStrafe) * speed;
            // Connected 3-Zone Walkable Footprint:
            //   Street:     z in [-2.0, 4.8],   x in [-9.8, 9.8]
            //   Stairwell:  z in [-7.6, -2.0],  x in [-0.82, 0.82] (open corridor connecting Street <-> B1F)
            //   Livehouse:  z in [-13.1, -7.6], x in [-4.8, 4.8]
            const STAIR_TOP_Z = -2.0;
            const STAIR_BOT_Z = -7.6;
            const STAIR_HALF_W = 0.82;
            const DOOR_FUNNEL_W = 1.05; // generous alignment window to step onto/off stairs smoothly
            nextZ = THREE.MathUtils.clamp(nextZ, -13.1, 4.8);
            if (prevZ > STAIR_TOP_Z) {
                // Currently on Street
                if (nextZ <= STAIR_TOP_Z) {
                    if (Math.abs(nextX) <= DOOR_FUNNEL_W) {
                        // Entering stairwell from street — smoothly guide inside handrails
                        nextX = THREE.MathUtils.clamp(nextX, -STAIR_HALF_W, STAIR_HALF_W);
                    }
                    else {
                        // Blocked by shopfront/building facade beside the stairwell
                        nextZ = STAIR_TOP_Z + 0.01;
                        nextX = THREE.MathUtils.clamp(nextX, -9.8, 9.8);
                    }
                }
                else {
                    nextX = THREE.MathUtils.clamp(nextX, -9.8, 9.8);
                }
            }
            else if (prevZ < STAIR_BOT_Z) {
                // Currently in B1F Livehouse Hall
                if (nextZ >= STAIR_BOT_Z) {
                    if (Math.abs(nextX) <= DOOR_FUNNEL_W) {
                        // Walking UP onto the stairs from B1F Livehouse!
                        nextX = THREE.MathUtils.clamp(nextX, -STAIR_HALF_W, STAIR_HALF_W);
                    }
                    else {
                        // Blocked by B1F back wall left/right of the doorway
                        nextZ = STAIR_BOT_Z - 0.01;
                        nextX = THREE.MathUtils.clamp(nextX, -4.8, 4.8);
                    }
                }
                else {
                    nextX = THREE.MathUtils.clamp(nextX, -4.8, 4.8);
                }
            }
            else {
                // Currently inside Narrow Poster Stairwell — free to walk UP to street OR DOWN to B1F!
                if (nextZ > STAIR_TOP_Z) {
                    nextX = THREE.MathUtils.clamp(nextX, -9.8, 9.8);
                }
                else if (nextZ < STAIR_BOT_Z) {
                    nextX = THREE.MathUtils.clamp(nextX, -4.8, 4.8);
                }
                else {
                    nextX = THREE.MathUtils.clamp(nextX, -STAIR_HALF_W, STAIR_HALF_W);
                }
            }
            camState.pos.x = nextX;
            camState.pos.z = nextZ;
            // Continuous metric eye height across Street (0.0m) <-> 16 Stairs <-> B1F Livehouse (-3.4m)
            const floorY = getStairFloorY(camState.pos.z);
            camState.pos.y = THREE.MathUtils.lerp(camState.pos.y, floorY + 1.58, 1 - Math.exp(-14 * dt));
            const lookDir = new THREE.Vector3(-Math.sin(camState.yaw) * Math.cos(camState.pitch), Math.sin(camState.pitch), -Math.cos(camState.yaw) * Math.cos(camState.pitch));
            camState.target.copy(camState.pos).add(lookDir);
        }
        camera.position.copy(camState.pos);
        camera.lookAt(camState.target);
        // Update Rhythm Game, Livehouse Spotlights, Band & Hidden Objects
        updateAndRenderRhythm(dt);
        const hype = rhythmState.active
            ? Math.min(1, rhythmState.combo / BOX_BREAK_COMBO)
            : 0.35;
        const broken = band.isBoxBroken();
        livehouse.updateLivehouse(elapsed, hype, broken);
        band.updateBand(dt, elapsed, hype);
        streetProps.updateStreetProps(elapsed);
        hiddenObjects.updateHiddenObjects(elapsed, huntState.active);
        // Dynamic concert light pulse on stage when Mango Box is broken!
        stageHeroLight.intensity = broken ? 5.2 + Math.sin(elapsed * 8) * 1.1 : 3.2;
        stageLeftRim.intensity = broken ? 4.2 : 2.1;
        stageRightRim.intensity = broken ? 4.2 : 2.1;
        renderer.render(scene, camera);
    }
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
    // Expose QA inspection & automation hook
    window.__SHIMOKITA_DEBUG__ = {
        goToPreset: (name) => goToPreset(name, true),
        applyTimePreset,
        startRhythmGame,
        exitRhythmGame,
        triggerBoxBreak: () => triggerBoxBreakMoment(),
        startHuntMode,
        exitHuntMode,
        getState: () => ({
            time: currentTimeKey,
            rhythmActive: rhythmState.active,
            boxBroken: band.isBoxBroken(),
            huntActive: huntState.active,
            huntFound: huntState.foundCount,
            camPos: camState.pos.toArray(),
        }),
    };
    applyTimePreset('night');
    // Support URL query deep-links (?cam=..., ?time=..., ?mode=rhythm|hunt, ?break=1)
    const params = new URLSearchParams(window.location.search);
    const timeParam = params.get('time');
    if (timeParam)
        applyTimePreset(timeParam);
    const camParam = params.get('cam');
    if (camParam)
        goToPreset(camParam, true);
    if (params.get('mode') === 'rhythm') {
        startRhythmGame();
        goToPreset('livehouse_stage', true);
        if (params.get('break') === '1') {
            window.setTimeout(() => triggerBoxBreakMoment(), 250);
        }
    }
    else if (params.get('mode') === 'hunt') {
        startHuntMode();
    }
    animate();
}
void boot();
