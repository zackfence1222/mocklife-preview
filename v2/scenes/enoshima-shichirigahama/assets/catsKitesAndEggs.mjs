import * as THREE from 'three/webgpu';
import { addInkOutline, createAnimeToonMaterial, TOON_GRADIENT_3, } from '../shaders/animeShaders.mjs';
import { createBandStickerTexture, createTakoSenbeiTexture, } from '../utils/animeTextures.mjs';
import { getBeachElevation, getRouteElevation } from './terrainAndCoast.mjs';
/**
 * Creates a stylized cel-shaded anime Island Cat with wagging tail & hitbox
 */
function createAnimeCat({ bodyColor = 0xf2a349, accentColor = 0xffffff, collarColor = 0xe84a5f, pose = 'sitting', } = {}) {
    const g = new THREE.Group();
    const bodyMat = createAnimeToonMaterial({
        color: bodyColor,
        gradient: TOON_GRADIENT_3,
    });
    const accentMat = createAnimeToonMaterial({
        color: accentColor,
        gradient: TOON_GRADIENT_3,
    });
    const earInnerMat = createAnimeToonMaterial({
        color: 0xffb3c1,
        gradient: TOON_GRADIENT_3,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x181520 });
    const eyeShineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const collarMat = createAnimeToonMaterial({
        color: collarColor,
        gradient: TOON_GRADIENT_3,
    });
    // Torso
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), bodyMat);
    if (pose === 'sleeping') {
        torso.scale.set(1.28, 0.72, 1.05);
        torso.position.set(0, 0.18, 0);
    }
    else {
        torso.scale.set(0.95, 1.15, 1.05);
        torso.position.set(0, 0.28, 0);
    }
    torso.castShadow = true;
    addInkOutline(torso, 0.018);
    g.add(torso);
    // Chest / belly patch
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), accentMat);
    belly.position.set(0, pose === 'sleeping' ? 0.16 : 0.26, 0.13);
    g.add(belly);
    // Head
    const head = new THREE.Group();
    head.position.set(0, pose === 'sleeping' ? 0.25 : 0.58, pose === 'sleeping' ? 0.24 : 0.08);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), bodyMat);
    skull.scale.set(1.08, 0.96, 1.0);
    skull.castShadow = true;
    addInkOutline(skull, 0.016);
    head.add(skull);
    // Pointed anime ears
    [-0.12, 0.12].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.18, 4), bodyMat);
        ear.position.set(ex, 0.19, 0.0);
        ear.rotation.z = ex > 0 ? -0.22 : 0.22;
        addInkOutline(ear, 0.012);
        head.add(ear);
        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 4), earInnerMat);
        inner.position.set(ex, 0.18, 0.045);
        inner.rotation.z = ex > 0 ? -0.22 : 0.22;
        head.add(inner);
    });
    // Cute anime eyes & sparkle highlight
    [-0.075, 0.075].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
        eye.position.set(ex, 0.02, 0.185);
        if (pose === 'sleeping')
            eye.scale.set(1.2, 0.28, 0.6);
        head.add(eye);
        if (pose !== 'sleeping') {
            const shine = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), eyeShineMat);
            shine.position.set(ex + 0.01, 0.032, 0.212);
            head.add(shine);
        }
    });
    // Tiny pink nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), earInnerMat);
    nose.position.set(0, -0.02, 0.205);
    head.add(nose);
    g.add(head);
    // Cute collar with tiny golden bell
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.026, 6, 14), collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, pose === 'sleeping' ? 0.22 : 0.43, pose === 'sleeping' ? 0.14 : 0.04);
    g.add(collar);
    // Animated curved tail pivot
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.22, -0.22);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.34, 4, 8), accentMat);
    tail.position.set(0, 0.18, -0.08);
    tail.rotation.x = -0.65;
    addInkOutline(tail, 0.012);
    tailPivot.add(tail);
    g.add(tailPivot);
    g.userData.tailPivot = tailPivot;
    g.userData.head = head;
    return g;
}
/**
 * Creates a stylized cel-shaded Shonan Black Kite (トビ / 老鹰) with flapping wings & forked tail
 */
