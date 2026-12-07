/**
 * Shared Spark 2.4.0 3DGS Low-Altitude Drone Scene Runtime (`web/src/kits/drone/spark-drone-runtime.ts`).
 * Reuses MockLife's single pinned `three@0.180.0`, `@sparkjsdev/spark@2.4.0` (via `runtime/spark.ts`),
 * and `runtime/platform-bridge.ts`. Supports paged `.rad` LoD streaming, mobile adaptive budgets,
 * pause/resume freeze, host mute sync, clean snapshot capture, and zero-leak `dispose()`.
 */
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { loadSparkRuntime } from '../../runtime/spark.mjs';
import { createPlatformBridge } from '../../runtime/platform-bridge.mjs';
import { DroneAudioEngine } from './drone-audio.mjs';
import { DroneFlightController } from './drone-controller.mjs';
import { DroneSpatialHud } from './drone-hud.mjs';
import { AerialRingCourse } from './flight-rings.mjs';
export async function mountSparkDroneScene(config, canvas, hudRoot) {
    const platform = createPlatformBridge();
    const isCompactMobile = window.innerWidth <= 820 || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(config.background);
    const camera = new THREE.PerspectiveCamera(66, window.innerWidth / Math.max(1, window.innerHeight), 0.02, 2000);
    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCompactMobile ? 1.5 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    // Physical atmospheric sky dome behind outdoor 3DGS captures
    const sky = new Sky();
    sky.scale.setScalar(1800);
    const skyUniforms = sky.material.uniforms;
    const setUniform = (name, val) => {
        const u = skyUniforms[name];
        if (u)
            u.value = val;
    };
    setUniform('turbidity', 3.2);
    setUniform('rayleigh', 1.6);
    setUniform('mieCoefficient', 0.004);
    setUniform('mieDirectionalG', 0.78);
    if (config.useSky) {
        const phi = THREE.MathUtils.degToRad(90 - config.sunElevation);
        const theta = THREE.MathUtils.degToRad(config.sunAzimuth);
        const sunVec = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
        const sunU = skyUniforms['sunPosition'];
        if (sunU && sunU.value instanceof THREE.Vector3) {
            sunU.value.copy(sunVec);
        }
        sky.visible = true;
    }
    else {
        sky.visible = false;
    }
    scene.add(sky);
    const audio = new DroneAudioEngine();
    const course = new AerialRingCourse(scene);
    course.load(config.rings, config.ringRadius, true);
    let hud = null;
    const controller = new DroneFlightController(camera, canvas, {
        profile: 'low-alt',
        baseFov: 66,
        onModeAutoExit: () => hud?.setModeLabel(controller.mode),
    });
    controller.setSpawnPose({
        position: config.cameraPosition,
        quaternion: config.cameraQuaternion,
        lookAt: config.lookAt,
        baseSpeed: config.baseSpeed,
    });
    let disposed = false;
    let paused = false;
    let currentFps = 60;
    let fpsFrames = 0;
    let fpsLast = performance.now();
    let lastTime = fpsLast;
    const captureCleanSnapshot = () => {
        audio.playShutter();
        platform.triggerHaptic('light');
        hud?.flashShutter();
        const prevRings = course.group.visible;
        course.group.visible = false;
        renderer.render(scene, camera);
        const dataUrl = canvas.toDataURL('image/png');
        course.group.visible = prevRings;
        const a = document.createElement('a');
        const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        a.download = `mocklife-${config.id}-${ts}.png`;
        a.href = dataUrl;
        a.click();
        hud?.showToast('已保存当前机位高清抓拍', 2000);
    };
    const jumpToNamedView = (viewId) => {
        const view = config.namedViews.find((v) => v.id === viewId);
        if (!view)
            return;
        controller.flyToPose({
            position: view.position,
            quaternion: view.quaternion,
            lookAt: view.lookAt,
            instant: false,
        });
        hud?.showToast(`切换视角：${view.label}`, 1600);
    };
    hud = new DroneSpatialHud({
        root: hudRoot,
        title: config.name,
        locationLabel: config.locationLabel,
        subtitle: config.subtitle,
        credit: config.credit,
        quickViews: config.namedViews.map((v) => ({ id: v.id, label: v.label })),
        onCycleMode: () => controller.cycleMode(),
        onSelectQuickView: jumpToNamedView,
        onToggleRings: () => {
            course.setEnabled(!course.enabled);
            return course.enabled;
        },
        onReturnHome: () => {
            controller.startReturnHome();
            hud?.showToast('正在平滑返回起飞视角…', 1600);
        },
        onToggleAudio: () => audio.toggle(),
        onSnapshot: captureCleanSnapshot,
        onTouchStick: (s, f) => controller.setTouchStick(s, f),
        onTouchClimb: (d) => controller.setTouchClimb(d),
    });
    hud.setModeLabel(controller.mode);
    const cleanPreview = new URLSearchParams(window.location.search).get('clean') === '1';
    if (cleanPreview) {
        course.setEnabled(false);
        hud.setRingsActive(false);
        hud.toggleHud(true);
        hudRoot.style.display = 'none';
    }
    else {
        hud.showToast(`正在载入 ${config.shortName} 实景 3DGS…`, 0);
    }
    // Lazy-load single pinned Spark 2.4.0 runtime
    const sparkMod = await loadSparkRuntime();
    if (disposed) {
        renderer.dispose();
        return {
            pause() { },
            resume() { },
            setMuted() { },
            toggleHud: () => false,
            captureCanvas: () => null,
            getState: () => ({
                sceneId: config.id,
                backend: 'webgl2',
                position: [0, 0, 0],
                yaw: 0,
                pitch: 0,
                mode: 'CINE',
                paused: true,
                hudHidden: false,
                ringsEnabled: false,
                ringsCleared: 0,
                ringsTotal: 0,
                fps: 0,
            }),
            dispose() { },
        };
    }
    const spark = new sparkMod.SparkRenderer({
        renderer,
        pagedExtSplats: true,
        coneFov0: 70.0,
        coneFov: 120.0,
        behindFoveate: isCompactMobile ? 0.16 : 0.22,
        coneFoveate: isCompactMobile ? 0.35 : 0.45,
        lodSplatScale: isCompactMobile ? (config.mobileLodSplatScale ?? Math.min(1.0, config.lodSplatScale * 0.72)) : config.lodSplatScale,
    });
    scene.add(spark);
    const splatMesh = new sparkMod.SplatMesh(config.paged ? { url: config.splatUrl, paged: true } : { url: config.splatUrl });
    splatMesh.quaternion.set(config.quaternion[0], config.quaternion[1], config.quaternion[2], config.quaternion[3]).normalize();
    splatMesh.position.set(config.position[0], config.position[1], config.position[2]);
    splatMesh.scale.setScalar(config.scale);
    scene.add(splatMesh);
    let splatReady = false;
    const loadTimeout = globalThis.setTimeout(() => {
        if (!splatReady && !disposed) {
            hud?.showToast(`${config.shortName} 流式加载中 · 拖拽可自由环视 360°`, 3600);
        }
    }, 6000);
    if (splatMesh.initialized && typeof splatMesh.initialized.then === 'function') {
        splatMesh.initialized
            .then(() => {
            if (disposed)
                return;
            splatReady = true;
            globalThis.clearTimeout(loadTimeout);
            hud?.showToast(`${config.shortName} 已就绪 · 拖拽环视或 WASD 自由起飞`, 2600);
        })
            .catch(() => {
            if (disposed)
                return;
            globalThis.clearTimeout(loadTimeout);
            hud?.showToast('远端实景加载受限，请检查网络后重试', 5000);
        });
    }
    else {
        splatReady = true;
        globalThis.clearTimeout(loadTimeout);
        hud?.showToast(`${config.shortName} 实时流式加载中 · 自由起飞`, 2800);
    }
    const onResize = () => {
        if (disposed)
            return;
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (paused)
            renderer.render(scene, camera);
    };
    const onKeyDown = (e) => {
        if (disposed || paused)
            return;
        const tgt = e.target;
        if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA'))
            return;
        if (e.code === 'Tab') {
            e.preventDefault();
            hud?.setModeLabel(controller.cycleMode());
        }
        else if (e.code === 'KeyP') {
            captureCleanSnapshot();
        }
        else if (e.code === 'KeyR') {
            controller.startReturnHome();
            hud?.showToast('正在平滑返回起飞视角…', 1600);
        }
        else if (e.code === 'KeyG') {
            course.setEnabled(!course.enabled);
            hud?.setRingsActive(course.enabled);
        }
        else if (e.code === 'KeyH') {
            hud?.toggleHud();
        }
        else if (e.code === 'KeyM') {
            hud?.setAudioActive(audio.toggle());
        }
    };
    const setPaused = (next) => {
        if (paused === next)
            return;
        paused = next;
        controller.setPaused(paused);
        audio.setPaused(paused);
        if (!paused) {
            lastTime = performance.now();
        }
    };
    const onVisibility = () => {
        setPaused(document.hidden);
    };
    const onMessage = (ev) => {
        const data = ev.data;
        if (!data || typeof data !== 'object')
            return;
        if (data.type === 'ml-set-muted') {
            audio.setHostMuted(Boolean(data.muted));
            hud?.setAudioActive(audio.isAudible);
        }
        else if (data.type === 'ml-set-paused') {
            setPaused(Boolean(data.paused));
        }
        else if (data.type === 'ml-stream-dispose') {
            handle.dispose();
        }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('message', onMessage);
    renderer.setAnimationLoop((now) => {
        if (disposed)
            return;
        if (paused)
            return;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        const timeSec = now * 0.001;
        fpsFrames++;
        if (now - fpsLast >= 500) {
            currentFps = Math.round((fpsFrames * 1000) / (now - fpsLast));
            fpsFrames = 0;
            fpsLast = now;
        }
        const step = controller.update(dt);
        audio.update(step.speedNorm, step.climbRate, controller.isFastMode);
        sky.position.copy(camera.position);
        const ringGuide = course.update(dt, timeSec, controller.position, camera, config.unitMeters, (count, total, done) => {
            audio.playRingChime(count - 1);
            controller.triggerBoost();
            platform.triggerHaptic('medium');
            hud?.showToast(done ? `已完成全部 ${total} 个航点 · 用时 ${course.elapsedSec.toFixed(1)}s` : `通过航点 ${count}/${total}`, done ? 3200 : 1200);
        });
        const altM = (controller.position.y - config.groundY) * config.unitMeters;
        const spdMs = step.speed * config.unitMeters;
        hud?.updateTelemetry({
            altitudeLabel: `高度 ${Math.max(0, altM).toFixed(1)}m`,
            speedLabel: `速度 ${spdMs.toFixed(1)} m/s`,
            yawRad: controller.yaw,
            pitchRad: controller.pitch,
            ringsCleared: course.completedCount,
            ringsTotal: course.totalCount,
            ringsEnabled: course.enabled,
            ringGuide,
        });
        renderer.render(scene, camera);
    });
    const getState = () => ({
        sceneId: config.id,
        backend: 'webgl2',
        position: [
            Number(controller.position.x.toFixed(3)),
            Number(controller.position.y.toFixed(3)),
            Number(controller.position.z.toFixed(3)),
        ],
        yaw: Number(controller.yaw.toFixed(3)),
        pitch: Number(controller.pitch.toFixed(3)),
        mode: controller.mode,
        paused,
        hudHidden: Boolean(hud?.hudHidden),
        ringsEnabled: course.enabled,
        ringsCleared: course.completedCount,
        ringsTotal: course.totalCount,
        fps: currentFps,
    });
    const handle = {
        pause: () => setPaused(true),
        resume: () => setPaused(false),
        setMuted: (muted) => {
            audio.setHostMuted(muted);
            hud?.setAudioActive(audio.isAudible);
        },
        toggleHud: (forceHidden) => hud?.toggleHud(forceHidden) ?? false,
        captureCanvas: () => {
            if (disposed)
                return null;
            renderer.render(scene, camera);
            return canvas;
        },
        getState,
        dispose: () => {
            if (disposed)
                return;
            disposed = true;
            globalThis.clearTimeout(loadTimeout);
            renderer.setAnimationLoop(null);
            window.removeEventListener('resize', onResize);
            window.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('message', onMessage);
            controller.dispose();
            audio.dispose();
            course.dispose();
            hud?.dispose();
            scene.remove(splatMesh);
            try {
                splatMesh.dispose();
            }
            catch {
                // Ignore disposal race
            }
            scene.remove(spark);
            try {
                spark.dispose();
            }
            catch {
                // Ignore disposal race
            }
            sky.geometry.dispose();
            sky.material.dispose();
            renderer.dispose();
            if (window.__MOCKLIFE_DRONE__)
                delete window.__MOCKLIFE_DRONE__;
        },
    };
    window.__MOCKLIFE_DRONE__ = {
        getState,
        setPose: (x, y, z, yaw, pitch) => {
            controller.position.set(x, y, z);
            controller.yaw = yaw;
            controller.pitch = pitch;
            controller.velocity.set(0, 0, 0);
            controller.applyToCamera();
            renderer.render(scene, camera);
        },
        jumpToView: jumpToNamedView,
        toggleHud: (forceHidden) => handle.toggleHud(forceHidden),
        toggleRings: (flag) => {
            course.setEnabled(flag);
            hud?.setRingsActive(flag);
        },
    };
    return handle;
}
