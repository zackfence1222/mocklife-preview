import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createEnodenSignTexture } from '../utils/animeTextures.mjs';
/**
 * Builds a single Enoden 300-series car (10.4m x 2.38m x 3.45m body)
 * Livery: iconic Enoden forest green lower body, warm cream upper body, gold pinstripe.
 */
function buildEnodenCar({ isFrontCar = true, signText = '鎌倉', carNumber = '305', } = {}) {
    const car = new THREE.Group();
    car.name = `enoden_car_${carNumber}`;
    const len = 10.4;
    const w = 2.38;
    const floorY = 0.88;
    const greenMat = createAnimeToonMaterial({ color: 0x1d6c45, gradient: TOON_GRADIENT_3 });
    const darkGreenMat = createAnimeToonMaterial({ color: 0x144e32, gradient: TOON_GRADIENT_3 });
    const creamMat = createAnimeToonMaterial({ color: 0xf6edd2, gradient: TOON_GRADIENT_3 });
    const goldMat = createAnimeToonMaterial({ color: 0xf4c43c, gradient: TOON_GRADIENT_3 });
    const roofMat = createAnimeToonMaterial({ color: 0xd8dfe6, gradient: TOON_GRADIENT_4 });
    const chassisMat = createAnimeToonMaterial({ color: 0x263142, gradient: TOON_GRADIENT_3 });
    const windowMat = createAnimeToonMaterial({
        color: 0x3b78b8,
        emissive: 0x163961,
        emissiveIntensity: 0.35,
        gradient: TOON_GRADIENT_3,
    });
    const windowHighlightMat = new THREE.MeshBasicMaterial({
        color: 0xd9f5ff,
        transparent: true,
        opacity: 0.55,
    });
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff8cf });
    const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
    const chromeMat = createAnimeToonMaterial({ color: 0xe6edf5, gradient: TOON_GRADIENT_3 });
    // Lower green body (0.88m to 2.02m)
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(len, 1.14, w), greenMat);
    lowerBody.position.set(0, floorY + 0.57, 0);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    addInkOutline(lowerBody, 0.028);
    car.add(lowerBody);
    // Gold waist pinstripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(len + 0.03, 0.09, w + 0.03), goldMat);
    stripe.position.set(0, floorY + 1.15, 0);
    car.add(stripe);
    // Upper cream window band (2.06m to 3.20m)
    const upperBody = new THREE.Mesh(new THREE.BoxGeometry(len, 1.12, w), creamMat);
    upperBody.position.set(0, floorY + 1.74, 0);
    upperBody.castShadow = true;
    upperBody.receiveShadow = true;
    addInkOutline(upperBody, 0.028);
    car.add(upperBody);
    // Green roof eaves trim
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.14, w + 0.04), darkGreenMat);
    roofTrim.position.set(0, floorY + 2.34, 0);
    car.add(roofTrim);
    // Rounded arched roof
    const roofMain = new THREE.Mesh(new THREE.BoxGeometry(len - 0.12, 0.24, w - 0.18), roofMat);
    roofMain.position.set(0, floorY + 2.52, 0);
    roofMain.castShadow = true;
    addInkOutline(roofMain, 0.024);
    car.add(roofMain);
    // Rooftop AC units (3 boxes per car)
    for (const ax of [-3.1, 0.0, 3.1]) {
        const ac = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 1.42), roofMat);
        ac.position.set(ax, floorY + 2.78, 0);
        ac.castShadow = true;
        addInkOutline(ac, 0.018);
        car.add(ac);
        // AC vent grille
        const grille = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.9), chassisMat);
        grille.position.set(ax, floorY + 2.96, 0);
        car.add(grille);
    }
    // Side windows + doors on both +Z and -Z faces
    const windowXPositions = [-3.9, -2.55, -0.75, 0.75, 2.55, 3.9];
    const doorXPositions = [-1.65, 1.65];
    for (const side of [-1, 1]) {
        const zFace = side * (w * 0.5 + 0.012);
        // Passenger windows
        for (const wx of windowXPositions) {
            const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.82, 0.03), chromeMat);
            winFrame.position.set(wx, floorY + 1.72, zFace);
            car.add(winFrame);
            const glass = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.04), windowMat);
            glass.position.set(wx, floorY + 1.72, zFace + side * 0.008);
            car.add(glass);
            // Diagonal anime cel window reflection streak
            const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.68), windowHighlightMat);
            streak.position.set(wx - 0.14, floorY + 1.72, zFace + side * 0.032);
            streak.rotation.z = -0.35;
            if (side < 0)
                streak.rotation.y = Math.PI;
            car.add(streak);
        }
        // Sliding passenger doors
        for (const dx of doorXPositions) {
            const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.98, 0.035), greenMat);
            doorPanel.position.set(dx, floorY + 1.05, zFace - side * 0.004);
            car.add(doorPanel);
            const doorUpper = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.96, 0.038), creamMat);
            doorUpper.position.set(dx, floorY + 1.66, zFace - side * 0.002);
            car.add(doorUpper);
            const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.76, 0.045), windowMat);
            doorGlass.position.set(dx, floorY + 1.72, zFace + side * 0.008);
            car.add(doorGlass);
            // Door center seam
            const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.02, 0.05), chassisMat);
            seam.position.set(dx, floorY + 1.12, zFace + side * 0.01);
            car.add(seam);
        }
        // Car number plate on lower green body
        const numTex = createEnodenSignTexture(carNumber, '#1d6c45', '#fff8d6');
        const numPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.32), new THREE.MeshBasicMaterial({ map: numTex }));
        numPlane.position.set(0, floorY + 0.62, zFace + side * 0.014);
        if (side < 0)
            numPlane.rotation.y = Math.PI;
        car.add(numPlane);
    }
    // Front/end cab details (at +len/2 for front car, -len/2 for rear car)
    const cabDir = isFrontCar ? 1 : -1;
    const cabX = cabDir * (len * 0.5 + 0.015);
    // Twin curved front windshields
    for (const wz of [-0.54, 0.54]) {
        const fGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.86, 0.86), windowMat);
        fGlass.position.set(cabX, floorY + 1.74, wz);
        car.add(fGlass);
        const fStreak = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.76), windowHighlightMat);
        fStreak.position.set(cabX + cabDir * 0.025, floorY + 1.74, wz - 0.1);
        fStreak.rotation.y = cabDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        car.add(fStreak);
    }
    // Destination rollsign ("鎌倉" / "藤沢") above windshield
    const destTex = createEnodenSignTexture(signText, '#162238', '#fffef0');
    const destBoard = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.42), new THREE.MeshBasicMaterial({ map: destTex }));
    destBoard.position.set(cabX + cabDir * 0.03, floorY + 2.32, 0);
    destBoard.rotation.y = cabDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    car.add(destBoard);
    // Iconic central round Enoden headlight
    const headHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 16), chromeMat);
    headHousing.rotation.z = Math.PI * 0.5;
    headHousing.position.set(cabX + cabDir * 0.04, floorY + 0.92, 0);
    addInkOutline(headHousing, 0.014);
    car.add(headHousing);
    const headLens = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 16), headlightMat);
    headLens.rotation.z = Math.PI * 0.5;
    headLens.position.set(cabX + cabDir * 0.05, floorY + 0.92, 0);
    car.add(headLens);
    // Twin lower taillights
    for (const tz of [-0.78, 0.78]) {
        const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 12), taillightMat);
        tail.rotation.z = Math.PI * 0.5;
        tail.position.set(cabX + cabDir * 0.03, floorY + 0.45, tz);
        car.add(tail);
    }
    // Front cowcatcher / bumper skirt
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, w - 0.12), chassisMat);
    skirt.position.set(cabX - cabDir * 0.08, 0.48, 0);
    addInkOutline(skirt, 0.018);
    car.add(skirt);
    // Underbody equipment & bogies (aligned to 1.067m gauge)
    const underBox = new THREE.Mesh(new THREE.BoxGeometry(len - 2.2, 0.42, w - 0.55), chassisMat);
    underBox.position.set(0, 0.62, 0);
    car.add(underBox);
    for (const bx of [-3.3, 3.3]) {
        const bogieFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.34, 1.5), chassisMat);
        bogieFrame.position.set(bx, 0.44, 0);
        car.add(bogieFrame);
        for (const wx of [-0.65, 0.65]) {
            for (const wz of [-0.56, 0.56]) {
                const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.11, 16), chassisMat);
                wheel.rotation.x = Math.PI * 0.5;
                wheel.position.set(bx + wx, 0.4, wz);
                car.add(wheel);
            }
        }
    }
    // Diamond Pantograph on front car roof (reaches Y = 4.72m to touch catenary wire)
    if (isFrontCar) {
        const panto = new THREE.Group();
        panto.position.set(-1.5, floorY + 2.66, 0);
        const pantoMat = createAnimeToonMaterial({ color: 0x3b485e, gradient: TOON_GRADIENT_3 });
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.9), pantoMat);
        panto.add(base);
        // Lower diamond arms
        for (const s of [-1, 1]) {
            const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.055, 0.055), pantoMat);
            lowerArm.position.set(s * 0.35, 0.36, 0);
            lowerArm.rotation.z = s * 0.72;
            panto.add(lowerArm);
            const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.055, 0.055), pantoMat);
            upperArm.position.set(s * 0.35, 0.88, 0);
            upperArm.rotation.z = -s * 0.72;
            panto.add(upperArm);
        }
        // Contact collector bar
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 1.35), chromeMat);
        shoe.position.set(0, 1.18, 0);
        panto.add(shoe);
        car.add(panto);
    }
    return car;
}
/**
 * Builds the full 2-car articulated Enoden 300-Series (305-355) train and its cycle controller.
 */
