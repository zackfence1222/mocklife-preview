import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, } from '../shaders/animeShaders.mjs';
/**
 * Gameplay B: 高密度寻物 — 4 件乐队装备 + 1 只藏在芒果纸箱里的社恐小猫
 * Returns interactive targets with generous mobile-touch raycast hitboxes & hint camera poses!
 */
export function buildHiddenObjects() {
    const root = new THREE.Group();
    root.name = 'hidden_objects_group';
    const targets = [];
    function registerTarget({ id, label, emoji, desc, pos, hintCam, hintLook, buildVisual, }) {
        const holder = new THREE.Group();
        holder.name = `hidden_target_${id}`;
        holder.position.set(...pos);
        const visual = buildVisual();
        holder.add(visual);
        // Subtle anime star glint ring (pulsing softly during Hidden-Object mode)
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0xffe066,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.0,
            depthWrite: false,
        });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.25, 16), ringMat);
        ring.position.set(0, 0.22, 0.18);
        holder.add(ring);
        // Generous invisible touch hitbox sphere (0.48m radius for effortless mobile tapping!)
        const hitbox = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 10), new THREE.MeshBasicMaterial({ visible: false }));
        hitbox.userData.hiddenTargetId = id;
        holder.add(hitbox);
        root.add(holder);
        targets.push({
            id,
            label,
            emoji,
            desc,
            holder,
            visual,
            ring,
            hitbox,
            baseY: pos[1],
            hintCam: new THREE.Vector3(...hintCam),
            hintLook: new THREE.Vector3(...hintLook),
            found: false,
        });
    }
    // 1. 复古金色失真效果器 (Overdrive Pedal) — on cluttered music shop amp stack
    registerTarget({
        id: 'pedal',
        label: '金色失真效果器',
        emoji: '🎛️',
        desc: '藏在乐器行音箱堆顶部的复古 Overdrive 效果器！',
        pos: [3.95, 1.44, -1.94],
        hintCam: [3.3, 1.65, 0.45],
        hintLook: [3.95, 1.38, -1.94],
        buildVisual: () => {
            const g = new THREE.Group();
            const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.28), createAnimeToonMaterial({ color: 0xffc300, gradient: TOON_GRADIENT_3 }));
            addInkOutline(body, 0.008);
            g.add(body);
            const stomp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.11), createAnimeToonMaterial({ color: 0x1d1c2b, gradient: TOON_GRADIENT_3 }));
            stomp.position.set(0, 0.055, 0.06);
            g.add(stomp);
            const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a55 }));
            led.position.set(0, 0.055, -0.04);
            g.add(led);
            for (const kx of [-0.06, 0, 0.06]) {
                const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 8), createAnimeToonMaterial({ color: 0x1a1926, gradient: TOON_GRADIENT_3 }));
                knob.position.set(kx, 0.06, -0.09);
                g.add(knob);
            }
            return g;
        },
    });
    // 2. 星芒贴纸吉他背带 (Star Guitar Strap) — draped on vintage shop outdoor clothing rack
    registerTarget({
        id: 'strap',
        label: '星芒吉他背带',
        emoji: '🎸',
        desc: '挂在复古古着店室外挂衣架上的粉蓝配色吉他背带！',
        pos: [-6.12, 1.56, -1.72],
        hintCam: [-5.6, 1.65, 0.65],
        hintLook: [-6.12, 1.35, -1.72],
        buildVisual: () => {
            const g = new THREE.Group();
            const strapMat = createAnimeToonMaterial({ color: 0xff4d8d, gradient: TOON_GRADIENT_3 });
            const stripeMat = createAnimeToonMaterial({ color: 0x45f0df, gradient: TOON_GRADIENT_3 });
            const loop = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 16, Math.PI), strapMat);
            addInkOutline(loop, 0.008);
            g.add(loop);
            for (const sx of [-0.18, 0.18]) {
                const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.025), strapMat);
                tail.position.set(sx, -0.20, 0);
                addInkOutline(tail, 0.007);
                g.add(tail);
                const badge = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.10, 0.03), stripeMat);
                badge.position.set(sx, -0.18, 0);
                g.add(badge);
            }
            return g;
        },
    });
    // 3. 备用鼓棒与拨片盒 (Drumsticks & Pick Tin) — perched on stairwell chalkboard ledge
    registerTarget({
        id: 'sticks',
        label: '备用鼓棒与拨片盒',
        emoji: '🥁',
        desc: '放在地下楼梯口黑板牌旁的演出备用鼓棒与铁盒！',
        pos: [-1.36, 0.96, -1.52],
        hintCam: [-0.85, 1.48, 0.72],
        hintLook: [-1.36, 0.88, -1.52],
        buildVisual: () => {
            const g = new THREE.Group();
            const woodMat = createAnimeToonMaterial({ color: 0xf2cc8f, gradient: TOON_GRADIENT_3 });
            const tinMat = createAnimeToonMaterial({ color: 0x38bdf8, gradient: TOON_GRADIENT_3 });
            for (const rot of [-0.35, 0.35]) {
                const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.44, 8), woodMat);
                stick.rotation.z = rot;
                stick.rotation.x = 0.25;
                addInkOutline(stick, 0.005);
                g.add(stick);
            }
            const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 14), tinMat);
            tin.position.set(0.08, -0.02, 0.08);
            addInkOutline(tin, 0.006);
            g.add(tin);
            return g;
        },
    });
    // 4. 演出通行证与调音表 (Live Pass & Clip Tuner) — on top of sticker-bombed vending machine
    registerTarget({
        id: 'tuner',
        label: 'Live通行证与调音表',
        emoji: '🎫',
        desc: '遗落在贴满涂鸦的自动贩卖机顶角的后台通行证！',
        pos: [1.72, 1.98, -1.78],
        hintCam: [1.45, 1.85, 0.55],
        hintLook: [1.72, 1.88, -1.78],
        buildVisual: () => {
            const g = new THREE.Group();
            const pass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.025), createAnimeToonMaterial({ color: 0xffd43b, gradient: TOON_GRADIENT_3 }));
            pass.rotation.x = -0.35;
            addInkOutline(pass, 0.007);
            g.add(pass);
            const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.06, 0.03), createAnimeToonMaterial({ color: 0xe63946, gradient: TOON_GRADIENT_3 }));
            stripe.position.y = 0.07;
            stripe.rotation.x = -0.35;
            g.add(stripe);
            const tuner = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.04), createAnimeToonMaterial({ color: 0x1b1a26, gradient: TOON_GRADIENT_3 }));
            tuner.position.set(0.16, -0.02, 0.04);
            addInkOutline(tuner, 0.006);
            g.add(tuner);
            const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.05), new THREE.MeshBasicMaterial({ color: 0x51cf66 }));
            screen.position.set(0.16, -0.02, 0.065);
            g.add(screen);
            return g;
        },
    });
    // 5. 藏在纸箱里的社恐小猫 (Shy Box Cat 🐱) — peeking out of the Alley Mango Box!
    let catVisualRef = null;
    registerTarget({
        id: 'shy_cat',
        label: '纸箱里的社恐小猫',
        emoji: '🐱',
        desc: '正躲在“完熟芒果”纸箱里瑟瑟发抖偷看路人的三花社恐小猫！',
        pos: [-2.15, 0.62, -1.82],
        hintCam: [-1.85, 1.18, 0.35],
        hintLook: [-2.15, 0.62, -1.82],
        buildVisual: () => {
            const cat = new THREE.Group();
            const furMat = createAnimeToonMaterial({ color: 0xfff5e4, gradient: TOON_GRADIENT_3 });
            const orangeSpotMat = createAnimeToonMaterial({ color: 0xff9f43, gradient: TOON_GRADIENT_3 });
            const pinkMat = createAnimeToonMaterial({ color: 0xff70a6, gradient: TOON_GRADIENT_3 });
            const eyeMat = new THREE.MeshBasicMaterial({ color: 0x161426 });
            const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
            // Plump anime cat head peeking over the cardboard box rim
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), furMat);
            head.scale.set(1.12, 0.95, 0.98);
            addInkOutline(head, 0.009);
            cat.add(head);
            // Calico orange forehead patch
            const patch = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), orangeSpotMat);
            patch.position.set(0.08, 0.08, 0.06);
            cat.add(patch);
            // Triangular cat ears with pink inner triangles
            for (const side of [-1, 1]) {
                const ear = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.13, 4), side > 0 ? orangeSpotMat : furMat);
                ear.position.set(side * 0.12, 0.16, 0.01);
                ear.rotation.z = -side * 0.22;
                addInkOutline(ear, 0.006);
                cat.add(ear);
                // Big nervous shiny anime cat eyes!
                const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), eyeMat);
                eye.position.set(side * 0.072, 0.01, 0.145);
                cat.add(eye);
                const glint = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), whiteMat);
                glint.position.set(side * 0.062, 0.025, 0.175);
                cat.add(glint);
                // Tiny paws gripping the edge of the mango box
                const paw = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), furMat);
                paw.position.set(side * 0.11, -0.11, 0.16);
                addInkOutline(paw, 0.005);
                cat.add(paw);
            }
            // Cute pink nose & ribbon bow
            const nose = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), pinkMat);
            nose.position.set(0, -0.02, 0.172);
            cat.add(nose);
            const bow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.03), pinkMat);
            bow.position.set(-0.11, 0.13, 0.09);
            bow.rotation.z = 0.35;
            addInkOutline(bow, 0.004);
            cat.add(bow);
            catVisualRef = cat;
            return cat;
        },
    });
    function updateHiddenObjects(time, isHuntMode = false) {
        for (const t of targets) {
            if (t.id === 'shy_cat' && catVisualRef) {
                // Shy cat shivers nervously in the box, or bounces happily once found!
                if (t.found) {
                    t.holder.position.y = t.baseY + 0.12 + Math.abs(Math.sin(time * 7.5)) * 0.09;
                    catVisualRef.rotation.z = Math.sin(time * 6) * 0.12;
                }
                else {
                    t.holder.position.y = t.baseY + Math.sin(time * 2.4) * 0.035;
                    catVisualRef.rotation.z = Math.sin(time * 16) * 0.035;
                }
            }
            else if (!t.found) {
                t.visual.position.y = Math.sin(time * 2.8 + t.baseY) * 0.02;
            }
            // Subtle golden hint glint ring during Hidden-Object mode for unfound items
            if (isHuntMode && !t.found) {
                t.ring.material.opacity = 0.28 + 0.25 * Math.sin(time * 4.2);
                const s = 0.92 + 0.14 * Math.sin(time * 4.2);
                t.ring.scale.set(s, s, s);
            }
            else {
                t.ring.material.opacity = 0.0;
            }
        }
    }
    function resetHiddenObjects() {
        for (const t of targets) {
            t.found = false;
            t.visual.visible = true;
            t.holder.position.y = t.baseY;
        }
    }
    return {
        root,
        targets,
        hitboxes: targets.map((t) => t.hitbox),
        updateHiddenObjects,
        resetHiddenObjects,
    };
}