export function createAnimeBlackKite({ scale = 1.0, carrySenbei = false, } = {}) {
    const g = new THREE.Group();
    const bodyMat = createAnimeToonMaterial({
        color: 0x473328,
        gradient: TOON_GRADIENT_3,
    });
    const wingTipMat = createAnimeToonMaterial({
        color: 0x2b1e18,
        gradient: TOON_GRADIENT_3,
    });
    const patchMat = createAnimeToonMaterial({
        color: 0xd9c2a3,
        gradient: TOON_GRADIENT_3,
    });
    const beakMat = createAnimeToonMaterial({
        color: 0xf5c542,
        gradient: TOON_GRADIENT_3,
    });
    // Streamlined raptor body
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.72, 6, 10), bodyMat);
    body.rotation.x = Math.PI / 2;
    addInkOutline(body, 0.022);
    g.add(body);
    // Hooked yellow beak
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 6), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.02, 0.56);
    g.add(beak);
    // Iconic forked kite tail (燕尾)
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.65), wingTipMat);
    tailL.position.set(-0.14, 0.02, -0.68);
    tailL.rotation.y = 0.24;
    g.add(tailL);
    const tailR = tailL.clone();
    tailR.position.x = 0.14;
    tailR.rotation.y = -0.24;
    g.add(tailR);
    // Left & right animated wing pivots
    const buildWing = (side) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.14, 0.04, 0.05);
        const inner = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.44), bodyMat);
        inner.position.set(side * 0.46, 0, -0.02);
        addInkOutline(inner, 0.018);
        pivot.add(inner);
        const patch = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.22), patchMat);
        patch.position.set(side * 0.62, -0.005, 0.02);
        pivot.add(patch);
        const outer = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.05, 0.32), wingTipMat);
        outer.position.set(side * 1.24, 0.03, -0.1);
        outer.rotation.y = -side * 0.18;
        addInkOutline(outer, 0.016);
        pivot.add(outer);
        return pivot;
    };
    const leftWing = buildWing(-1);
    const rightWing = buildWing(1);
    g.add(leftWing);
    g.add(rightWing);
    // Optional stolen giant Tako Senbei clutched in talons!
    if (carrySenbei) {
        const senbeiTex = createTakoSenbeiTexture();
        const senbeiMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), createAnimeToonMaterial({
            map: senbeiTex,
            transparent: true,
            alphaTest: 0.18,
            side: THREE.DoubleSide,
            emissive: 0xffb84d,
            emissiveIntensity: 0.22,
        }));
        senbeiMesh.position.set(0, -0.58, 0.12);
        senbeiMesh.rotation.x = 0.35;
        g.add(senbeiMesh);
        g.userData.senbeiMesh = senbeiMesh;
    }
    g.scale.setScalar(scale);
    g.userData.leftWing = leftWing;
    g.userData.rightWing = rightWing;
    return g;
}
/**
 * Builds all 15 Hidden-Object targets + circling Shonan Black Kites:
 * - 10 Island Cats (岛猫)
 * - 1 Stolen Tako Senbei Kite (被老鹰叼走的章鱼仙贝)
 * - 2 Hidden Band Stickers (隐藏的乐队贴纸)
 * - 2 Safe Homage Easter Eggs (沙滩上的兔女郎发箍剪影 + 掉落的粉色吉他拨片)
 */
