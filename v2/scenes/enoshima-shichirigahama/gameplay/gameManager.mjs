import * as THREE from 'three/webgpu';
import { createAnimeBlackKite, } from '../assets/catsKitesAndEggs.mjs';
import { createTakoSenbeiTexture } from '../utils/animeTextures.mjs';
/**
 * Manages both playable modes:
 * 1. Mode B (Primary): High-Density Hidden Object Pilgrimage (15 items)
 * 2. Mode D (Alternative): "保护章鱼仙贝大作战" — Rhythmic Kite-Dodge Mini-Game
 */
export class EnoshimaGameManager {
    scene;
    camera;
    collectibles;
    audio;
    cb;
    mode = 'hidden_object';
    activeHintId = null;
    hintTimer = 0;
    particles = [];
    particleGeo;
    heldSenbei;
    swoopKite;
    shadowGroup;
    shadowDisc;
    approachRingMat;
    approachRing;
    kdState;
    constructor({ scene, camera, collectibles, audio, callbacks, }) {
        this.scene = scene;
        this.camera = camera;
        this.collectibles = collectibles;
        this.audio = audio;
        this.cb = callbacks ?? {};
        this.particleGeo = new THREE.OctahedronGeometry(0.14, 0);
        // Build Mode D (Kite-Dodge) 3D actors: foreground Tako Senbei, Swooping Kite, Warning Shadow Ring
        this._initKiteDodgeActors();
        this.kdState = {
            running: false,
            hp: 3,
            score: 0,
            combo: 0,
            wave: 0,
            maxWaves: 8,
            phase: 'idle',
            timer: 0,
            swoopDuration: 1.55,
            perfectWindowStart: 0.68,
            perfectWindowEnd: 0.94,
            goodWindowStart: 0.5,
            goodWindowEnd: 0.98,
            strollZ: 58.0,
            hitAnim: 0,
            dodgeAnim: 0,
        };
    }
    _initKiteDodgeActors() {
        // 1. Foreground held Tako Senbei (attached to camera when in kite_dodge mode)
        const senbeiTex = createTakoSenbeiTexture();
        const senbeiMat = new THREE.MeshBasicMaterial({
            map: senbeiTex,
            transparent: true,
            alphaTest: 0.15,
            side: THREE.DoubleSide,
            depthTest: false,
        });
        this.heldSenbei = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), senbeiMat);
        this.heldSenbei.position.set(0.36, -0.3, -1.05);
        this.heldSenbei.rotation.set(0.18, -0.22, 0.08);
        this.heldSenbei.renderOrder = 995;
        this.heldSenbei.visible = false;
        this.camera.add(this.heldSenbei);
        // 2. Swooping Attack Kite
        this.swoopKite = createAnimeBlackKite({ scale: 1.35 });
        this.swoopKite.visible = false;
        this.scene.add(this.swoopKite);
        // 3. Ground Warning Shadow & Shrinking Timing Ring
        this.shadowGroup = new THREE.Group();
        this.shadowGroup.visible = false;
        const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), new THREE.MeshBasicMaterial({
            color: 0x160e1f,
            transparent: true,
            opacity: 0.52,
            depthWrite: false,
        }));
        shadowDisc.rotation.x = -Math.PI / 2;
        this.shadowGroup.add(shadowDisc);
        this.shadowDisc = shadowDisc;
        // Target sweet-spot ring (golden)
        const targetRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.02, 32), new THREE.MeshBasicMaterial({
            color: 0xffd54f,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.9,
            depthWrite: false,
        }));
        targetRing.rotation.x = -Math.PI / 2;
        targetRing.position.y = 0.03;
        this.shadowGroup.add(targetRing);
        // Shrinking approach ring (red -> gold when inside sweet spot)
        this.approachRingMat = new THREE.MeshBasicMaterial({
            color: 0xff4d4f,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
        });
        this.approachRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.08, 32), this.approachRingMat);
        this.approachRing.rotation.x = -Math.PI / 2;
        this.approachRing.position.y = 0.04;
        this.shadowGroup.add(this.approachRing);
        this.scene.add(this.shadowGroup);
    }
    // =========================================================================
    // MODE B: HIDDEN OBJECT PILGRIMAGE
    // =========================================================================
    getProgress() {
        const found = this.collectibles.filter((c) => c.found).length;
        const catsFound = this.collectibles.filter((c) => c.category === 'cat' && c.found).length;
        const senbeiFound = this.collectibles.filter((c) => c.category === 'senbei' && c.found).length;
        const stickersFound = this.collectibles.filter((c) => c.category === 'sticker' && c.found).length;
        const eggsFound = this.collectibles.filter((c) => c.category === 'easter_egg' && c.found).length;
        return {
            found,
            total: this.collectibles.length,
            catsFound,
            catsTotal: 10,
            senbeiFound,
            senbeiTotal: 1,
            stickersFound,
            stickersTotal: 2,
            eggsFound,
            eggsTotal: 2,
        };
    }
    tryCollectById(id) {
        const item = this.collectibles.find((c) => c.id === id);
        if (!item || item.found)
            return null;
        item.found = true;
        if (this.activeHintId === id) {
            this.activeHintId = null;
            this.hintTimer = 0;
        }
        // Play category-appropriate sound
        if (item.category === 'cat')
            this.audio?.playCatMeow();
        else if (item.category === 'senbei')
            this.audio?.playHawkCry();
        else
            this.audio?.playDiscoveryChime();
        // Hide the stolen senbei cracker from the kite once rescued!
        const senbeiMesh = item.group.userData.senbeiMesh;
        if (item.id === 'stolen_senbei' && senbeiMesh) {
            senbeiMesh.visible = false;
        }
        // Spawn 3D sparkle burst at the item's world position
        const worldPos = new THREE.Vector3();
        item.group.getWorldPosition(worldPos);
        this._spawnSparkleBurst(worldPos, item.category === 'cat' ? 0xff9ec4 : 0xffe066);
        const progress = this.getProgress();
        this.cb.onItemFound?.(item, progress);
        if (progress.found === progress.total) {
            this.audio?.playVictoryFanfare();
            this.cb.onAllFound?.(progress);
        }
        return item;
    }
    triggerHint(specificId = null) {
        const remaining = this.collectibles.filter((c) => !c.found);
        const firstRemaining = remaining[0];
        if (!firstRemaining)
            return null;
        const next = specificId
            ? remaining.find((c) => c.id === specificId) ?? firstRemaining
            : firstRemaining;
        this.activeHintId = next.id;
        this.hintTimer = 8.0;
        const targetWorld = new THREE.Vector3();
        next.group.getWorldPosition(targetWorld);
        this.cb.onHintTriggered?.(next, targetWorld);
        return next;
    }
    _spawnSparkleBurst(origin, colorHex = 0xffe066) {
        const mat = new THREE.MeshBasicMaterial({ color: colorHex });
        for (let i = 0; i < 14; i++) {
            const m = new THREE.Mesh(this.particleGeo, mat);
            m.position.copy(origin);
            const a = (i / 14) * Math.PI * 2;
            const spd = 1.8 + Math.random() * 2.2;
            const vel = new THREE.Vector3(Math.cos(a) * spd, 2.0 + Math.random() * 2.2, Math.sin(a) * spd);
            this.scene.add(m);
            this.particles.push({ mesh: m, vel, life: 1.0 });
        }
    }
    // =========================================================================
    // MODE D: "保护章鱼仙贝大作战" (Kite-Dodge Timing Mini-Game)
    // =========================================================================
    startKiteDodge() {
        this.mode = 'kite_dodge';
        this.heldSenbei.visible = true;
        this.heldSenbei.scale.setScalar(1.0);
        this.swoopKite.visible = false;
        this.shadowGroup.visible = false;
        this.kdState = {
            running: true,
            hp: 3,
            score: 0,
            combo: 0,
            wave: 0,
            maxWaves: 8,
            phase: 'cooldown',
            timer: 1.1,
            swoopDuration: 1.55,
            perfectWindowStart: 0.66,
            perfectWindowEnd: 0.94,
            goodWindowStart: 0.48,
            goodWindowEnd: 0.99,
            strollZ: 58.0,
            hitAnim: 0,
            dodgeAnim: 0,
        };
        this.cb.onKiteDodgeUpdate?.(this.kdState, '准备出发！观察天空老鹰与地面影子，时机到了点击屏幕或按空格驱赶！');
    }
    stopKiteDodge() {
        this.mode = 'hidden_object';
        this.kdState.running = false;
        this.heldSenbei.visible = false;
        this.swoopKite.visible = false;
        this.shadowGroup.visible = false;
    }
    handleKiteDodgeAction() {
        if (this.mode !== 'kite_dodge' || !this.kdState.running)
            return;
        if (this.kdState.phase !== 'swooping')
            return;
        const p = this.kdState.timer / this.kdState.swoopDuration;
        if (p >= this.kdState.perfectWindowStart &&
            p <= this.kdState.perfectWindowEnd) {
            // PERFECT!
            this.kdState.combo += 1;
            this.kdState.score += 300 + this.kdState.combo * 50;
            this.kdState.dodgeAnim = 0.55;
            this.kdState.phase = 'resolved';
            this.kdState.timer = 0.65;
            this.audio?.playDiscoveryChime();
            this._spawnSparkleBurst(this.shadowGroup.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffe066);
            this.cb.onKiteDodgeFeedback?.('PERFECT! 完美驱赶！', 'perfect', this.kdState);
        }
        else if (p >= this.kdState.goodWindowStart &&
            p <= this.kdState.goodWindowEnd) {
            // GOOD!
            this.kdState.combo += 1;
            this.kdState.score += 150 + this.kdState.combo * 25;
            this.kdState.dodgeAnim = 0.45;
            this.kdState.phase = 'resolved';
            this.kdState.timer = 0.65;
            this.audio?.playSoftTick();
            this.cb.onKiteDodgeFeedback?.('GOOD! 险险闪避！', 'good', this.kdState);
        }
        else {
            // Too early!
            this.kdState.combo = 0;
            this.cb.onKiteDodgeFeedback?.('太早啦！等老鹰影子缩进金圈！', 'early', this.kdState);
        }
    }
    update(elapsed, dt) {
        // Update hint timer
        if (this.hintTimer > 0) {
            this.hintTimer -= dt;
            if (this.hintTimer <= 0)
                this.activeHintId = null;
        }
        // Update celebration sparkle particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const pt = this.particles[i];
            if (!pt)
                continue;
            pt.life -= dt * 1.4;
            pt.vel.y -= dt * 5.2;
            pt.mesh.position.addScaledVector(pt.vel, dt);
            pt.mesh.rotation.y += dt * 6.0;
            pt.mesh.scale.setScalar(Math.max(0.01, pt.life));
            if (pt.life <= 0) {
                this.scene.remove(pt.mesh);
                this.particles.splice(i, 1);
            }
        }
        // Update Mode D: Kite-Dodge Mini-Game
        if (this.mode === 'kite_dodge' && this.kdState.running) {
            this._updateKiteDodge(elapsed, dt);
        }
    }
    _updateKiteDodge(elapsed, dt) {
        const s = this.kdState;
        // Gentle stroll forward along Enoshima Benten Bridge toward the island!
        s.strollZ -= dt * 2.1;
        if (s.strollZ < 16.0)
            s.strollZ = 58.0;
        const bob = Math.sin(elapsed * 6.2) * 0.055;
        this.camera.position.set(0.0, 4.95 + bob, s.strollZ);
        this.camera.lookAt(0.0, 5.4, s.strollZ - 20.0);
        // Animate foreground held Tako Senbei
        if (s.dodgeAnim > 0) {
            s.dodgeAnim = Math.max(0, s.dodgeAnim - dt);
            const lift = Math.sin((s.dodgeAnim / 0.55) * Math.PI);
            this.heldSenbei.position.set(0.36 - lift * 0.28, -0.3 + lift * 0.14, -1.05);
            this.heldSenbei.rotation.z = 0.08 + lift * 0.55;
        }
        else if (s.hitAnim > 0) {
            s.hitAnim = Math.max(0, s.hitAnim - dt);
            this.heldSenbei.position.set(0.36 + Math.sin(elapsed * 45) * 0.05, -0.3, -1.05);
        }
        else {
            this.heldSenbei.position.set(0.36, -0.3 + bob * 0.5, -1.05);
            this.heldSenbei.rotation.z = 0.08 + Math.sin(elapsed * 3.1) * 0.04;
        }
        const groundTarget = new THREE.Vector3(0, 3.24, s.strollZ - 4.4);
        this.shadowGroup.position.copy(groundTarget);
        if (s.phase === 'cooldown') {
            s.timer -= dt;
            if (s.timer <= 0) {
                if (s.wave >= s.maxWaves) {
                    s.running = false;
                    s.phase = 'finished';
                    this.swoopKite.visible = false;
                    this.shadowGroup.visible = false;
                    this.audio?.playVictoryFanfare();
                    this.cb.onKiteDodgeFinish?.(true, s);
                    return;
                }
                s.wave += 1;
                s.phase = 'swooping';
                s.timer = 0;
                // Readable coastal rhythm slightly accelerating per wave
                s.swoopDuration = Math.max(1.35, 1.92 - s.wave * 0.06);
                this.swoopKite.visible = true;
                this.shadowGroup.visible = true;
                this.audio?.playHawkCry();
                this.cb.onKiteDodgeUpdate?.(s, `第 ${s.wave}/${s.maxWaves} 波！老鹰俯冲中...`);
            }
        }
        else if (s.phase === 'swooping') {
            s.timer += dt;
            const p = Math.min(1.0, s.timer / s.swoopDuration);
            // Kite dives from high front-left toward the senbei!
            const startPos = new THREE.Vector3(-12 + (s.wave % 2) * 24, 19.5, s.strollZ - 26);
            const divePos = new THREE.Vector3().lerpVectors(startPos, new THREE.Vector3(0.2, 4.9, s.strollZ - 1.2), p * p);
            this.swoopKite.position.copy(divePos);
            this.swoopKite.lookAt(0.2, 4.8, s.strollZ - 1.0);
            const leftWing = this.swoopKite.userData.leftWing;
            const rightWing = this.swoopKite.userData.rightWing;
            if (leftWing && rightWing) {
                leftWing.rotation.z = -0.35 + Math.sin(elapsed * 16) * 0.25;
                rightWing.rotation.z = 0.35 - Math.sin(elapsed * 16) * 0.25;
            }
            // Shrink warning ring toward 1.0 scale (sweet spot!)
            const ringScale = 3.2 - p * 2.25;
            this.approachRing.scale.setScalar(Math.max(0.2, ringScale));
            this.shadowDisc.scale.setScalar(0.35 + p * 0.85);
            const inSweet = p >= s.perfectWindowStart && p <= s.perfectWindowEnd;
            this.approachRingMat.color.setHex(inSweet ? 0x52ffa8 : 0xff4d4f);
            if (p >= 1.0) {
                // MISS! Kite grabbed a bite of the Tako Senbei!
                s.hp -= 1;
                s.combo = 0;
                s.hitAnim = 0.5;
                this.heldSenbei.scale.setScalar(Math.max(0.55, 0.55 + (s.hp / 3) * 0.45));
                this.audio?.playMissThud();
                if (s.hp <= 0) {
                    s.running = false;
                    s.phase = 'finished';
                    this.swoopKite.visible = false;
                    this.shadowGroup.visible = false;
                    this.cb.onKiteDodgeFeedback?.('仙贝被抢光啦！', 'miss', s);
                    this.cb.onKiteDodgeFinish?.(false, s);
                }
                else {
                    s.phase = 'resolved';
                    s.timer = 1.15;
                    this.cb.onKiteDodgeFeedback?.('哎呀！仙贝被老鹰叼走一口！', 'miss', s);
                }
            }
        }
        else if (s.phase === 'resolved') {
            s.timer -= dt;
            // Kite climbs away upward
            this.swoopKite.position.y += dt * 16;
            this.swoopKite.position.z -= dt * 14;
            this.shadowGroup.visible = false;
            if (s.timer <= 0) {
                this.swoopKite.visible = false;
                s.phase = 'cooldown';
                s.timer = 1.35;
            }
        }
    }
}
