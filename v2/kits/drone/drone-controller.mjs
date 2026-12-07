/**
 * Unified 6-DoF Drone Flight Controller (`web/src/kits/drone/drone-controller.ts`).
 * Supports low-altitude 3DGS flight (CINE / FPV / AUTO) and high-altitude whole-city flight
 * (CINE / JET / AUTO), with continuous 360° look, mobile touch virtual stick + climb inputs,
 * strict input clearing on pause/blur, and leak-free `dispose()`.
 */
import * as THREE from 'three';
function lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI)
        diff += Math.PI * 2;
    return a + diff * t;
}
export class DroneFlightController {
    camera;
    domElement;
    position = new THREE.Vector3();
    velocity = new THREE.Vector3();
    yaw = 0;
    pitch = 0;
    roll = 0;
    throttleMult = 1.0;
    modes;
    profile;
    baseFov;
    onModeAutoExit;
    getTerrainHeight;
    modeIndex = 0;
    baseSpeed = 4.0;
    currentFov;
    boostTimer = 0;
    paused = false;
    rthActive = false;
    spawnPos = new THREE.Vector3();
    spawnYaw = 0;
    spawnPitch = 0;
    targetPos = new THREE.Vector3();
    targetYaw = 0;
    targetPitch = 0;
    autoTime = 0;
    keys = new Set();
    dragging = false;
    activePointerId = null;
    lastPointerX = 0;
    lastPointerY = 0;
    pointerLocked = false;
    // Touch virtual joystick & altitude button inputs
    stickStrafe = 0;
    stickForward = 0;
    touchClimb = 0;
    _euler = new THREE.Euler(0, 0, 0, 'YXZ');
    _rightEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    _fwd = new THREE.Vector3();
    _right = new THREE.Vector3();
    _up = new THREE.Vector3(0, 1, 0);
    _accel = new THREE.Vector3();
    _prevPos = new THREE.Vector3();
    _autoTarget = new THREE.Vector3();
    cleanups = [];
    constructor(camera, domElement, options) {
        this.camera = camera;
        this.domElement = domElement;
        this.profile = options.profile;
        this.modes = options.profile === 'macro-city' ? ['CINE', 'JET', 'AUTO'] : ['CINE', 'FPV', 'AUTO'];
        this.baseFov = options.baseFov;
        this.currentFov = options.baseFov;
        this.onModeAutoExit = options.onModeAutoExit;
        this.getTerrainHeight = options.getTerrainHeight ?? (() => 0);
        this.bindEvents();
    }
    get mode() {
        return this.modes[this.modeIndex] ?? 'CINE';
    }
    get isFastMode() {
        return this.mode === 'FPV' || this.mode === 'JET';
    }
    cycleMode() {
        this.modeIndex = (this.modeIndex + 1) % this.modes.length;
        this.rthActive = false;
        if (this.mode === 'AUTO')
            this.autoTime = 0;
        return this.mode;
    }
    setMode(modeName) {
        const idx = this.modes.indexOf(modeName);
        if (idx >= 0) {
            this.modeIndex = idx;
            if (modeName === 'AUTO')
                this.autoTime = 0;
        }
    }
    setPaused(paused) {
        this.paused = paused;
        if (paused) {
            this.clearTransientInputs();
        }
    }
    clearTransientInputs() {
        this.keys.clear();
        this.dragging = false;
        this.activePointerId = null;
        this.stickStrafe = 0;
        this.stickForward = 0;
        this.touchClimb = 0;
        if (document.pointerLockElement === this.domElement) {
            document.exitPointerLock?.();
        }
    }
    setTouchStick(strafe, forward) {
        this.stickStrafe = THREE.MathUtils.clamp(strafe, -1, 1);
        this.stickForward = THREE.MathUtils.clamp(forward, -1, 1);
        if (Math.abs(strafe) > 0.05 || Math.abs(forward) > 0.05) {
            this.cancelAutoPilot();
        }
    }
    setTouchClimb(dir) {
        this.touchClimb = THREE.MathUtils.clamp(dir, -1, 1);
        if (Math.abs(dir) > 0.05) {
            this.cancelAutoPilot();
        }
    }
    setSpawnPose(params) {
        if (params.baseSpeed !== undefined) {
            this.baseSpeed = params.baseSpeed;
        }
        let nextYaw = params.yawDeg !== undefined ? THREE.MathUtils.degToRad(params.yawDeg) : 0;
        let nextPitch = params.pitchDeg !== undefined ? THREE.MathUtils.degToRad(params.pitchDeg) : 0;
        if (params.lookAt || params.quaternion) {
            const tmp = new THREE.Object3D();
            tmp.position.set(params.position[0], params.position[1], params.position[2]);
            if (params.lookAt) {
                tmp.lookAt(params.lookAt[0], params.lookAt[1], params.lookAt[2]);
            }
            else if (params.quaternion) {
                tmp.quaternion.set(params.quaternion[0], params.quaternion[1], params.quaternion[2], params.quaternion[3]).normalize();
            }
            const e = new THREE.Euler().setFromQuaternion(tmp.quaternion, 'YXZ');
            nextYaw = e.y;
            nextPitch = e.x;
        }
        const pitchMin = this.profile === 'macro-city' ? -1.42 : -1.38;
        const pitchMax = this.profile === 'macro-city' ? 0.95 : 1.38;
        nextPitch = THREE.MathUtils.clamp(nextPitch, pitchMin, pitchMax);
        this.spawnPos.set(params.position[0], params.position[1], params.position[2]);
        this.spawnYaw = nextYaw;
        this.spawnPitch = nextPitch;
        if (params.smooth) {
            this.targetPos.copy(this.spawnPos);
            this.targetYaw = nextYaw;
            this.targetPitch = nextPitch;
            this.rthActive = true;
            return;
        }
        this.position.copy(this.spawnPos);
        this.velocity.set(0, 0, 0);
        this.yaw = nextYaw;
        this.pitch = nextPitch;
        this.roll = 0;
        this.throttleMult = 1.0;
        this.rthActive = false;
        this.boostTimer = 0;
        this.applyToCamera();
    }
    flyToPose(params) {
        let nextYaw = params.yawDeg !== undefined ? THREE.MathUtils.degToRad(params.yawDeg) : this.yaw;
        let nextPitch = params.pitchDeg !== undefined ? THREE.MathUtils.degToRad(params.pitchDeg) : this.pitch;
        if (params.lookAt || params.quaternion) {
            const tmp = new THREE.Object3D();
            tmp.position.set(params.position[0], params.position[1], params.position[2]);
            if (params.lookAt) {
                tmp.lookAt(params.lookAt[0], params.lookAt[1], params.lookAt[2]);
            }
            else if (params.quaternion) {
                tmp.quaternion.set(params.quaternion[0], params.quaternion[1], params.quaternion[2], params.quaternion[3]).normalize();
            }
            const e = new THREE.Euler().setFromQuaternion(tmp.quaternion, 'YXZ');
            nextYaw = e.y;
            nextPitch = e.x;
        }
        const pitchMin = this.profile === 'macro-city' ? -1.42 : -1.38;
        const pitchMax = this.profile === 'macro-city' ? 0.95 : 1.38;
        nextPitch = THREE.MathUtils.clamp(nextPitch, pitchMin, pitchMax);
        if (params.instant) {
            this.position.set(params.position[0], params.position[1], params.position[2]);
            this.velocity.set(0, 0, 0);
            this.yaw = nextYaw;
            this.pitch = nextPitch;
            this.roll = 0;
            this.rthActive = false;
            this.applyToCamera();
        }
        else {
            this.targetPos.set(params.position[0], params.position[1], params.position[2]);
            this.targetYaw = nextYaw;
            this.targetPitch = nextPitch;
            this.rthActive = true;
            if (this.mode === 'AUTO') {
                this.setMode('CINE');
                this.onModeAutoExit?.();
            }
        }
    }
    startReturnHome() {
        this.targetPos.copy(this.spawnPos);
        this.targetYaw = this.spawnYaw;
        this.targetPitch = this.spawnPitch;
        this.rthActive = true;
        this.velocity.multiplyScalar(0.35);
        if (this.mode === 'AUTO') {
            this.setMode('CINE');
            this.onModeAutoExit?.();
        }
    }
    triggerBoost() {
        this.boostTimer = this.profile === 'macro-city' ? 1.1 : 0.85;
    }
    cancelAutoPilot() {
        this.rthActive = false;
        if (this.mode === 'AUTO') {
            this.setMode('CINE');
            this.onModeAutoExit?.();
        }
    }
    applyLookDelta(dx, dy) {
        if (this.paused)
            return;
        const sens = this.isFastMode ? 0.0028 : 0.0022;
        this.yaw -= dx * sens;
        const pitchMin = this.profile === 'macro-city' ? -1.42 : -1.38;
        const pitchMax = this.profile === 'macro-city' ? 0.95 : 1.38;
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, pitchMin, pitchMax);
        this.cancelAutoPilot();
    }
    listen(target, type, handler, options) {
        target.addEventListener(type, handler, options);
        this.cleanups.push(() => target.removeEventListener(type, handler, options));
    }
    bindEvents() {
        this.listen(window, 'keydown', (e) => {
            if (this.paused)
                return;
            const tgt = e.target;
            if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.tagName === 'SELECT'))
                return;
            const code = e.code;
            if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
                e.preventDefault();
            }
            this.keys.add(code);
            if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'Space', 'ShiftLeft', 'ShiftRight'].includes(code)) {
                this.cancelAutoPilot();
            }
        });
        this.listen(window, 'keyup', (e) => {
            this.keys.delete(e.code);
        });
        this.listen(window, 'blur', () => {
            this.clearTransientInputs();
        });
        this.listen(this.domElement, 'pointerdown', (e) => {
            if (this.paused)
                return;
            if (e.pointerType === 'mouse' && e.button !== 0)
                return;
            if (this.activePointerId !== null)
                return;
            this.dragging = true;
            this.activePointerId = e.pointerId;
            this.lastPointerX = e.clientX;
            this.lastPointerY = e.clientY;
            try {
                this.domElement.setPointerCapture(e.pointerId);
            }
            catch {
                // Synthetic pointer events may not support capture
            }
        });
        this.listen(window, 'pointermove', (e) => {
            if (this.paused)
                return;
            if (this.pointerLocked) {
                this.applyLookDelta(e.movementX, e.movementY);
            }
            else if (this.dragging && e.pointerId === this.activePointerId) {
                const dx = e.clientX - this.lastPointerX;
                const dy = e.clientY - this.lastPointerY;
                this.lastPointerX = e.clientX;
                this.lastPointerY = e.clientY;
                const mult = e.pointerType === 'touch' ? 1.35 : 1.0;
                this.applyLookDelta(dx * mult, dy * mult);
            }
        });
        const endDrag = (e) => {
            if (e.pointerId !== this.activePointerId)
                return;
            this.dragging = false;
            this.activePointerId = null;
        };
        this.listen(window, 'pointerup', endDrag);
        this.listen(window, 'pointercancel', endDrag);
        this.listen(this.domElement, 'dblclick', () => {
            if (this.paused)
                return;
            if (document.pointerLockElement === this.domElement) {
                document.exitPointerLock?.();
            }
            else {
                this.domElement.requestPointerLock?.();
            }
        });
        this.listen(document, 'pointerlockchange', () => {
            this.pointerLocked = document.pointerLockElement === this.domElement;
        });
        this.listen(this.domElement, 'wheel', (e) => {
            if (this.paused)
                return;
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.12 : 0.89;
            this.throttleMult = THREE.MathUtils.clamp(this.throttleMult * factor, 0.3, this.profile === 'macro-city' ? 4.0 : 3.5);
        }, { passive: false });
    }
    pollGamepad() {
        if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function')
            return null;
        const pads = navigator.getGamepads();
        const gp = pads[0];
        if (!gp)
            return null;
        const dz = (v) => (v !== undefined && Math.abs(v) >= 0.12 ? v : 0);
        return {
            yaw: -dz(gp.axes[0]),
            climb: -dz(gp.axes[1]),
            strafe: dz(gp.axes[2]),
            fwd: -dz(gp.axes[3]),
        };
    }
    update(dt) {
        const groundNow = this.getTerrainHeight(this.position.x, this.position.z);
        if (this.paused) {
            return {
                speed: 0,
                speedNorm: 0,
                climbRate: 0,
                agl: Math.max(0, this.position.y - groundNow),
            };
        }
        const cdt = Math.min(dt, 0.05);
        const fast = this.isFastMode;
        if (this.boostTimer > 0) {
            this.boostTimer = Math.max(0, this.boostTimer - cdt);
        }
        // Smooth autopilot (Return-To-Home or Landmark Fly-To)
        if (this.rthActive) {
            const rate = this.profile === 'macro-city' ? 3.6 : 3.2;
            const t = 1 - Math.exp(-rate * cdt);
            this.position.lerp(this.targetPos, t);
            this.yaw = lerpAngle(this.yaw, this.targetYaw, t);
            this.pitch = THREE.MathUtils.lerp(this.pitch, this.targetPitch, t);
            this.roll = THREE.MathUtils.lerp(this.roll, 0, t);
            this.velocity.multiplyScalar(0.85);
            const eps = this.profile === 'macro-city' ? 8.0 : 0.04;
            if (this.position.distanceTo(this.targetPos) < eps) {
                this.rthActive = false;
            }
            this.applyToCamera();
            return {
                speed: 0,
                speedNorm: 0,
                climbRate: 0,
                agl: Math.max(0, this.position.y - this.getTerrainHeight(this.position.x, this.position.z)),
            };
        }
        // Gentle AUTO scenic cruise
        if (this.mode === 'AUTO') {
            this.autoTime += cdt;
            this._prevPos.copy(this.position);
            if (this.profile === 'macro-city') {
                const rad = 1100;
                const w = 0.08;
                this._autoTarget.set(this.spawnPos.x + Math.sin(this.autoTime * w) * rad, this.spawnPos.y + Math.sin(this.autoTime * 0.16) * 85, this.spawnPos.z + (Math.cos(this.autoTime * w) - 1) * rad * 0.55);
                this.position.lerp(this._autoTarget, cdt * 1.4);
                this.yaw = this.spawnYaw + Math.sin(this.autoTime * 0.08) * 0.65;
                this.pitch = this.spawnPitch + Math.sin(this.autoTime * 0.13) * 0.04;
                this.roll = THREE.MathUtils.lerp(this.roll, -Math.cos(this.autoTime * w) * 0.055, cdt * 2.5);
            }
            else {
                const radius = this.baseSpeed * 0.42;
                const omega = 0.24;
                this._autoTarget.set(this.spawnPos.x + Math.sin(this.autoTime * omega) * radius, this.spawnPos.y + Math.sin(this.autoTime * 0.35) * (radius * 0.14), this.spawnPos.z + Math.sin(this.autoTime * omega * 2.0) * (radius * 0.45));
                this.position.lerp(this._autoTarget, cdt * 1.4);
                this.yaw = this.spawnYaw + Math.sin(this.autoTime * 0.19) * 0.42;
                this.pitch = this.spawnPitch + Math.sin(this.autoTime * 0.27) * 0.06;
                this.roll = THREE.MathUtils.lerp(this.roll, -Math.cos(this.autoTime * omega) * 0.045, cdt * 3);
            }
            this.velocity.copy(this.position).sub(this._prevPos).divideScalar(Math.max(0.001, cdt));
            this.applyToCamera();
            const spd = this.velocity.length();
            const refSpd = this.profile === 'macro-city' ? 85 : Math.max(0.1, this.baseSpeed);
            return {
                speed: spd,
                speedNorm: spd / refSpd,
                climbRate: this.velocity.y / refSpd,
                agl: Math.max(0, this.position.y - this.getTerrainHeight(this.position.x, this.position.z)),
            };
        }
        // Manual Pilot Controls (Keyboard + Touch Stick + Gamepad)
        const keyTurn = (this.keys.has('ArrowLeft') ? 1 : 0) - (this.keys.has('ArrowRight') ? 1 : 0);
        const keyTilt = (this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('ArrowDown') ? 1 : 0);
        const gp = this.pollGamepad();
        const yawSpeed = this.profile === 'macro-city' ? (fast ? 1.55 : 1.05) : (fast ? 1.9 : 1.25);
        const pitchMin = this.profile === 'macro-city' ? -1.42 : -1.38;
        const pitchMax = this.profile === 'macro-city' ? 0.95 : 1.38;
        this.yaw += (keyTurn + (gp ? gp.yaw * 1.4 : 0)) * yawSpeed * cdt;
        this.pitch = THREE.MathUtils.clamp(this.pitch + keyTilt * 0.9 * cdt, pitchMin, pitchMax);
        let inFwd = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0) + this.stickForward;
        let inStrafe = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0) + this.stickStrafe;
        let inClimb = (this.keys.has('Space') || this.keys.has('KeyE') ? 1 : 0) -
            (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyQ') || this.keys.has('KeyC') ? 1 : 0) +
            this.touchClimb;
        if (gp) {
            inFwd += gp.fwd;
            inStrafe += gp.strafe;
            inClimb += gp.climb;
        }
        this._euler.set(fast ? this.pitch : 0, this.yaw, 0, 'YXZ');
        this._fwd.set(0, 0, -1).applyEuler(this._euler).normalize();
        this._rightEuler.set(0, this.yaw, 0, 'YXZ');
        this._right.set(1, 0, 0).applyEuler(this._rightEuler).normalize();
        let maxSpeed;
        if (this.profile === 'macro-city') {
            const agl = Math.max(25, this.position.y - groundNow);
            const altScale = THREE.MathUtils.clamp(0.65 + agl / 420.0, 0.75, 4.2);
            const modeMult = fast ? 2.5 : 1.0;
            const boostMult = this.boostTimer > 0 ? 1.0 + 0.7 * (this.boostTimer / 1.1) : 1.0;
            maxSpeed = 85.0 * altScale * modeMult * this.throttleMult * boostMult;
        }
        else {
            const modeMult = fast ? 2.1 : 1.0;
            const boostMult = this.boostTimer > 0 ? 1.0 + 0.65 * (this.boostTimer / 0.85) : 1.0;
            maxSpeed = this.baseSpeed * this.throttleMult * modeMult * boostMult;
        }
        this._accel.set(0, 0, 0);
        this._accel.addScaledVector(this._fwd, inFwd);
        this._accel.addScaledVector(this._right, inStrafe);
        this._accel.addScaledVector(this._up, inClimb * (this.profile === 'macro-city' ? 0.65 : 0.82));
        if (this._accel.lengthSq() > 1)
            this._accel.normalize();
        const response = this.profile === 'macro-city' ? (fast ? 4.8 : 3.2) : (fast ? 6.5 : 4.2);
        const blend = 1 - Math.exp(-response * cdt);
        this.velocity.lerp(this._accel.multiplyScalar(maxSpeed), blend);
        const speed = this.velocity.length();
        this.position.addScaledVector(this.velocity, cdt);
        if (this.profile === 'macro-city') {
            const floorY = this.getTerrainHeight(this.position.x, this.position.z) + 48.0;
            if (this.position.y < floorY) {
                this.position.y = floorY;
                if (this.velocity.y < 0)
                    this.velocity.y = 0;
            }
            if (this.position.y > 4200.0) {
                this.position.y = 4200.0;
                if (this.velocity.y > 0)
                    this.velocity.y = 0;
            }
        }
        else if (speed < maxSpeed * 0.08) {
            this.position.y += Math.sin(performance.now() * 0.0022) * 0.0005 * this.baseSpeed;
        }
        const bankStr = this.profile === 'macro-city' ? (fast ? 0.24 : 0.085) : (fast ? 0.28 : 0.095);
        const targetRoll = THREE.MathUtils.clamp(-inStrafe * bankStr + keyTurn * bankStr * 0.55, -0.34, 0.34);
        this.roll = THREE.MathUtils.lerp(this.roll, targetRoll, 1 - Math.exp(-6.5 * cdt));
        const refSpeed = this.profile === 'macro-city' ? 85 * this.throttleMult : Math.max(0.1, this.baseSpeed * this.throttleMult);
        const speedNorm = speed / Math.max(0.1, refSpeed);
        const targetFov = fast
            ? this.baseFov + Math.min(18, speedNorm * 7.2 + (this.boostTimer > 0 ? 6 : 0))
            : this.baseFov + Math.min(5, speedNorm * 2.4 + (this.boostTimer > 0 ? 4 : 0));
        this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, 1 - Math.exp(-4.8 * cdt));
        if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
            this.camera.fov = this.currentFov;
            this.camera.updateProjectionMatrix();
        }
        this.applyToCamera();
        const agl = Math.max(0, this.position.y - this.getTerrainHeight(this.position.x, this.position.z));
        return {
            speed,
            speedNorm,
            climbRate: this.velocity.y / Math.max(0.1, refSpeed),
            agl,
        };
    }
    applyToCamera() {
        this.camera.position.copy(this.position);
        this._euler.set(this.pitch, this.yaw, this.roll, 'YXZ');
        this.camera.quaternion.setFromEuler(this._euler);
    }
    dispose() {
        this.clearTransientInputs();
        for (const fn of this.cleanups)
            fn();
        this.cleanups.length = 0;
    }
}
