/**
 * Aerial Waypoint Rings + Screen-Edge Guide Indicator (`web/src/kits/drone/flight-rings.ts`).
 * Styled in MockLife's warm sand-gold & slate-ice optical palette; cleanly disposable.
 */
import * as THREE from 'three';
export class AerialRingCourse {
    scene;
    group = new THREE.Group();
    enabled = true;
    activeIdx = 0;
    completedCount = 0;
    elapsedSec = 0;
    rings = [];
    bursts = [];
    ringRadius = 1.0;
    timerRunning = false;
    resetTimer = null;
    projVec = new THREE.Vector3();
    constructor(scene) {
        this.scene = scene;
        this.scene.add(this.group);
    }
    get totalCount() {
        return this.rings.length;
    }
    get activeRingPosition() {
        const r = this.rings[this.activeIdx];
        return r ? r.basePos : null;
    }
    get allRings() {
        return this.rings;
    }
    load(coords, ringRadius, showDisc = true) {
        this.clear();
        this.ringRadius = ringRadius;
        this.activeIdx = 0;
        this.completedCount = 0;
        this.elapsedSec = 0;
        this.timerRunning = false;
        coords.forEach((pt, idx) => {
            const nextPt = coords[(idx + 1) % coords.length] ?? pt;
            const pos = new THREE.Vector3(pt[0], pt[1], pt[2]);
            const nextPos = new THREE.Vector3(nextPt[0], nextPt[1], nextPt[2]);
            const holder = new THREE.Group();
            holder.position.copy(pos);
            if (coords.length > 1) {
                holder.lookAt(nextPos);
            }
            const outerGeo = new THREE.TorusGeometry(ringRadius, ringRadius * 0.052, 14, 48);
            const outerMat = new THREE.MeshBasicMaterial({
                color: 0xd8b36a,
                transparent: true,
                opacity: 0.88,
                depthWrite: false,
            });
            const outerMesh = new THREE.Mesh(outerGeo, outerMat);
            holder.add(outerMesh);
            const innerGeo = new THREE.TorusGeometry(ringRadius * 0.82, ringRadius * 0.022, 10, 36);
            const innerMat = new THREE.MeshBasicMaterial({
                color: 0xe6eff8,
                transparent: true,
                opacity: 0.65,
                depthWrite: false,
            });
            const innerMesh = new THREE.Mesh(innerGeo, innerMat);
            holder.add(innerMesh);
            const discGeo = new THREE.CircleGeometry(ringRadius * 0.8, 32);
            const discMat = new THREE.MeshBasicMaterial({
                color: 0xd8b36a,
                transparent: true,
                opacity: showDisc ? 0.06 : 0.0,
                side: THREE.DoubleSide,
                depthWrite: false,
            });
            const discMesh = new THREE.Mesh(discGeo, discMat);
            discMesh.visible = showDisc;
            holder.add(discMesh);
            this.group.add(holder);
            this.rings.push({
                holder,
                outerMesh,
                innerMesh,
                discMesh,
                basePos: pos.clone(),
                cleared: false,
            });
        });
        this.refreshVisuals();
        this.group.visible = this.enabled && this.rings.length > 0;
    }
    setEnabled(flag) {
        this.enabled = flag;
        this.group.visible = this.enabled && this.rings.length > 0;
    }
    refreshVisuals() {
        const total = this.rings.length;
        this.rings.forEach((r, idx) => {
            const isCurrent = idx === this.activeIdx && !r.cleared;
            const isNext = total > 1 && idx === (this.activeIdx + 1) % total && !r.cleared;
            if (r.cleared) {
                r.outerMesh.material.color.setHex(0x6dd49f);
                r.outerMesh.material.opacity = 0.22;
                r.innerMesh.material.opacity = 0.1;
                r.discMesh.material.opacity = 0.0;
            }
            else if (isCurrent) {
                r.outerMesh.material.color.setHex(0xe5c176);
                r.outerMesh.material.opacity = 0.94;
                r.innerMesh.material.color.setHex(0xf4f7fb);
                r.innerMesh.material.opacity = 0.82;
                r.discMesh.material.color.setHex(0xe5c176);
                r.discMesh.material.opacity = 0.08;
            }
            else if (isNext) {
                r.outerMesh.material.color.setHex(0x9fbcd8);
                r.outerMesh.material.opacity = 0.52;
                r.innerMesh.material.opacity = 0.34;
                r.discMesh.material.opacity = 0.03;
            }
            else {
                r.outerMesh.material.color.setHex(0x88a8c7);
                r.outerMesh.material.opacity = 0.24;
                r.innerMesh.material.opacity = 0.14;
                r.discMesh.material.opacity = 0.0;
            }
        });
    }
    spawnBurst(pos) {
        const count = 20;
        const positions = new Float32Array(count * 3);
        const vels = [];
        for (let i = 0; i < count; i++) {
            positions[i * 3] = pos.x;
            positions[i * 3 + 1] = pos.y;
            positions[i * 3 + 2] = pos.z;
            const theta = Math.random() * Math.PI * 2;
            const phi = (Math.random() - 0.5) * Math.PI;
            const spd = (1.1 + Math.random() * 2.0) * this.ringRadius;
            vels.push(new THREE.Vector3(Math.cos(theta) * Math.cos(phi) * spd, Math.sin(phi) * spd, Math.sin(theta) * Math.cos(phi) * spd));
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.PointsMaterial({
            color: 0xe5c176,
            size: this.ringRadius * 0.16,
            transparent: true,
            opacity: 0.95,
            depthWrite: false,
        });
        const pts = new THREE.Points(geo, mat);
        this.group.add(pts);
        this.bursts.push({ pts, vels, life: 0, maxLife: 0.72 });
    }
    update(dt, timeSec, dronePos, camera, unitMeters, onCleared, triggerMultiplier = 1.24) {
        if (!this.enabled || this.rings.length === 0) {
            return { visible: false };
        }
        if (this.timerRunning) {
            this.elapsedSec += dt;
        }
        this.rings.forEach((r, idx) => {
            const isCurrent = idx === this.activeIdx && !r.cleared;
            r.holder.position.y = r.basePos.y + Math.sin(timeSec * 2.0 + idx * 0.9) * (this.ringRadius * 0.065);
            r.innerMesh.rotation.z = timeSec * (isCurrent ? 1.5 : 0.65);
            r.holder.scale.setScalar(isCurrent ? 1.0 + Math.sin(timeSec * 4.0) * 0.035 : 1.0);
        });
        for (let i = this.bursts.length - 1; i >= 0; i--) {
            const b = this.bursts[i];
            if (!b)
                continue;
            b.life += dt;
            if (b.life >= b.maxLife) {
                this.group.remove(b.pts);
                b.pts.geometry.dispose();
                b.pts.material.dispose();
                this.bursts.splice(i, 1);
                continue;
            }
            const attr = b.pts.geometry.getAttribute('position');
            if (attr instanceof THREE.BufferAttribute) {
                for (let j = 0; j < b.vels.length; j++) {
                    const v = b.vels[j];
                    if (!v)
                        continue;
                    attr.setXYZ(j, attr.getX(j) + v.x * dt, attr.getY(j) + v.y * dt, attr.getZ(j) + v.z * dt);
                }
                attr.needsUpdate = true;
            }
            b.pts.material.opacity = Math.max(0, 1.0 - b.life / b.maxLife);
        }
        const target = this.rings[this.activeIdx];
        if (target && !target.cleared) {
            const dist = dronePos.distanceTo(target.holder.position);
            if (dist < this.ringRadius * triggerMultiplier) {
                if (!this.timerRunning)
                    this.timerRunning = true;
                target.cleared = true;
                this.completedCount++;
                this.spawnBurst(target.holder.position);
                const allDone = this.completedCount >= this.rings.length;
                onCleared?.(this.completedCount, this.rings.length, allDone);
                if (allDone) {
                    this.timerRunning = false;
                    if (this.resetTimer)
                        clearTimeout(this.resetTimer);
                    this.resetTimer = setTimeout(() => {
                        this.rings.forEach((r) => {
                            r.cleared = false;
                        });
                        this.activeIdx = 0;
                        this.completedCount = 0;
                        this.elapsedSec = 0;
                        this.refreshVisuals();
                    }, 2600);
                }
                else {
                    this.activeIdx = (this.activeIdx + 1) % this.rings.length;
                }
                this.refreshVisuals();
            }
        }
        const cur = this.rings[this.activeIdx];
        if (!cur || cur.cleared)
            return { visible: false };
        const worldDistM = dronePos.distanceTo(cur.holder.position) * unitMeters;
        this.projVec.copy(cur.holder.position).project(camera);
        const behind = this.projVec.z > 1.0;
        let nx = this.projVec.x;
        let ny = this.projVec.y;
        if (behind) {
            nx = -nx;
            ny = -ny;
        }
        if (!behind && Math.abs(nx) < 0.84 && Math.abs(ny) < 0.78) {
            return { visible: false, distM: worldDistM };
        }
        const angle = Math.atan2(ny, nx);
        const scale = Math.min(0.84 / Math.max(0.001, Math.abs(Math.cos(angle))), 0.66 / Math.max(0.001, Math.abs(Math.sin(angle))));
        const sx = THREE.MathUtils.clamp((Math.cos(angle) * scale * 0.5 + 0.5) * window.innerWidth, 42, window.innerWidth - 42);
        const sy = THREE.MathUtils.clamp((-Math.sin(angle) * scale * 0.5 + 0.5) * window.innerHeight, 96, window.innerHeight - 136);
        return {
            visible: true,
            x: sx,
            y: sy,
            angleDeg: (-angle * 180) / Math.PI + 90,
            distM: worldDistM,
        };
    }
    clear() {
        if (this.resetTimer) {
            clearTimeout(this.resetTimer);
            this.resetTimer = null;
        }
        for (const r of this.rings) {
            r.outerMesh.geometry.dispose();
            r.outerMesh.material.dispose();
            r.innerMesh.geometry.dispose();
            r.innerMesh.material.dispose();
            r.discMesh.geometry.dispose();
            r.discMesh.material.dispose();
            this.group.remove(r.holder);
        }
        for (const b of this.bursts) {
            b.pts.geometry.dispose();
            b.pts.material.dispose();
            this.group.remove(b.pts);
        }
        this.rings = [];
        this.bursts = [];
    }
    dispose() {
        this.clear();
        this.scene.remove(this.group);
    }
}
