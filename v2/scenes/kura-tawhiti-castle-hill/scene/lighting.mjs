// Stage 05 — Multi-Channel Physically Calibrated Lighting & Diagnostic Pass Controller (WebGPU r3)
// Calibrated to Southern Hemisphere Canterbury late afternoon (~16:30 NZDT, WNW sun).
// Supports 4-channel optical diagnostics (Final / Clay / Albedo / Direct / Indirect / Probe03 +90° Sun).
import * as THREE from 'three/webgpu';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
export const BASE_SUN_DIR = new THREE.Vector3(-0.84, 0.37, -0.39).normalize();
export function createLightingRig(scene, _renderer) {
    // 1. Direct Sunlight (WNW low golden afternoon sun, warm 5200K)
    const sunLight = new THREE.DirectionalLight('#ffe6c2', 3.15);
    sunLight.position.copy(BASE_SUN_DIR).multiplyScalar(190).add(new THREE.Vector3(0, 10, -105));
    sunLight.target.position.set(0, 6, -105);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 420;
    const d = 135;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.00045;
    sunLight.shadow.normalBias = 0.04;
    scene.add(sunLight);
    scene.add(sunLight.target);
    // 2. Multi-Bounce Diffuse Fill (Canterbury blue sky zenith + warm golden tussock ground bounce)
    const hemiLight = new THREE.HemisphereLight('#8cb8eb', '#8b7b55', 0.92);
    scene.add(hemiLight);
    // 3. Subtle Cool-Sky Rim Bounce from ESE (secondary limestone-to-limestone canyon bounce)
    const bounceLight = new THREE.DirectionalLight('#9ec0e6', 0.42);
    bounceLight.position.set(95, 45, 55);
    bounceLight.castShadow = false;
    scene.add(bounceLight);
    // 4. Load Real CC0 Poly Haven 2K Cloudy Alpine HDRI for photographic sky background + real IBL!
    //    Falls back cleanly to procedural skyDome if HDRI fails.
    async function loadRealHdriSky(skyDome, url = './assets/canterbury_sky_2k.hdr') {
        const loader = new RGBELoader();
        try {
            const hdrTex = await loader.loadAsync(url);
            hdrTex.mapping = THREE.EquirectangularReflectionMapping;
            scene.background = hdrTex;
            scene.environment = hdrTex;
            scene.backgroundRotation.y = 2.0;
            scene.environmentRotation.y = 2.0;
            scene.backgroundIntensity = 0.92;
            scene.environmentIntensity = 0.78;
            if (skyDome)
                skyDome.visible = false;
            return true;
        }
        catch (err) {
            console.warn('[WebGPU Lighting] HDRI sky load failed, keeping TSL sky fallback:', err);
            return false;
        }
    }
    // 5. Atmospheric Aerial Perspective Medium (independent toggleable layer)
    const baseFog = new THREE.FogExp2('#c8ccd0', 0.00038);
    scene.fog = baseFog;
    // Diagnostic materials for Stage 05 / Stage 06 L3 channel inspection
    const clayMat = new THREE.MeshStandardMaterial({
        color: '#c8c8c8',
        roughness: 0.85,
        metalness: 0.0
    });
    const savedMaterials = new Map();
    let currentMode = 'final';
    let fogEnabled = true;
    function restoreMaterials() {
        savedMaterials.forEach((mat, mesh) => {
            mesh.material = mat;
        });
        savedMaterials.clear();
    }
    function applySunDirection(dir, skySunUniform) {
        sunLight.position.copy(dir).multiplyScalar(190).add(new THREE.Vector3(0, 10, -105));
        if (skySunUniform && skySunUniform.value) {
            skySunUniform.value.copy(dir);
        }
    }
    function setDiagnosticMode(mode, sceneRoot, skySunUniform) {
        restoreMaterials();
        currentMode = mode;
        applySunDirection(BASE_SUN_DIR, skySunUniform);
        sunLight.intensity = 3.15;
        hemiLight.intensity = 0.92;
        bounceLight.intensity = 0.42;
        scene.environmentIntensity = 0.52;
        scene.fog = fogEnabled ? baseFog : null;
        if (mode === 'clay') {
            sceneRoot.traverse((obj) => {
                if (obj instanceof THREE.Mesh && obj.name !== 'T02_sky_dome' && !obj.name.startsWith('col_')) {
                    savedMaterials.set(obj, obj.material);
                    obj.material = clayMat;
                }
            });
        }
        else if (mode === 'albedo') {
            sunLight.intensity = 0.0;
            hemiLight.intensity = 0.0;
            bounceLight.intensity = 0.0;
            scene.environmentIntensity = 0.0;
            scene.fog = null;
            sceneRoot.traverse((obj) => {
                if (obj instanceof THREE.Mesh &&
                    obj.name !== 'T02_sky_dome' &&
                    obj.material &&
                    !Array.isArray(obj.material) &&
                    !('wireframe' in obj.material && obj.material.wireframe)) {
                    savedMaterials.set(obj, obj.material);
                    const src = obj.material;
                    obj.material = new THREE.MeshBasicMaterial({
                        color: src.color ? src.color.clone() : new THREE.Color('#ffffff'),
                        map: src.map || null,
                        vertexColors: !!src.vertexColors,
                        side: src.side
                    });
                }
            });
        }
        else if (mode === 'direct') {
            hemiLight.intensity = 0.0;
            bounceLight.intensity = 0.0;
            scene.environmentIntensity = 0.0;
        }
        else if (mode === 'indirect') {
            sunLight.intensity = 0.0;
        }
        else if (mode === 'probe03_rotate90') {
            const rotSun = BASE_SUN_DIR.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
            applySunDirection(rotSun, skySunUniform);
        }
    }
    function setFogEnabled(enabled) {
        fogEnabled = enabled;
        scene.fog = enabled && currentMode !== 'albedo' ? baseFog : null;
    }
    function setTier(tier) {
        const mapSize = tier === 'base' ? 1024 : 2048;
        if (sunLight.shadow.mapSize.x !== mapSize) {
            sunLight.shadow.mapSize.set(mapSize, mapSize);
            if (sunLight.shadow.map) {
                sunLight.shadow.map.dispose();
                sunLight.shadow.map = null;
            }
        }
    }
    return {
        sunLight,
        hemiLight,
        bounceLight,
        loadRealHdriSky,
        setDiagnosticMode,
        setFogEnabled,
        setTier,
        getMode: () => currentMode
    };
}
