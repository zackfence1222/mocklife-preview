// Stage 02 Frozen Replay Cameras + Continuous First-Person Walking & Collision Controller
// Guarantees exact terrain grounding (1.65m eye height) and per-boulder solid collision.
import * as THREE from 'three/webgpu';
import { getTerrainHeight, getTrackCenterX } from '../assets/terrainHeight.mjs';
import { clamp } from '../utils/noise.mjs';
export const EYE_HEIGHT_M = 1.65;
export const PLAYER_RADIUS_M = 0.55;
// Frozen Stage 02 Named Replay Cameras (matches 02_frozen_qa_spec.yaml)
export const REPLAY_CAMERAS = [
    {
        id: 'cam_entry',
        label: '1. DOC Track Entry',
        role: 'entry',
        pos: [0.0, null, 2.0],
        lookAt: [-1.5, 4.2, -55.0]
    },
    {
        id: 'cam_crest_approach',
        label: '2. Basin Crest (Holdout 01)',
        role: 'mid_approach',
        pos: [-1.5, null, -52.0],
        lookAt: [-4.0, 9.5, -122.0]
    },
    {
        id: 'cam_hero_closest',
        label: '3. Castle Keep Hero (Closest)',
        role: 'closest_hero',
        pos: [-6.8, null, -106.0],
        lookAt: [-16.0, 12.0, -118.0]
    },
    {
        id: 'cam_alley_strafe',
        label: '4. Boulder Alley Strafe',
        role: 'side_strafe',
        pos: [2.2, null, -116.0],
        lookAt: [-12.0, 11.0, -121.0]
    },
    {
        id: 'cam_overlook_lookback',
        label: '5. Basin Overlook Look-Back (Holdout 03)',
        role: 'look_back',
        pos: [-2.0, null, -158.0],
        lookAt: [0.0, 4.5, -45.0]
    },
    {
        id: 'cam_holdout_oblique',
        label: '6. Cross-Basin Oblique (Holdout 02)',
        role: 'holdout_oblique',
        pos: [26.0, null, -104.0],
        lookAt: [-13.0, 11.5, -120.0]
    },
    {
        id: 'cam_low_overhang',
        label: '7. Low Overhang Underside',
        role: 'low_eye_underside',
        pos: [-7.2, null, -97.5],
        lookAt: [-13.5, 11.5, -102.5],
        eyeHeightOverride: 1.15
    }
];
export function createPlayerController(camera, domElement, colliders) {
    const position = new THREE.Vector3(0, getTerrainHeight(0, 2) + EYE_HEIGHT_M, 2.0);
    let yaw = 0;
    let pitch = 0;
    const keys = new Set();
    let isDragging = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let collisionHits = 0;
    // Walkable basin soft envelope (Scope Lock: forbidden outside conservation basin)
    const BOUNDS = { minX: -62, maxX: 62, minZ: -172, maxZ: 12 };
    function syncCameraRotation() {
        const euler = new THREE.Euler(pitch, yaw, 0, 'YXZ');
        camera.quaternion.setFromEuler(euler);
    }
    function setPose(posArr, lookAtArr, eyeHeightOverride = EYE_HEIGHT_M) {
        const x = posArr[0];
        const z = posArr[2];
        const y = posArr[1] !== null && posArr[1] !== undefined
            ? posArr[1]
            : getTerrainHeight(x, z) + eyeHeightOverride;
        position.set(x, y, z);
        camera.position.copy(position);
        const target = new THREE.Vector3(lookAtArr[0], lookAtArr[1], lookAtArr[2]);
        // Adjust target Y relative to terrain if needed
        camera.lookAt(target);
        const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
        yaw = euler.y;
        pitch = clamp(euler.x, -Math.PI * 0.44, Math.PI * 0.44);
        syncCameraRotation();
    }
    function resolveCollisions(nextX, nextZ) {
        let x = clamp(nextX, BOUNDS.minX, BOUNDS.maxX);
        let z = clamp(nextZ, BOUNDS.minZ, BOUNDS.maxZ);
        let hit = false;
        for (let i = 0; i < colliders.length; i++) {
            const c = colliders[i];
            if (!c)
                continue;
            const dx = x - c.x;
            const dz = z - c.z;
            const dist = Math.hypot(dx, dz);
            const minDist = c.radius + PLAYER_RADIUS_M;
            if (dist < minDist) {
                hit = true;
                const push = minDist - dist;
                const nx = dist > 0.0001 ? dx / dist : 1;
                const nz = dist > 0.0001 ? dz / dist : 0;
                x += nx * push;
                z += nz * push;
            }
        }
        if (hit)
            collisionHits++;
        return { x, z, hit };
    }
    // Keyboard & mouse-drag look controls
    window.addEventListener('keydown', (e) => {
        keys.add(e.code);
        // Quick number keys 1-7 jump to frozen replay cameras
        const num = parseInt(e.key, 10);
        if (num >= 1 && num <= REPLAY_CAMERAS.length) {
            const cam = REPLAY_CAMERAS[num - 1];
            if (cam) {
                setPose(cam.pos, cam.lookAt, cam.eyeHeightOverride ?? EYE_HEIGHT_M);
            }
        }
    });
    window.addEventListener('keyup', (e) => keys.delete(e.code));
    domElement.addEventListener('pointerdown', (e) => {
        if (e.button !== 0)
            return;
        isDragging = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
    });
    window.addEventListener('pointerup', () => {
        isDragging = false;
    });
    window.addEventListener('pointermove', (e) => {
        if (!isDragging)
            return;
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        yaw -= dx * 0.0032;
        pitch = clamp(pitch - dy * 0.0032, -Math.PI * 0.44, Math.PI * 0.44);
        syncCameraRotation();
    });
    // Automated continuous walk test along DOC track (for Stage 06 L4 & Probe 06)
    let autoWalkActive = false;
    let autoWalkZ = 2.0;
    function startAutoWalk() {
        autoWalkActive = true;
        autoWalkZ = 2.0;
    }
    function stopAutoWalk() {
        autoWalkActive = false;
    }
    function update(dt) {
        const safeDt = Math.min(dt, 0.05);
        if (autoWalkActive) {
            autoWalkZ -= 12.0 * safeDt;
            if (autoWalkZ <= -158.0) {
                autoWalkZ = -158.0;
                autoWalkActive = false;
            }
            const tx = getTrackCenterX(autoWalkZ);
            const res = resolveCollisions(tx, autoWalkZ);
            const ty = getTerrainHeight(res.x, res.z) + EYE_HEIGHT_M;
            position.set(res.x, ty, res.z);
            camera.position.copy(position);
            const lookAheadZ = autoWalkZ - 14.0;
            const lookAheadX = getTrackCenterX(lookAheadZ);
            const lookAheadY = getTerrainHeight(lookAheadX, lookAheadZ) + 2.4;
            camera.lookAt(lookAheadX, lookAheadY, lookAheadZ);
            const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
            yaw = euler.y;
            pitch = euler.x;
            return;
        }
        const forward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
            (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        const strafe = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
            (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
        if (forward !== 0 || strafe !== 0) {
            const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 11.0 : 5.2;
            const sinY = Math.sin(yaw);
            const cosY = Math.cos(yaw);
            const moveX = (-sinY * forward + cosY * strafe) * speed * safeDt;
            const moveZ = (-cosY * forward - sinY * strafe) * speed * safeDt;
            const res = resolveCollisions(position.x + moveX, position.z + moveZ);
            const groundY = getTerrainHeight(res.x, res.z);
            position.set(res.x, groundY + EYE_HEIGHT_M, res.z);
            camera.position.copy(position);
        }
    }
    // Initialize at cam_entry
    const entryCam = REPLAY_CAMERAS[0];
    if (entryCam) {
        setPose(entryCam.pos, entryCam.lookAt);
    }
    return {
        update,
        setPose,
        goToCamera(id) {
            const found = REPLAY_CAMERAS.find((c) => c.id === id);
            if (found) {
                stopAutoWalk();
                setPose(found.pos, found.lookAt, found.eyeHeightOverride ?? EYE_HEIGHT_M);
                return true;
            }
            return false;
        },
        startAutoWalk,
        stopAutoWalk,
        getState: () => ({
            x: Number(position.x.toFixed(2)),
            y: Number(position.y.toFixed(2)),
            z: Number(position.z.toFixed(2)),
            collisionHits
        }),
        testWalkRouteClearance() {
            // Programmatically walk every 0.5m along the DOC track from z=+2 to z=-158
            let hits = 0;
            let maxStepJump = 0;
            let prevY = getTerrainHeight(getTrackCenterX(2.0), 2.0);
            for (let z = 2.0; z >= -158.0; z -= 0.5) {
                const x = getTrackCenterX(z);
                const res = resolveCollisions(x, z);
                if (res.hit)
                    hits++;
                const y = getTerrainHeight(res.x, res.z);
                maxStepJump = Math.max(maxStepJump, Math.abs(y - prevY));
                prevY = y;
            }
            return { sampledSteps: 321, routeCollisionBlocks: hits, maxHalfMeterHeightDeltaM: Number(maxStepJump.toFixed(3)) };
        }
    };
}
