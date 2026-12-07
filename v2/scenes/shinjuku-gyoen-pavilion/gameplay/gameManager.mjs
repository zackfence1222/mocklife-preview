import * as THREE from 'three/webgpu';
/**
 * Manages both gameplay modes for Shinjuku Gyoen Wooden Pavilion:
 * 1. Primary Mode ('rhythm'): Raindrop Ripple Rhythm & Weather-Clearing (玩法 D/C)
 *    - Spawns luminous expanding ripple notes on the pond
 *    - Tapping ripples plays a healing piano melody & builds combo
 *    - Higher combo clears the rain into golden Tyndall God Rays (耶稣光)
 * 2. Alternative Mode ('diorama'): Rainy Pavilion Diorama & Healing Wallpaper (玩法 E)
 *    - Freely toggle/place props (clear umbrella, sketchbook, coffee, chocolate, hydrangea, shoe last)
 *    - Freely control rain intensity, sunlight/god-rays & wallpaper HUD-hide mode
 */
export class ShinjukuGameManager {
    scene;
    waterMat;
    charactersAndProps;
    audio;
    onUIUpdate;
    onToast;
    onBanner;
    mode;
    sunlightTarget;
    sunlightCurrent;
    rainTarget;
    rainCurrent;
    rhythmActive;
    score;
    combo;
    maxCombo;
    sunbreakReached;
    spawnTimer;
    activeNotes;
    noteIdCounter;
    discoveredEggs;
    umbrellaState;
    propStates;
    shaderRipples;
    rippleWriteIdx;
    fxGroup;
    bursts;
    targetRingGeo;
    innerRingGeo;
    dropGeo;
    constructor({ scene, waterMat, charactersAndProps, audioEngine, onUIUpdate, onToast, onBanner, }) {
        this.scene = scene;
        this.waterMat = waterMat;
        this.charactersAndProps = charactersAndProps;
        this.audio = audioEngine;
        this.onUIUpdate = onUIUpdate;
        this.onToast = onToast;
        this.onBanner = onBanner;
        // Mode: 'rhythm' | 'diorama'
        this.mode = 'rhythm';
        // Weather state (target vs smoothed current)
        this.sunlightTarget = 0.14;
        this.sunlightCurrent = 0.14;
        this.rainTarget = 0.86;
        this.rainCurrent = 0.86;
        // Rhythm state
        this.rhythmActive = false;
        this.score = 0;
        this.combo = 0;
        this.maxCombo = 0;
        this.sunbreakReached = false;
        this.spawnTimer = 0;
        this.activeNotes = [];
        this.noteIdCounter = 0;
        // Easter Eggs discovered
        this.discoveredEggs = new Set();
        // Diorama prop states
        this.umbrellaState = 'folded'; // 'folded' | 'open' | 'hidden'
        this.propStates = {
            sketchbook: true,
            coffee: true,
            chocolate: true,
            hydrangea: true,
            shoeLast: false,
        };
        // GPU shader ripple pool (16 slots)
        this.shaderRipples = [];
        for (let i = 0; i < 16; i++) {
            this.shaderRipples.push({ x: 999, z: 999, radius: 0, alpha: 0, speed: 1.5, maxR: 2.2 });
        }
        this.rippleWriteIdx = 0;
        // 3D container for rhythm note rings & hit bursts
        this.fxGroup = new THREE.Group();
        this.fxGroup.name = 'rhythm_fx_group';
        this.scene.add(this.fxGroup);
        this.bursts = [];
        // Shared geometries for rhythm rings
        this.targetRingGeo = new THREE.RingGeometry(0.84, 0.94, 36);
        this.targetRingGeo.rotateX(-Math.PI / 2);
        this.innerRingGeo = new THREE.RingGeometry(0.88, 1.0, 32);
        this.innerRingGeo.rotateX(-Math.PI / 2);
        this.dropGeo = new THREE.SphereGeometry(0.065, 8, 8);
        this.dropGeo.scale(0.6, 1.9, 0.6);
    }
    setMode(newMode) {
        if (this.mode === newMode)
            return;
        this.mode = newMode;
        if (newMode === 'diorama') {
            this.stopRhythm(false);
        }
        this.emitUI();
    }
    startRhythm() {
        this.mode = 'rhythm';
        this.rhythmActive = true;
        this.score = 0;
        this.combo = 0;
        this.maxCombo = 0;
        this.sunbreakReached = false;
        this.sunlightTarget = 0.12;
        this.rainTarget = 0.88;
        this.spawnTimer = 0.4;
        this.clearAllNotes();
        this.onBanner?.('🌧️ 轻触池塘涟漪，奏响放晴钢琴曲！');
        this.emitUI();
    }
    stopRhythm(showToast = true) {
        this.rhythmActive = false;
        this.clearAllNotes();
        if (showToast) {
            this.onToast?.('已暂停雨滴音游，可自由漫游或切换微缩凉亭布置。');
        }
        this.emitUI();
    }
    clearAllNotes() {
        for (const n of this.activeNotes) {
            this.fxGroup.remove(n.group);
        }
        this.activeNotes = [];
    }
    /** Push a visual ripple into the pond TSL shader ring buffer */
    spawnWaterRipple(x, z, speed = 1.65, maxR = 2.4, alpha = 1.0) {
        const slot = this.shaderRipples[this.rippleWriteIdx];
        this.rippleWriteIdx = (this.rippleWriteIdx + 1) % 16;
        if (!slot)
            return;
        slot.x = x;
        slot.z = z;
        slot.radius = 0.08;
        slot.alpha = alpha;
        slot.speed = speed;
        slot.maxR = maxR;
    }
    /** Spawn a 3D rhythm ripple target note on the pond */
    spawnRhythmNote() {
        // Keep notes cleanly inside the visible pond area in front of pavilion
        const x = (Math.random() - 0.5) * 7.6;
        const z = -3.8 + Math.random() * 5.6;
        const group = new THREE.Group();
        group.position.set(x, 0.04, z);
        // Outer glowing target ring (radius ~0.90m)
        const targetMat = new THREE.MeshBasicMaterial({
            color: 0xffe994,
            transparent: true,
            opacity: 0.88,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
        const targetRing = new THREE.Mesh(this.targetRingGeo, targetMat);
        group.add(targetRing);
        // Expanding inner ripple ring (scales from 0.10 to 1.25)
        const innerMat = new THREE.MeshBasicMaterial({
            color: 0x9cf7ff,
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
        const innerRing = new THREE.Mesh(this.innerRingGeo, innerMat);
        innerRing.scale.setScalar(0.1);
        group.add(innerRing);
        // Falling luminous raindrop bead above target
        const dropMat = new THREE.MeshBasicMaterial({
            color: 0xd8fcff,
            transparent: true,
            opacity: 0.95,
        });
        const dropMesh = new THREE.Mesh(this.dropGeo, dropMat);
        dropMesh.position.y = 3.2;
        group.add(dropMesh);
        this.fxGroup.add(group);
        this.spawnWaterRipple(x, z, 1.1, 1.8, 0.75);
        this.activeNotes.push({
            id: ++this.noteIdCounter,
            x,
            z,
            group,
            targetRing,
            innerRing,
            dropMesh,
            targetMat,
            innerMat,
            progress: 0, // 0 -> 1.0 (ideal hit at 0.82)
            duration: Math.max(1.55, 2.25 - this.combo * 0.025),
            hit: false,
        });
    }
    spawnHitBurst(x, z, colorHex) {
        const geo = new THREE.RingGeometry(0.65, 1.08, 28);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: 0.95,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(x, 0.06, z);
        this.fxGroup.add(mesh);
        this.bursts.push({ mesh, mat, age: 0, maxAge: 0.55 });
    }
    /**
     * Handle tapping/clicking a world point on the pond water surface.
     */
    handlePondTap(worldPoint) {
        this.spawnWaterRipple(worldPoint.x, worldPoint.z, 1.85, 2.6, 1.0);
        if (!this.rhythmActive) {
            this.audio.playAmbientTap();
            return false;
        }
        // Find closest active rhythm note within generous touch radius
        let bestNote = null;
        let bestDist = 2.05; // generous touch-friendly radius in meters
        for (const note of this.activeNotes) {
            if (note.hit)
                continue;
            const d = Math.hypot(worldPoint.x - note.x, worldPoint.z - note.z);
            if (d < bestDist) {
                bestDist = d;
                bestNote = note;
            }
        }
        if (bestNote) {
            this.evaluateNoteHit(bestNote);
            return true;
        }
        // Tapped empty pond during rhythm -> gentle ambient water note
        this.audio.playAmbientTap();
        return false;
    }
    /**
     * One-tap beat assist (Spacebar or Mobile Rhythm Tap Button):
     * Automatically targets the note closest to ideal hit timing!
     */
    handleBeatAssistTap() {
        if (!this.rhythmActive) {
            this.startRhythm();
            return;
        }
        if (this.activeNotes.length === 0)
            return;
        let best = null;
        let bestErr = Infinity;
        for (const n of this.activeNotes) {
            if (n.hit)
                continue;
            const err = Math.abs(n.progress - 0.82);
            if (err < bestErr) {
                bestErr = err;
                best = n;
            }
        }
        if (best && bestErr < 0.42) {
            this.evaluateNoteHit(best);
        }
        else {
            this.audio.playAmbientTap();
        }
    }
    evaluateNoteHit(note) {
        note.hit = true;
        this.fxGroup.remove(note.group);
        const err = Math.abs(note.progress - 0.82);
        if (err <= 0.16) {
            // PERFECT!
            this.combo += 1;
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            this.score += 150 + this.combo * 15;
            this.sunlightTarget = Math.min(1.0, this.sunlightTarget + 0.11);
            this.rainTarget = Math.max(0.14, 0.90 - this.sunlightTarget * 0.72);
            this.audio.playRippleHit('PERFECT');
            this.spawnWaterRipple(note.x, note.z, 2.2, 3.2, 1.2);
            this.spawnHitBurst(note.x, note.z, 0xffe885);
            this.onBanner?.(`✨ PERFECT!  ${this.combo} COMBO`);
        }
        else if (err <= 0.34) {
            // GOOD!
            this.combo += 1;
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            this.score += 80 + this.combo * 8;
            this.sunlightTarget = Math.min(1.0, this.sunlightTarget + 0.065);
            this.rainTarget = Math.max(0.16, 0.90 - this.sunlightTarget * 0.70);
            this.audio.playRippleHit('GOOD');
            this.spawnWaterRipple(note.x, note.z, 1.9, 2.5, 1.0);
            this.spawnHitBurst(note.x, note.z, 0x8ef5ff);
            this.onBanner?.(`💧 GOOD!  ${this.combo} COMBO`);
        }
        else {
            // Too early
            this.combo = 0;
            this.audio.playRippleHit('MISS');
            this.onBanner?.('💧 稍早了一拍，等待涟漪重合轻触');
        }
        // Celebrate full Tyndall God Rays sunbreak!
        if (!this.sunbreakReached && this.sunlightTarget >= 0.96) {
            this.sunbreakReached = true;
            this.audio.playSunbreakChord();
            this.onToast?.('☀️ 雨过天晴！丁达尔效应（耶稣光）穿过新宿御苑的翡翠林冠倾泻而下！');
        }
        this.emitUI();
    }
    /** Handle clicking one of the safe homage Easter Egg props */
    handleEasterEggClick(userData) {
        if (!userData || !userData.isEasterEgg || !userData.propId)
            return;
        this.discoveredEggs.add(userData.propId);
        this.audio.playSoftClick();
        this.onToast?.(`${userData.title ?? ''} — ${userData.desc ?? ''}`);
        this.emitUI();
    }
    // =========================================================================
    // MODE E: DIORAMA PROP & WEATHER CONTROLS
    // =========================================================================
    cycleUmbrella() {
        const order = ['folded', 'open', 'hidden'];
        const idx = (order.indexOf(this.umbrellaState) + 1) % order.length;
        this.umbrellaState = order[idx] ?? 'folded';
        this.charactersAndProps.setUmbrellaState(this.umbrellaState);
        this.audio.playSoftClick();
        const labels = {
            folded: '🌂 透明雨伞：收起斜倚木柱',
            open: '☂️ 透明雨伞：撑开静置石阶旁',
            hidden: '✨ 透明雨伞：已收起',
        };
        this.onToast?.(labels[this.umbrellaState]);
        this.emitUI();
    }
    toggleProp(propKey) {
        if (!(propKey in this.propStates))
            return;
        this.propStates[propKey] = !this.propStates[propKey];
        const obj = this.charactersAndProps.interactiveProps[propKey];
        if (obj)
            obj.visible = this.propStates[propKey];
        this.audio.playSoftClick();
        this.emitUI();
    }
    applyWeatherPreset(preset) {
        if (preset === 'monsoon') {
            this.rainTarget = 0.95;
            this.sunlightTarget = 0.05;
        }
        else if (preset === 'drizzle') {
            this.rainTarget = 0.58;
            this.sunlightTarget = 0.36;
        }
        else if (preset === 'sunshower') {
            this.rainTarget = 0.42;
            this.sunlightTarget = 0.88;
            this.audio.playSunbreakChord();
        }
        else if (preset === 'after_rain') {
            this.rainTarget = 0.04;
            this.sunlightTarget = 1.0;
        }
        this.emitUI();
    }
    setManualRain(val) {
        this.rainTarget = Math.max(0, Math.min(1, val));
        this.emitUI();
    }
    setManualSunlight(val) {
        this.sunlightTarget = Math.max(0, Math.min(1, val));
        this.emitUI();
    }
    emitUI() {
        this.onUIUpdate?.({
            mode: this.mode,
            rhythmActive: this.rhythmActive,
            score: this.score,
            combo: this.combo,
            maxCombo: this.maxCombo,
            sunlight: this.sunlightTarget,
            rain: this.rainTarget,
            sunbreakReached: this.sunbreakReached,
            eggsFound: this.discoveredEggs.size,
            umbrellaState: this.umbrellaState,
            propStates: { ...this.propStates },
        });
    }
    update(dt) {
        // Smoothly interpolate weather & audio rain ambience
        const lerpRate = Math.min(1, dt * 1.85);
        this.sunlightCurrent += (this.sunlightTarget - this.sunlightCurrent) * lerpRate;
        this.rainCurrent += (this.rainTarget - this.rainCurrent) * lerpRate;
        this.audio.setRainIntensity(this.rainCurrent);
        // Update GPU shader ripple pool
        const uniformArr = this.waterMat.uniforms.uRipples.value;
        for (let i = 0; i < 16; i++) {
            const rp = this.shaderRipples[i];
            const uVec = uniformArr[i];
            if (!rp || !uVec)
                continue;
            if (rp.alpha > 0.002) {
                rp.radius += rp.speed * dt;
                rp.alpha = Math.max(0, 1.0 - rp.radius / rp.maxR);
                uVec.set(rp.x, rp.z, rp.radius, rp.alpha);
            }
            else {
                uVec.set(999, 999, 0, 0);
            }
        }
        // Update Rhythm Notes
        if (this.rhythmActive) {
            this.spawnTimer -= dt;
            if (this.spawnTimer <= 0 && this.activeNotes.length < 4) {
                this.spawnRhythmNote();
                this.spawnTimer = Math.max(0.85, 1.48 - this.combo * 0.02);
            }
            const remaining = [];
            for (const note of this.activeNotes) {
                if (note.hit)
                    continue;
                note.progress += dt / note.duration;
                // Falling drop reaches water around progress = 0.24
                if (note.progress < 0.25) {
                    const t = note.progress / 0.25;
                    note.dropMesh.position.y = 3.2 * (1 - t * t);
                    note.dropMesh.visible = true;
                }
                else {
                    note.dropMesh.visible = false;
                }
                // Expanding inner ripple ring aligns with target ring (radius 0.89) at progress = 0.82
                const ringScale = 0.12 + (note.progress / 0.82) * 0.78;
                note.innerRing.scale.setScalar(ringScale);
                // Turn golden when inside PERFECT window!
                const err = Math.abs(note.progress - 0.82);
                if (err < 0.16) {
                    note.innerMat.color.setHex(0xffe97d);
                    note.targetMat.color.setHex(0xffffff);
                }
                else {
                    note.innerMat.color.setHex(0x88f3ff);
                    note.targetMat.color.setHex(0xffe994);
                }
                if (note.progress >= 1.08) {
                    // Missed note
                    this.fxGroup.remove(note.group);
                    this.combo = 0;
                    this.sunlightTarget = Math.max(0.08, this.sunlightTarget - 0.04);
                    this.rainTarget = Math.min(0.92, 0.90 - this.sunlightTarget * 0.70);
                    this.emitUI();
                }
                else {
                    remaining.push(note);
                }
            }
            this.activeNotes = remaining;
        }
        // Update Hit Bursts
        const aliveBursts = [];
        for (const b of this.bursts) {
            b.age += dt;
            if (b.age >= b.maxAge) {
                this.fxGroup.remove(b.mesh);
                b.mesh.geometry.dispose();
                b.mat.dispose();
            }
            else {
                const t = b.age / b.maxAge;
                b.mesh.scale.setScalar(1.0 + t * 1.45);
                b.mat.opacity = (1.0 - t) * 0.9;
                aliveBursts.push(b);
            }
        }
        this.bursts = aliveBursts;
    }
}