export function createEnodenTrainSystem() {
    const trainGroup = new THREE.Group();
    trainGroup.name = 'enoden_305_355_train';
    const carA = buildEnodenCar({ isFrontCar: true, signText: '鎌倉', carNumber: '305' });
    carA.position.x = 5.5;
    trainGroup.add(carA);
    const carB = buildEnodenCar({ isFrontCar: false, signText: '藤沢', carNumber: '355' });
    carB.position.x = -5.5;
    trainGroup.add(carB);
    // Articulated gangway bellows connecting the two cars
    const bellowsMat = createAnimeToonMaterial({ color: 0x263142, gradient: TOON_GRADIENT_3 });
    const bellows = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.25, 1.85), bellowsMat);
    bellows.position.set(0, 2.02, 0);
    trainGroup.add(bellows);
    // Train state machine
    // Starts in 'approaching' so the user immediately sees gates lower & train glide across!
    const state = {
        phase: 'approaching',
        direction: -1,
        centerX: 0.0,
        x: 42.0,
        speed: 9.2,
        timer: 0,
        idleDuration: 7.5,
        warningActive: true,
        barrierTarget: 1.0,
    };
    trainGroup.position.set(state.x, 0.04, 0);
    function setCycleCenter(cx) {
        state.centerX = cx;
        state.phase = 'approaching';
        state.direction = -1;
        state.x = cx + 44.0;
        state.timer = 0;
        trainGroup.visible = true;
        trainGroup.position.x = state.x;
    }
    function setRidePosition(worldX, dir, elapsed) {
        state.phase = 'riding';
        state.direction = dir;
        state.x = worldX;
        trainGroup.visible = true;
        // Automatically trigger EN08 red-white crossing barriers & warning bells when OUR train nears X = 0!
        const nearCrossing = Math.abs(worldX) < 38.0;
        state.warningActive = nearCrossing;
        state.barrierTarget = nearCrossing ? 1.0 : 0.0;
        const sway = Math.sin(elapsed * 12.0) * 0.007;
        trainGroup.position.set(worldX, 0.04 + Math.abs(Math.sin(elapsed * 10.0)) * 0.007, 0);
        trainGroup.rotation.x = sway;
    }
    function triggerPass() {
        if (state.phase === 'idle' || state.phase === 'departing') {
            state.direction *= -1;
            state.x = state.centerX - state.direction * 58.0;
            state.phase = 'approaching';
            state.timer = 0;
        }
    }
    function update(dt, elapsed) {
        if (state.phase === 'riding')
            return;
        state.timer += dt;
        const relX = state.x - state.centerX;
        if (state.phase === 'idle') {
            state.warningActive = false;
            state.barrierTarget = 0.0;
            trainGroup.visible = false;
            if (state.timer >= state.idleDuration) {
                triggerPass();
            }
        }
        else if (state.phase === 'approaching') {
            trainGroup.visible = true;
            state.warningActive = Math.abs(state.x) < 48.0;
            state.barrierTarget = Math.abs(state.x) < 48.0 ? 1.0 : 0.0;
            state.x += state.direction * state.speed * dt;
            if (Math.abs(relX) < 28.0) {
                state.phase = 'passing';
            }
        }
        else if (state.phase === 'passing') {
            trainGroup.visible = true;
            state.warningActive = Math.abs(state.x) < 38.0;
            state.barrierTarget = Math.abs(state.x) < 38.0 ? 1.0 : 0.0;
            state.x += state.direction * state.speed * dt;
            if (Math.abs(relX) > 30.0 && Math.sign(relX) === state.direction) {
                state.phase = 'departing';
                state.timer = 0;
            }
        }
        else if (state.phase === 'departing') {
            trainGroup.visible = true;
            state.warningActive = false;
            state.barrierTarget = 0.0;
            state.x += state.direction * state.speed * dt;
            if (Math.abs(relX) > 78.0) {
                state.phase = 'idle';
                state.timer = 0;
            }
        }
        const sway = Math.sin(elapsed * 11.0) * 0.008;
        trainGroup.position.set(state.x, 0.04 + Math.abs(Math.sin(elapsed * 9.0)) * 0.008, 0);
        trainGroup.rotation.x = sway;
    }
    function getNoseMetrics() {
        const noseX = state.x + state.direction * 10.7;
        const timeOffsetSec = (noseX * state.direction) / state.speed;
        return {
            noseX,
            timeOffsetSec,
            inDecisiveWindow: trainGroup.visible && Math.abs(timeOffsetSec) <= 0.25,
        };
    }
    return {
        group: trainGroup,
        state,
        update,
        triggerPass,
        setCycleCenter,
        setRidePosition,
        getNoseMetrics,
    };
}