export function buildCatsKitesAndEggs() {
    const root = new THREE.Group();
    root.name = 'cats_kites_and_eggs';
    const collectibles = [];
    const animatedCats = [];
    const circlingKites = [];
    const registerCollectible = ({ id, category, name, zone, hint, meshGroup, hitboxRadius = 0.72, cameraPos, }) => {
        // Invisible forgiving click hitbox
        const hitGeo = new THREE.SphereGeometry(hitboxRadius, 10, 8);
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hitbox = new THREE.Mesh(hitGeo, hitMat);
        hitbox.name = `hitbox_${id}`;
        hitbox.userData.collectibleId = id;
        meshGroup.add(hitbox);
        // Subtle hint beacon ring (hidden until Hint is requested)
        const ringGeo = new THREE.RingGeometry(hitboxRadius * 0.75, hitboxRadius * 1.05, 24);
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0xffdf59,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.0,
            depthTest: false,
        });
        const hintRing = new THREE.Mesh(ringGeo, ringMat);
        hintRing.renderOrder = 999;
        meshGroup.add(hintRing);
        const entry = {
            id,
            category,
            name,
            zone,
            hint,
            group: meshGroup,
            hitbox,
            hintRing,
            cameraPos,
            found: false,
        };
        collectibles.push(entry);
        return entry;
    };
    // =========================================================================
    // 1. TEN ISLAND CATS (10 只江之岛岛猫)
    // =========================================================================
    const catDefinitions = [
        {
            id: 'cat_01',
            name: '夕阳橘胖',
            zone: '七里滨沙滩',
            hint: '在七里滨夕阳沙滩西侧的浮木上打盹',
            pos: [-11.2, getBeachElevation(-11.2, 71.8) + 0.36, 71.8],
            rotY: 0.4,
            bodyColor: 0xf29f46,
            accentColor: 0xfff3de,
            collarColor: 0xe63946,
            pose: 'sleeping',
            cameraPos: [-13.5, 3.2, 76.5],
        },
        {
            id: 'cat_02',
            name: '桥头三花',
            zone: '弁天跨海大桥',
            hint: '蹲在弁天桥东侧栏杆上吹海风',
            pos: [3.05, 4.26, 38.0],
            rotY: -1.4,
            bodyColor: 0xfff8ee,
            accentColor: 0xe88b3a,
            collarColor: 0x3b82f6,
            pose: 'sitting',
            cameraPos: [-1.2, 5.4, 42.5],
        },
        {
            id: 'cat_03',
            name: '青铜小黑',
            zone: '青铜鸟居',
            hint: '守在青铜鸟居左侧石座旁迎接游客',
            pos: [-2.35, getRouteElevation(12.2) + 0.72, 12.6],
            rotY: 0.35,
            bodyColor: 0x2a2733,
            accentColor: 0x454052,
            collarColor: 0xffd166,
            pose: 'sitting',
            cameraPos: [-0.8, 5.2, 17.5],
        },
        {
            id: 'cat_04',
            name: '仙贝馋猫',
            zone: '仲见世通',
            hint: '守在章鱼仙贝铺柜台边眼巴巴等着投喂',
            pos: [-2.65, getRouteElevation(7.4) + 1.06, 7.4],
            rotY: 1.25,
            bodyColor: 0xe6b87a,
            accentColor: 0xfff5e4,
            collarColor: 0xd94832,
            pose: 'sitting',
            cameraPos: [1.6, 5.4, 10.5],
        },
        {
            id: 'cat_05',
            name: '屋檐奶牛',
            zone: '仲见世通',
            hint: '跳上了生吻仔鱼食堂门口的瓦片小雨棚',
            pos: [-2.75, getRouteElevation(-2.2) + 3.06, -2.0],
            rotY: 1.5,
            bodyColor: 0x26262e,
            accentColor: 0xffffff,
            collarColor: 0x3ec6e0,
            pose: 'sitting',
            cameraPos: [2.2, 7.6, 2.2],
        },
        {
            id: 'cat_06',
            name: '贩卖机小白',
            zone: '仲见世通',
            hint: '趴在仲见世通红色自动贩卖机顶部晒太阳',
            pos: [2.85, getRouteElevation(-6.5) + 1.96, -6.5],
            rotY: -1.5,
            bodyColor: 0xfbf8f3,
            accentColor: 0xffe6eb,
            collarColor: 0xff6b9e,
            pose: 'sleeping',
            cameraPos: [-1.8, 7.2, -2.5],
        },
        {
            id: 'cat_07',
            name: '灯笼虎斑',
            zone: '神社石阶',
            hint: '端坐在神社石阶右侧第一座石灯笼屋顶上',
            pos: [3.7, getRouteElevation(-26.5) + 2.28, -26.5],
            rotY: -1.1,
            bodyColor: 0x8f877e,
            accentColor: 0xe6dfd6,
            collarColor: 0xf59e0b,
            pose: 'sitting',
            cameraPos: [-0.8, 10.4, -22.2],
        },
        {
            id: 'cat_08',
            name: '绘马小橘',
            zone: '神社石阶',
            hint: '躲在瑞心门平台右侧的绘马架底下乘凉',
            pos: [3.85, 12.62, -36.2],
            rotY: -0.9,
            bodyColor: 0xf5a84b,
            accentColor: 0xfff4df,
            collarColor: 0x2ec4b6,
            pose: 'sleeping',
            cameraPos: [-0.5, 14.5, -32.0],
        },
        {
            id: 'cat_09',
            name: '富士蓝猫',
            zone: '展望台',
            hint: '坐在西侧投币望远镜旁远眺富士山夕阳',
            pos: [-14.7, 18.62, -60.6],
            rotY: 1.15,
            bodyColor: 0x73849c,
            accentColor: 0xdce4f0,
            collarColor: 0xff70a6,
            pose: 'sitting',
            cameraPos: [-10.0, 20.6, -57.2],
        },
        {
            id: 'cat_10',
            name: '海烛花猫',
            zone: '展望台',
            hint: '悠闲地窝在展望台木质长椅上吹着晚风',
            pos: [11.4, 19.16, -62.0],
            rotY: -1.2,
            bodyColor: 0xf7e8d0,
            accentColor: 0xd97336,
            collarColor: 0x8b5cf6,
            pose: 'sleeping',
            cameraPos: [6.8, 21.0, -58.0],
        },
    ];
    catDefinitions.forEach((cfg, idx) => {
        const cat = createAnimeCat(cfg);
        cat.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
        cat.rotation.y = cfg.rotY;
        cat.userData.phase = idx * 1.1;
        root.add(cat);
        animatedCats.push(cat);
        registerCollectible({
            id: cfg.id,
            category: 'cat',
            name: `岛猫 · ${cfg.name}`,
            zone: cfg.zone,
            hint: cfg.hint,
            meshGroup: cat,
            hitboxRadius: 0.78,
            cameraPos: cfg.cameraPos,
        });
    });
    // =========================================================================
    // 2. CIRCLING BLACK KITES + TARGET #11: STOLEN TAKO SENBEI KITE
    // =========================================================================
    const kiteOrbits = [
        // Special target kite carrying the stolen Tako Senbei!
        {
            cx: 0,
            cy: 17.5,
            cz: -10,
            rx: 13,
            rz: 16,
            speed: 0.42,
            phase: 0.2,
            scale: 1.25,
            isSenbeiThief: true,
        },
        // Atmospheric Shonan Black Kites circling in thermals
        { cx: -14, cy: 24, cz: 45, rx: 22, rz: 18, speed: 0.34, phase: 1.1, scale: 1.05 },
        { cx: 18, cy: 28, cz: 26, rx: 25, rz: 20, speed: -0.28, phase: 2.3, scale: 1.1 },
        { cx: -6, cy: 36, cz: -42, rx: 26, rz: 24, speed: 0.3, phase: 3.4, scale: 1.15 },
        { cx: 12, cy: 42, cz: -66, rx: 24, rz: 22, speed: -0.32, phase: 4.5, scale: 1.2 },
        { cx: -26, cy: 20, cz: 66, rx: 18, rz: 14, speed: 0.38, phase: 5.2, scale: 0.95 },
        { cx: 24, cy: 32, cz: -18, rx: 20, rz: 26, speed: 0.26, phase: 0.8, scale: 1.0 },
        { cx: -18, cy: 46, cz: -68, rx: 28, rz: 24, speed: 0.24, phase: 2.9, scale: 1.15 },
    ];
    kiteOrbits.forEach((orbit) => {
        const kite = createAnimeBlackKite({
            scale: orbit.scale,
            carrySenbei: Boolean(orbit.isSenbeiThief),
        });
        root.add(kite);
        circlingKites.push({ mesh: kite, orbit });
        if (orbit.isSenbeiThief) {
            registerCollectible({
                id: 'stolen_senbei',
                category: 'senbei',
                name: '被老鹰叼走的章鱼仙贝',
                zone: '仲见世通上空',
                hint: '抬头看看仲见世通与神社上空低飞盘旋的那只贪吃老鹰！',
                meshGroup: kite,
                hitboxRadius: 1.65,
                cameraPos: [0.5, 11.5, 12.0],
            });
        }
    });
    // =========================================================================
    // 3. TWO HIDDEN BAND STICKERS (2 张隐藏的乐队贴纸)
    // =========================================================================
    const sticker1Group = new THREE.Group();
    const s1Mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), createAnimeToonMaterial({
        map: createBandStickerTexture(0),
        emissive: 0xff6fa5,
        emissiveIntensity: 0.18,
        side: THREE.DoubleSide,
    }));
    sticker1Group.add(s1Mesh);
    sticker1Group.position.set(-2.79, getRouteElevation(-14.5) + 1.65, -14.5);
    sticker1Group.rotation.y = Math.PI / 2;
    root.add(sticker1Group);
    registerCollectible({
        id: 'sticker_01',
        category: 'sticker',
        name: '乐队贴纸 · STARRY★SHONAN',
        zone: '仲见世通',
        hint: '贴在仲见世通深处左侧混凝土电线杆上的四色方块贴纸',
        meshGroup: sticker1Group,
        hitboxRadius: 0.65,
        cameraPos: [0.4, getRouteElevation(-14.5) + 1.9, -11.8],
    });
    const sticker2Group = new THREE.Group();
    const s2Mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), createAnimeToonMaterial({
        map: createBandStickerTexture(1),
        emissive: 0xffd84d,
        emissiveIntensity: 0.18,
        side: THREE.DoubleSide,
    }));
    sticker2Group.add(s2Mesh);
    sticker2Group.position.set(14.8, 19.62, -58.65);
    sticker2Group.rotation.y = -0.85;
    root.add(sticker2Group);
    registerCollectible({
        id: 'sticker_02',
        category: 'sticker',
        name: '乐队贴纸 · SHONAN ROCK',
        zone: '展望台',
        hint: '贴在海烛展望台东侧望远镜附近的栏杆立柱上',
        meshGroup: sticker2Group,
        hitboxRadius: 0.68,
        cameraPos: [11.2, 20.6, -55.4],
    });
    // =========================================================================
    // 4. TWO SAFE HOMAGE EASTER EGGS (安全致敬彩蛋)
    // =========================================================================
    // Easter Egg #1: 沙滩上的兔女郎发箍剪影 (Bunny-Ear Headband Silhouette on Sunset Beach)
    const bunnyGroup = new THREE.Group();
    bunnyGroup.name = 'easter_egg_bunny_headband';
    const velvetMat = createAnimeToonMaterial({
        color: 0x1c1726,
        emissive: 0x3b2447,
        emissiveIntensity: 0.15,
        gradient: TOON_GRADIENT_3,
    });
    const innerEarMat = createAnimeToonMaterial({
        color: 0x3a2a42,
        gradient: TOON_GRADIENT_3,
    });
    // Headband arc
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 8, 20, Math.PI), velvetMat);
    band.position.y = 0.08;
    addInkOutline(band, 0.012, 0xffd08a); // warm sunset rim silhouette!
    bunnyGroup.add(band);
    // Two iconic tall bunny ears
    [-0.12, 0.12].forEach((ex, i) => {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.34, 6, 10), velvetMat);
        ear.scale.set(1.0, 1.0, 0.35);
        ear.position.set(ex, 0.44, 0);
        ear.rotation.z = i === 0 ? 0.16 : -0.18;
        ear.castShadow = true;
        addInkOutline(ear, 0.014, 0xffc878);
        bunnyGroup.add(ear);
        const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.22, 4, 8), innerEarMat);
        inner.scale.set(1.0, 1.0, 0.35);
        inner.position.set(ex, 0.43, 0.02);
        inner.rotation.z = i === 0 ? 0.16 : -0.18;
        bunnyGroup.add(inner);
    });
    // Crisp elongated sunset silhouette cast on the golden sand!
    const shadowMat = new THREE.MeshBasicMaterial({
        color: 0x2b1b36,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
    });
    const shadowGroup = new THREE.Group();
    const sArc = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.27, 16, 1, 0, Math.PI), shadowMat);
    sArc.rotation.x = -Math.PI / 2;
    shadowGroup.add(sArc);
    [-0.13, 0.13].forEach((sx, i) => {
        const sEar = new THREE.Mesh(new THREE.CircleGeometry(0.08, 12), shadowMat);
        sEar.rotation.x = -Math.PI / 2;
        sEar.scale.set(0.85, 3.8, 1.0);
        sEar.position.set(sx + 0.25, 0.01, -0.45);
        sEar.rotation.z = i === 0 ? -0.35 : -0.58;
        shadowGroup.add(sEar);
    });
    shadowGroup.position.set(0.2, 0.02, 0.15);
    bunnyGroup.add(shadowGroup);
    const bx = -9.4;
    const bz = 69.2;
    bunnyGroup.position.set(bx, getBeachElevation(bx, bz) + 0.06, bz);
    bunnyGroup.rotation.y = 0.45;
    root.add(bunnyGroup);
    registerCollectible({
        id: 'egg_bunny_headband',
        category: 'easter_egg',
        name: '彩蛋 · 沙滩上的兔女郎发箍剪影',
        zone: '七里滨沙滩',
        hint: '夕阳余晖下的七里滨西侧沙滩上，浮木旁静静遗落着一副神秘发箍',
        meshGroup: bunnyGroup,
        hitboxRadius: 0.78,
        cameraPos: [-11.5, 2.5, 73.2],
    });
    // Easter Egg #2: 掉落的粉色吉他拨片 (Dropped Pink Guitar Pick — Bocchi the Rock! homage)
    const pickGroup = new THREE.Group();
    pickGroup.name = 'easter_egg_pink_guitar_pick';
    // Guitar pick rounded-triangle shape
    const pickShape = new THREE.Shape();
    pickShape.moveTo(0, 0.22);
    pickShape.quadraticCurveTo(0.2, 0.2, 0.18, 0.0);
    pickShape.quadraticCurveTo(0.14, -0.18, 0, -0.24);
    pickShape.quadraticCurveTo(-0.14, -0.18, -0.18, 0.0);
    pickShape.quadraticCurveTo(-0.2, 0.2, 0, 0.22);
    const pickGeo = new THREE.ExtrudeGeometry(pickShape, {
        depth: 0.032,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 2,
    });
    const pickMat = createAnimeToonMaterial({
        color: 0xff7eb6,
        emissive: 0xff5498,
        emissiveIntensity: 0.35,
        gradient: TOON_GRADIENT_3,
    });
    const pickMesh = new THREE.Mesh(pickGeo, pickMat);
    pickMesh.rotation.x = -Math.PI / 2;
    addInkOutline(pickMesh, 0.012, 0x3b1830);
    pickGroup.add(pickMesh);
    // Tiny yellow & blue decorative star accent on pick
    const pickStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), new THREE.MeshBasicMaterial({ color: 0xffe45e }));
    pickStar.position.set(0, 0.055, 0);
    pickStar.scale.set(1, 0.35, 1);
    pickGroup.add(pickStar);
    // Placed on the wooden bench at the Shrine Steps mid-landing
    pickGroup.position.set(-3.85, 13.18, -36.75);
    pickGroup.rotation.y = 0.5;
    root.add(pickGroup);
    registerCollectible({
        id: 'egg_pink_pick',
        category: 'easter_egg',
        name: '彩蛋 · 掉落的粉色吉他拨片',
        zone: '神社石阶',
        hint: '瑞心门旁边的木头长椅上，闪着微光的粉色三角形小物',
        meshGroup: pickGroup,
        hitboxRadius: 0.65,
        cameraPos: [-1.4, 14.3, -34.2],
    });
    /**
     * Per-frame animation for cats, circling kites, and active hint rings
     */
    function update(elapsed, _dt, activeHintId) {
        // Animate cats: gentle tail wag & breathing head bob
        for (const cat of animatedCats) {
            const p = cat.userData.phase ?? 0;
            const tailPivot = cat.userData.tailPivot;
            if (tailPivot) {
                tailPivot.rotation.z = Math.sin(elapsed * 3.0 + p) * 0.32;
            }
            const head = cat.userData.head;
            if (head) {
                head.rotation.z = Math.sin(elapsed * 1.3 + p) * 0.06;
            }
        }
        // Animate circling Shonan Black Kites
        for (const { mesh, orbit } of circlingKites) {
            const a = elapsed * orbit.speed + orbit.phase;
            const nx = orbit.cx + Math.cos(a) * orbit.rx;
            const nz = orbit.cz + Math.sin(a) * orbit.rz;
            const ny = orbit.cy + Math.sin(a * 2.0) * 1.4;
            // Tangent heading direction
            const dx = -Math.sin(a) * orbit.rx * orbit.speed;
            const dz = Math.cos(a) * orbit.rz * orbit.speed;
            mesh.position.set(nx, ny, nz);
            mesh.rotation.y = Math.atan2(dx, dz);
            // Graceful banking tilt into the thermal circle
            mesh.rotation.z = orbit.speed > 0 ? -0.26 : 0.26;
            // Realistic intermittent gliding & flapping
            const flapCycle = Math.sin(elapsed * 5.2 + orbit.phase * 3.0);
            const glideMask = Math.max(0, Math.sin(elapsed * 0.9 + orbit.phase));
            const flapAngle = flapCycle * 0.38 * glideMask + 0.08;
            const leftWing = mesh.userData.leftWing;
            const rightWing = mesh.userData.rightWing;
            if (leftWing)
                leftWing.rotation.z = -flapAngle;
            if (rightWing)
                rightWing.rotation.z = flapAngle;
        }
        // Gentle glint rotation on the dropped pink guitar pick
        pickStar.rotation.y = elapsed * 2.2;
        // Pulse active hint beacon ring
        for (const c of collectibles) {
            if (c.id === activeHintId && !c.found) {
                const pulse = 0.55 + 0.45 * Math.sin(elapsed * 6.0);
                c.hintRing.material.opacity = 0.85 * pulse;
                const s = 1.0 + 0.25 * Math.sin(elapsed * 5.0);
                c.hintRing.scale.setScalar(s);
            }
            else {
                c.hintRing.material.opacity = 0.0;
            }
        }
    }
    return {
        root,
        collectibles,
        update,
    };
}
