import * as THREE from 'three/webgpu';
import { addInkOutline, createAnimeToonMaterial, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createNorenTexture, createRoofTileTexture, createShopFacadeTexture, createSignboardTexture, createStonePavingTexture, createTakoSenbeiTexture, createToriiPlaqueTexture, } from '../utils/animeTextures.mjs';
import { getRouteElevation } from './terrainAndCoast.mjs';
/**
 * Builds:
 * 1. Enoshima Benten Bridge (跨海大桥) from Z = +62m to Z = +14m at Y = +3.2m
 * 2. Iconic Weathered Bronze Torii (青铜鸟居) at Z = +12.5m
 * 3. Nakamise-dori Shopping Street (江之岛仲见世通) from Z = +14m to Z = -24m
 *    including Tako Senbei stall, Shirasu-don restaurant, souvenir shops, lanterns & vending machine
 */
export function buildBridgeAndNakamise() {
    const root = new THREE.Group();
    root.name = 'bridge_and_nakamise';
    const lanternMaterials = [];
    const lampMaterials = [];
    // Shared materials
    const stoneTex = createStonePavingTexture(3, 14);
    const pavingMat = createAnimeToonMaterial({
        map: stoneTex,
        gradient: TOON_GRADIENT_3,
    });
    const concreteMat = createAnimeToonMaterial({
        color: 0xe6dfd3,
        gradient: TOON_GRADIENT_3,
    });
    const railCreamMat = createAnimeToonMaterial({
        color: 0xf7f1e3,
        gradient: TOON_GRADIENT_3,
    });
    const metalDarkMat = createAnimeToonMaterial({
        color: 0x2f3b4a,
        gradient: TOON_GRADIENT_3,
    });
    const woodDarkMat = createAnimeToonMaterial({
        color: 0x573724,
        gradient: TOON_GRADIENT_3,
    });
    const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe8ad });
    lampMaterials.push(lampGlowMat);
    const lanternGlowMat = createAnimeToonMaterial({
        color: 0xffd7b0,
        emissive: 0xff6e38,
        emissiveIntensity: 0.72,
        gradient: TOON_GRADIENT_3,
    });
    lanternMaterials.push(lanternGlowMat);
    const lanternRedMat = createAnimeToonMaterial({
        color: 0xf54e3d,
        emissive: 0xff4929,
        emissiveIntensity: 0.65,
        gradient: TOON_GRADIENT_3,
    });
    lanternMaterials.push(lanternRedMat);
    // =========================================================================
    // 1. ENOSHIMA BENTEN BRIDGE (Z = 62 -> 14, Length = 48m, Width = 6.4m)
    // =========================================================================
    const bridgeGroup = new THREE.Group();
    bridgeGroup.name = 'enoshima_benten_bridge';
    const bridgeLen = 48;
    const bridgeCenterZ = 38;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.55, bridgeLen), pavingMat);
    deck.position.set(0, 3.2 - 0.275, bridgeCenterZ);
    deck.receiveShadow = true;
    deck.castShadow = true;
    bridgeGroup.add(deck);
    // Underside concrete girder
    const girder = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.8, bridgeLen), concreteMat);
    girder.position.set(0, 2.35, bridgeCenterZ);
    bridgeGroup.add(girder);
    // 6 Arched concrete bridge piers grounded deep below seabed
    for (let i = 0; i < 6; i++) {
        const pz = 58 - i * 8.4;
        const pier = new THREE.Mesh(new THREE.BoxGeometry(5.2, 6.2, 1.15), concreteMat);
        pier.position.set(0, -0.4, pz);
        pier.castShadow = true;
        pier.receiveShadow = true;
        addInkOutline(pier, 0.03);
        bridgeGroup.add(pier);
        // Decorative coastal arch rib between piers
        if (i < 5) {
            const arch = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.34, 8, 16, Math.PI), concreteMat);
            arch.rotation.y = Math.PI / 2;
            arch.position.set(-2.5, 0.45, pz - 4.2);
            bridgeGroup.add(arch);
            const archR = arch.clone();
            archR.position.x = 2.5;
            bridgeGroup.add(archR);
        }
    }
    // Side balustrades & retro coastal globe streetlamps
    [-3.05, 3.05].forEach((sideX) => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, bridgeLen), railCreamMat);
        curb.position.set(sideX, 3.36, bridgeCenterZ);
        curb.receiveShadow = true;
        bridgeGroup.add(curb);
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, bridgeLen), railCreamMat);
        topRail.position.set(sideX, 4.18, bridgeCenterZ);
        addInkOutline(topRail, 0.015);
        bridgeGroup.add(topRail);
        // Vertical balustrade posts
        for (let z = 61; z >= 15; z -= 2.4) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.16), railCreamMat);
            post.position.set(sideX, 3.82, z);
            bridgeGroup.add(post);
        }
        // 5 pairs of retro Enoshima coastal globe lamps
        for (let z = 59; z >= 19; z -= 10) {
            const lamp = new THREE.Group();
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.1, 8), metalDarkMat);
            pole.position.y = 1.55;
            lamp.add(pole);
            const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.18, 8), metalDarkMat);
            collar.position.y = 3.05;
            lamp.add(collar);
            const globe = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), lampGlowMat);
            globe.position.y = 3.32;
            lamp.add(globe);
            lamp.position.set(sideX, 3.45, z);
            bridgeGroup.add(lamp);
        }
    });
    // Stone "江の島" Bridgehead Monument at Z = 62.5
    const monoGroup = new THREE.Group();
    const monoBody = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.85, 0.55), concreteMat);
    monoBody.position.y = 0.92;
    addInkOutline(monoBody, 0.025);
    monoGroup.add(monoBody);
    const monoPlaque = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.3), createAnimeToonMaterial({
        map: createToriiPlaqueTexture('江の島', '#25313d', '#f7e5b0'),
    }));
    monoPlaque.position.set(0, 0.98, 0.285);
    monoGroup.add(monoPlaque);
    monoGroup.position.set(3.8, 3.2, 62.2);
    bridgeGroup.add(monoGroup);
    root.add(bridgeGroup);
    // =========================================================================
    // 2. ICONIC WEATHERED BRONZE TORII (青铜鸟居) at Z = 12.2m
    // =========================================================================
    const bronzeTorii = new THREE.Group();
    bronzeTorii.name = 'bronze_torii';
    const bronzeMat = createAnimeToonMaterial({
        color: 0x3b786c,
        gradient: TOON_GRADIENT_4,
    });
    const plinthMat = createAnimeToonMaterial({
        color: 0x5c6066,
        gradient: TOON_GRADIENT_3,
    });
    [-2.35, 2.35].forEach((px) => {
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.7, 10), plinthMat);
        plinth.position.set(px, 0.35, 0);
        bronzeTorii.add(plinth);
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 5.2, 12), bronzeMat);
        pillar.position.set(px, 2.95, 0);
        pillar.castShadow = true;
        addInkOutline(pillar, 0.025);
        bronzeTorii.add(pillar);
    });
    // Lower tie beam (Nuki)
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.36, 0.32), bronzeMat);
    nuki.position.set(0, 4.35, 0);
    nuki.castShadow = true;
    addInkOutline(nuki, 0.025);
    bronzeTorii.add(nuki);
    // Upper lintel (Kasagi) with upturned wingtips
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.44, 0.56), bronzeMat);
    kasagi.position.set(0, 5.45, 0);
    kasagi.castShadow = true;
    addInkOutline(kasagi, 0.03);
    bronzeTorii.add(kasagi);
    [-3.65, 3.65].forEach((tx) => {
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.36, 0.56), bronzeMat);
        tip.position.set(tx, 5.62, 0);
        tip.rotation.z = tx > 0 ? 0.26 : -0.26;
        bronzeTorii.add(tip);
    });
    // Center shrine plaque ("江島神社")
    const plaqueTex = createToriiPlaqueTexture('江島神社', '#1b2b27', '#f7d877');
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.12, 0.14), createAnimeToonMaterial({ map: plaqueTex, gradient: TOON_GRADIENT_3 }));
    plaque.position.set(0, 4.88, 0.08);
    addInkOutline(plaque, 0.018);
    bronzeTorii.add(plaque);
    bronzeTorii.position.set(0, getRouteElevation(12.2), 12.2);
    root.add(bronzeTorii);
    // =========================================================================
    // 3. NAKAMISE-DORI SHOPPING STREET (Z = +14 -> -24, Y = 3.2 -> 6.6)
    // =========================================================================
    const nakamiseGroup = new THREE.Group();
    nakamiseGroup.name = 'nakamise_dori';
    // Sloped stone-paved road mesh
    const roadLen = 38.5;
    const roadGeo = new THREE.BoxGeometry(6.8, 1.6, roadLen);
    const roadMesh = new THREE.Mesh(roadGeo, pavingMat);
    const roadSlope = Math.atan2(3.4, 38.0);
    roadMesh.position.set(0, (3.2 + 6.6) * 0.5 - 0.8, -5.0);
    roadMesh.rotation.x = roadSlope;
    roadMesh.receiveShadow = true;
    nakamiseGroup.add(roadMesh);
    // Helper to build a vibrant anime 2-story Nakamise shop
    const roofTex = createRoofTileTexture('#334059', '#526585');
    const roofMat = createAnimeToonMaterial({
        map: roofTex,
        gradient: TOON_GRADIENT_3,
    });
    const shopSpecs = [
        // Left side (-X)
        {
            side: -1,
            z: 6.5,
            wood: '#6e432b',
            plaster: '#f6ebd6',
            norenText: 'たこせん',
            norenBg: '#b83227',
            signTitle: '名物 たこせんべい',
            signSub: '焼き立て丸焼き！',
            isTakoStall: true,
        },
        {
            side: -1,
            z: -2.2,
            wood: '#573a29',
            plaster: '#f2e8dc',
            norenText: 'しらす丼',
            norenBg: '#1c4478',
            signTitle: '湘南 生しらす',
            signSub: '海辺の食堂',
        },
        {
            side: -1,
            z: -11.0,
            wood: '#704d34',
            plaster: '#faefe0',
            norenText: 'おみやげ',
            norenBg: '#2e694d',
            signTitle: '江の島 土産処',
            signSub: '貝細工・キーホルダー',
        },
        {
            side: -1,
            z: -19.5,
            wood: '#5e3d2b',
            plaster: '#f4e6d2',
            norenText: '甘味処',
            norenBg: '#8c3b5e',
            signTitle: '女夫饅頭',
            signSub: '抹茶・あんみつ',
        },
        // Right side (+X)
        {
            side: 1,
            z: 6.5,
            wood: '#5c3c28',
            plaster: '#f5ead6',
            norenText: '江の島',
            norenBg: '#224a7a',
            signTitle: '海辺の茶屋',
            signSub: 'ラムネ・かき氷',
        },
        {
            side: 1,
            z: -2.2,
            wood: '#73482d',
            plaster: '#f8efe2',
            norenText: '海鮮焼',
            norenBg: '#c4492b',
            signTitle: 'さざえ壺焼き',
            signSub: '磯の香り',
        },
        {
            side: 1,
            z: -11.0,
            wood: '#4f3526',
            plaster: '#efe4d4',
            norenText: '珈琲館',
            norenBg: '#4a3525',
            signTitle: '湘南カフェ',
            signSub: '海風コーヒー',
        },
        {
            side: 1,
            z: -19.5,
            wood: '#69432c',
            plaster: '#f7ece0',
            norenText: '縁結び',
            norenBg: '#b53a4e',
            signTitle: '参道 雑貨店',
            signSub: '猫グッズ・お守り',
        },
    ];
    shopSpecs.forEach((spec) => {
        const shop = new THREE.Group();
        const baseY = getRouteElevation(spec.z);
        const facingX = -spec.side; // faces inward toward street center
        const facadeTex = createShopFacadeTexture({
            woodColor: spec.wood,
            plasterColor: spec.plaster,
            windowGlow: '#ffe0a3',
        });
        const facadeMat = createAnimeToonMaterial({
            map: facadeTex,
            gradient: TOON_GRADIENT_3,
        });
        // Main 2-story building box (sunk 2m below street for solid hillside grounding)
        const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 8.2, 7.6), facadeMat);
        body.position.set(0, 2.3, 0);
        body.castShadow = true;
        body.receiveShadow = true;
        addInkOutline(body, 0.03);
        shop.add(body);
        // Sloped kawara tiled roof (wrapped so non-uniform scale never skews the 45° rotated cone)
        const roofWrap = new THREE.Group();
        roofWrap.position.set(0, 7.45, 0);
        roofWrap.scale.set(1.05, 1.0, 1.32);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(4.9, 2.4, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        addInkOutline(roof, 0.035);
        roofWrap.add(roof);
        shop.add(roofWrap);
        // Street-facing lower awning eaves
        const awning = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 7.4), roofMat);
        awning.position.set(facingX * 3.15, 2.95, 0);
        awning.rotation.z = -facingX * 0.24;
        awning.castShadow = true;
        shop.add(awning);
        // Colorful Noren curtain hanging under awning
        const norenTex = createNorenTexture(spec.norenText, spec.norenBg);
        const noren = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.15), createAnimeToonMaterial({ map: norenTex, side: THREE.DoubleSide }));
        noren.rotation.y = facingX > 0 ? Math.PI / 2 : -Math.PI / 2;
        noren.position.set(facingX * 3.45, 2.25, 0);
        shop.add(noren);
        // Hanging vertical/horizontal signboard
        const signTex = createSignboardTexture({
            title: spec.signTitle,
            subtitle: spec.signSub,
            bgColor: '#fff6e4',
            borderColor: spec.norenBg,
        });
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 2.8), createAnimeToonMaterial({ map: signTex, gradient: TOON_GRADIENT_3 }));
        sign.position.set(facingX * 3.55, 3.65, 0);
        addInkOutline(sign, 0.02);
        shop.add(sign);
        // Pair of glowing paper lanterns (提灯) outside each shop
        [-2.4, 2.4].forEach((lz, li) => {
            const lMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), li === 0 ? lanternRedMat : lanternGlowMat);
            lMesh.scale.set(1.0, 1.35, 1.0);
            lMesh.position.set(facingX * 3.55, 2.55, lz);
            shop.add(lMesh);
        });
        // Special Tako Senbei Counter & Crispy Cracker Display at the first left shop!
        if (spec.isTakoStall) {
            const counter = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 3.4), woodDarkMat);
            counter.position.set(facingX * 3.0, 0.52, 0.4);
            counter.castShadow = true;
            shop.add(counter);
            // Giant sample Tako Senbei upright in a stand
            const senbeiTex = createTakoSenbeiTexture();
            const senbeiMat = createAnimeToonMaterial({
                map: senbeiTex,
                transparent: true,
                alphaTest: 0.2,
                side: THREE.DoubleSide,
            });
            for (let s = 0; s < 3; s++) {
                const cracker = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), senbeiMat);
                cracker.position.set(facingX * 3.15, 1.38, -0.5 + s * 0.72);
                cracker.rotation.y = Math.PI / 2 + (s - 1) * 0.2;
                shop.add(cracker);
            }
        }
        shop.position.set(spec.side * 6.0, baseY, spec.z);
        nakamiseGroup.add(shop);
    });
    // Overhead festival lantern strings crisscrossing Nakamise-dori
    const cableMat = new THREE.MeshBasicMaterial({ color: 0x26222c });
    for (let z = 8; z >= -20; z -= 7) {
        const ly = getRouteElevation(z) + 4.9;
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 6.4, 5), cableMat);
        wire.rotation.z = Math.PI / 2;
        wire.position.set(0, ly, z);
        nakamiseGroup.add(wire);
        for (let lx = -2.2; lx <= 2.2; lx += 1.1) {
            const sag = -0.25 * (1 - (lx / 2.5) ** 2);
            const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), Math.abs(lx) > 1.2 ? lanternRedMat : lanternGlowMat);
            l.scale.set(1, 1.25, 1);
            l.position.set(lx, ly - 0.18 + sag, z);
            nakamiseGroup.add(l);
        }
    }
    // Retro Japanese Red Drink Vending Machine (a classic anime cat perch!) at (2.8, z = -6.5)
    const vmGroup = new THREE.Group();
    const vmRedMat = createAnimeToonMaterial({
        color: 0xd9362b,
        gradient: TOON_GRADIENT_3,
    });
    const vmGlassMat = createAnimeToonMaterial({
        color: 0xdff6ff,
        emissive: 0xa6e8ff,
        emissiveIntensity: 0.45,
        gradient: TOON_GRADIENT_3,
    });
    const vmBody = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.95, 0.78), vmRedMat);
    vmBody.position.y = 0.975;
    vmBody.castShadow = true;
    addInkOutline(vmBody, 0.02);
    vmGroup.add(vmBody);
    const vmGlass = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.92, 0.06), vmGlassMat);
    vmGlass.position.set(0, 1.28, 0.39);
    vmGroup.add(vmGlass);
    vmGroup.rotation.y = -Math.PI / 2;
    vmGroup.position.set(2.85, getRouteElevation(-6.5), -6.5);
    nakamiseGroup.add(vmGroup);
    // Wooden Utility Pole with Indie Band Sticker mount at (-2.9, z = -14.5)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 7.6, 8), concreteMat);
    pole.position.set(-2.95, getRouteElevation(-14.5) + 3.8, -14.5);
    pole.castShadow = true;
    addInkOutline(pole, 0.02);
    nakamiseGroup.add(pole);
    root.add(nakamiseGroup);
    return {
        root,
        lanternMaterials,
        lampMaterials,
    };
}
