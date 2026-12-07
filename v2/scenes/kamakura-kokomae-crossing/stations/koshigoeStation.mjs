import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createStationSignTexture, createShopBannerTexture, createKawaraRoofTexture, createJapaneseWallTexture, } from '../utils/animeTextures.mjs';
/**
 * EN07 腰越路面併用轨道 (Koshigoe Street-Running Tram Section, 3.9 km)
 */
export function createKoshigoeStation() {
    const group = new THREE.Group();
    group.name = 'station_en07_koshigoe';
    const roadMat = createAnimeToonMaterial({ color: 0x5c6675, gradient: TOON_GRADIENT_4 });
    const sidewalkMat = createAnimeToonMaterial({ color: 0xd9dde2, gradient: TOON_GRADIENT_3 });
    const steelMat = createAnimeToonMaterial({ color: 0xa4b2c4, gradient: TOON_GRADIENT_3 });
    const yellowMat = createAnimeToonMaterial({ color: 0xf7c934, gradient: TOON_GRADIENT_3 });
    const darkMat = createAnimeToonMaterial({ color: 0x222d40, gradient: TOON_GRADIENT_3 });
    // Positioned at World X = +800m (exact 1:1 official 800m west of EN08!)
    group.position.set(800, 0, 0);
    // 1. Expanded 180m Showa Shopping Street (X in [710, 890]) with Flush Street-Running Rails!
    const streetLen = 180;
    const street = new THREE.Mesh(new THREE.PlaneGeometry(streetLen, 9.4), roadMat);
    street.rotation.x = -Math.PI * 0.5;
    street.position.y = 0.05;
    street.receiveShadow = true;
    group.add(street);
    for (const rz of [-0.5335, 0.5335]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(streetLen, 0.04, 0.09), steelMat);
        rail.position.set(0, 0.085, rz);
        group.add(rail);
    }
    for (const yz of [-1.45, 1.45]) {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(streetLen, 0.14), yellowMat);
        line.rotation.x = -Math.PI * 0.5;
        line.position.set(0, 0.062, yz);
        group.add(line);
    }
    for (const sz of [-5.8, 5.8]) {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(streetLen, 0.18, 2.4), sidewalkMat);
        sw.position.set(0, 0.12, sz);
        sw.receiveShadow = true;
        group.add(sw);
    }
    // 2. Retro Showa Coastal Townhouses & Shops lining BOTH sides of the narrow tram street!
    const shopConfigs = [
        { x: -24, z: -9.4, title: '湘南しらす丼', sub: '腰越漁港直送', bg: '#18548a', wall: '#f6eedb', roof: '#344c6e', awning: 0xe64545 },
        { x: -12, z: -9.4, title: '江ノ電もなか', sub: '老舗和菓子', bg: '#1e6b45', wall: '#eef2e8', roof: '#2d5748', awning: 0x268255 },
        { x: 0, z: -9.4, title: '腰越珈琲店', sub: 'RETRO CAFE', bg: '#6e3f28', wall: '#faeede', roof: '#693b3b', awning: 0xe88b35 },
        { x: 12, z: -9.4, title: '湘南鮮魚店', sub: '地魚・干物', bg: '#0f64a8', wall: '#edf4fa', roof: '#344c6e', awning: 0x1a86e8 },
        { x: 24, z: -9.4, title: '腰越薬局', sub: 'PHARMACY', bg: '#2c7a56', wall: '#f7f3e8', roof: '#425066', awning: 0x45b07a },
        { x: -22, z: 9.4, title: '腰越食堂', sub: '定 食・拉麺', bg: '#b83232', wall: '#f8f0df', roof: '#5e3939', awning: 0xd94343 },
        { x: -10, z: 9.4, title: '湘南サーフ', sub: 'SURF & BIKE', bg: '#1b72b8', wall: '#eaf4fa', roof: '#2c546e', awning: 0x2899e0 },
        { x: 2, z: 9.4, title: '腰越ベーカリー', sub: 'BAKERY', bg: '#9c5a25', wall: '#fbf3e4', roof: '#445269', awning: 0xf0a035 },
        { x: 14, z: 9.4, title: '鎌倉みやげ', sub: 'SOUVENIRS', bg: '#1e6b45', wall: '#f2f5eb', roof: '#2c5244', awning: 0x1e6b45 },
        { x: 26, z: 9.4, title: '海街書店', sub: 'BOOKS', bg: '#31496e', wall: '#f6efe2', roof: '#364a66', awning: 0x3b6399 },
    ];
    shopConfigs.forEach((s) => {
        const facingZ = s.z < 0 ? 1 : -1;
        const shop = new THREE.Group();
        shop.position.set(s.x, 0, s.z);
        const wallMat = createAnimeToonMaterial({
            map: createJapaneseWallTexture(s.wall, '#cfc6b4'),
            gradient: TOON_GRADIENT_3,
        });
        const roofMat = createAnimeToonMaterial({
            map: createKawaraRoofTexture(s.roof, '#5a789e'),
            gradient: TOON_GRADIENT_3,
        });
        const body = new THREE.Mesh(new THREE.BoxGeometry(10.6, 6.2, 5.2), wallMat);
        body.position.y = 3.1;
        body.castShadow = true;
        body.receiveShadow = true;
        addInkOutline(body, 0.028);
        shop.add(body);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.25, 5.8), roofMat);
        roof.position.set(0, 6.5, facingZ * 0.2);
        roof.rotation.x = facingZ * 0.24;
        addInkOutline(roof, 0.022);
        shop.add(roof);
        const awning = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.16, 1.8), createAnimeToonMaterial({ color: s.awning, gradient: TOON_GRADIENT_3 }));
        awning.position.set(0, 2.85, facingZ * 3.3);
        awning.rotation.x = facingZ * 0.26;
        addInkOutline(awning, 0.016);
        shop.add(awning);
        const banner = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.35, 0.12), createAnimeToonMaterial({
            map: createShopBannerTexture(s.title, s.sub, s.bg, '#fffef5'),
            gradient: TOON_GRADIENT_3,
        }));
        banner.position.set(0, 4.1, facingZ * 2.68);
        addInkOutline(banner, 0.015);
        shop.add(banner);
        const win = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.1, 0.1), createAnimeToonMaterial({
            color: 0xffe4a8,
            emissive: 0xd99b42,
            emissiveIntensity: 0.25,
            gradient: TOON_GRADIENT_3,
        }));
        win.position.set(0, 1.25, facingZ * 2.63);
        shop.add(win);
        if (Math.abs(s.x) % 24 === 0) {
            const vm = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.88, 0.72), createAnimeToonMaterial({
                color: s.z < 0 ? 0xe63b3b : 0x2692e6,
                gradient: TOON_GRADIENT_3,
            }));
            vm.position.set(4.5, 0.94, facingZ * 2.95);
            addInkOutline(vm, 0.014);
            shop.add(vm);
        }
        group.add(shop);
    });
    // 3. Official "腰越 EN07" Station Signboard & Utility Poles with Overhead Tram Wires
    const signTex = createStationSignTexture('腰越', 'Koshigoe', 'EN07', '鎌倉高校前', '江ノ島');
    const koshigoeSign = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.15, 0.09), createAnimeToonMaterial({ map: signTex, gradient: TOON_GRADIENT_3 }));
    koshigoeSign.position.set(-14.5, 3.1, -5.2);
    addInkOutline(koshigoeSign, 0.014);
    group.add(koshigoeSign);
    for (let px = -84; px <= 84; px += 14) {
        for (const pz of [-5.1, 5.1]) {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 8.2, 8), sidewalkMat);
            pole.position.set(px, 4.1, pz);
            addInkOutline(pole, 0.014);
            group.add(pole);
        }
        const spanWire = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 10.2), darkMat);
        spanWire.position.set(px, 4.78, 0);
        group.add(spanWire);
    }
    const contactWire = new THREE.Mesh(new THREE.BoxGeometry(180, 0.035, 0.035), darkMat);
    contactWire.position.set(0, 4.68, 0);
    group.add(contactWire);
    // Polite Japanese Kei car waiting on the side of the street-running road!
    const keiCar = new THREE.Group();
    const keiBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 1.55), createAnimeToonMaterial({ color: 0xfff5d6, gradient: TOON_GRADIENT_3 }));
    keiBody.position.y = 0.85;
    addInkOutline(keiBody, 0.018);
    keiCar.add(keiBody);
    const keiGlass = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.52, 1.58), createAnimeToonMaterial({ color: 0x457cb8, gradient: TOON_GRADIENT_3 }));
    keiGlass.position.set(0.1, 1.15, 0);
    keiCar.add(keiGlass);
    keiCar.position.set(8.5, 0, -3.25);
    group.add(keiCar);
    return {
        id: 'en07_koshigoe',
        code: 'EN07',
        name: '腰越路面轨道',
        jpName: '腰越',
        mileage: '3.9 km',
        worldX: 800,
        isContinuousCoastal: true,
        sightline: '285° WNW（商店街併用轨道纵深）',
        missionHint: '抓拍江之电贴着昭和商店街屋檐驶过马路中央的瞬间！',
        group,
        showOcean: true,
        showEnoshima: false,
        showFuji: false,
        walkBounds: { minX: 730, maxX: 870, minZ: 3.6, maxZ: 5.5, baseY: 0.22 },
        trainSystem: null,
        update() { },
        triggerTrain() { },
    };
}
