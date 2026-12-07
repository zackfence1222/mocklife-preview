import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { HDRLoader } from './vendor/loaders/HDRLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';
import { restoreRomeDistantProjection } from './restore-far.mjs';
import { bakedGroundOcclusion } from './contact-shadows.js';
import { walkingArea } from './navigation.js';

const axis = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

function worldPosition(coords) {
  return new THREE.Vector3().fromArray(coords).applyQuaternion(axis);
}

function worldRotation([w, x, y, z]) {
  return new THREE.Quaternion(x, y, z, w).premultiply(axis);
}

async function request(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${response.status} · ${new URL(url).pathname.split('/').pop()}`);
  return response;
}

export function disposeScene(scene) {
  const textures = new Set(), materials = new Set(), geometries = new Set();
  const rememberTexture = value => { if (value?.isTexture) textures.add(value); };
  rememberTexture(scene.background);
  rememberTexture(scene.environment);
  rememberTexture(scene.userData.groundMap);
  scene.traverse(obj => {
    if (obj.isLight && obj.shadow) obj.shadow.dispose();
    if (!obj.isMesh) return;
    geometries.add(obj.geometry);
    for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      materials.add(m);
      Object.values(m).forEach(rememberTexture);
    }
  });
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
  for (const texture of textures) {
    texture.dispose();
    if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) texture.image.close();
  }
}

function attachProceduralSkyDome(scene, id, config) {
  const zenithHex = id === 'petra' ? '#2c1e18' : '#5882b0';
  const horizonHex = id === 'petra' ? '#231712' : '#d6e3ec';
  const groundHex = id === 'petra' ? '#1b120e' : '#8a867c';
  const sunVec = config.sun?.direction
    ? worldPosition(config.sun.direction).normalize()
    : new THREE.Vector3(-0.48, 0.62, 0.56).normalize();

  const uniforms = {
    uZenith: { value: new THREE.Color(zenithHex) },
    uHorizon: { value: new THREE.Color(horizonHex) },
    uGround: { value: new THREE.Color(groundHex) },
    uSunDir: { value: sunVec },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: {
        ...uniforms,
        uIsCanyon: { value: id === 'petra' ? 1.0 : 0.0 },
      },
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vRay;
        void main() {
          vRay = position;
          vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
          gl_Position = clip.xyww;
        }
      `,
      fragmentShader: `
        varying vec3 vRay;
        uniform vec3 uZenith, uHorizon, uGround, uSunDir;
        uniform float uIsCanyon;
        float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                     mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec3 d = normalize(vRay);
          float y = d.y;
          if (uIsCanyon > 0.5) {
            float az = atan(d.z, d.x);
            float strata = vnoise(vec2(az * 7.5, y * 34.0 + vnoise(vec2(az * 4.0, y * 6.0)) * 1.8)) * 0.58
                         + vnoise(vec2(az * 22.0, y * 92.0)) * 0.42;
            float ledge = pow(abs(sin(y * 48.0 + strata * 3.2)), 6.0);
            float fissure = vnoise(vec2(az * 13.0 + 2.1, y * 5.5));
            // Deeply shadowed Siq slot-canyon Nubian sandstone (linear values tuned for NoToneMapping sRGB output)
            vec3 shadowWall = mix(vec3(0.011, 0.007, 0.006), vec3(0.038, 0.022, 0.017), strata);
            shadowWall += vec3(0.016, 0.009, 0.007) * ledge;
            shadowWall *= 0.62 + 0.38 * fissure;
            float slotSky = smoothstep(0.76, 0.96, y) * smoothstep(0.35, 0.75, fissure);
            vec3 col = mix(shadowWall, vec3(0.24, 0.33, 0.44), slotSky * 0.42);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
            return;
          }
          float upMix = pow(clamp(y, 0.0, 1.0), 0.52);
          vec3 sky = y >= 0.0 ? mix(uHorizon, uZenith, upMix) : mix(uHorizon, uGround, clamp(-y * 3.2, 0.0, 1.0));
          float sunAmt = max(0.0, dot(d, uSunDir));
          sky += vec3(0.28, 0.21, 0.12) * pow(sunAmt, 9.0) * smoothstep(-0.08, 0.35, y);
          sky += vec3(0.95, 0.86, 0.68) * smoothstep(0.9985, 0.99992, sunAmt);
          if (y > 0.02) {
            vec2 uv = d.xz / max(y + 0.11, 0.12) * vec2(1.9, 2.7);
            float wisp = vnoise(uv) * 0.6 + vnoise(uv * 2.3 + 1.4) * 0.4;
            float cirrus = smoothstep(0.58, 0.84, wisp) * smoothstep(0.03, 0.22, y) * (1.0 - smoothstep(0.68, 1.0, y));
            sky = mix(sky, vec3(0.97, 0.96, 0.94), cirrus * 0.26);
          }
          gl_FragColor = vec4(sky, 1.0);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -1000;
  scene.add(dome);
  scene.userData.skyUniforms = uniforms;
  if (!config.recordedRadiance) {
    scene.fog = new THREE.FogExp2(horizonHex, id === 'rome' ? 0.0014 : 0.0011);
  }
}

function setupLight(scene, route, config, { streamMode = false } = {}) {
  if (!config.sun?.energy) return;
  const sun = new THREE.DirectionalLight(new THREE.Color().fromArray(config.sun.color), config.sun.energy);
  const bounds = new THREE.Box3().setFromPoints(route.map(p => p.position));
  const target = bounds.getCenter(new THREE.Vector3());
  const extent = config.shadowExtent ?? THREE.MathUtils.clamp(bounds.getSize(new THREE.Vector3()).length() * 0.7 + 8, 16, 35);
  const baseDir = worldPosition(config.sun.direction).normalize();
  sun.target.position.copy(target);
  sun.position.copy(target).addScaledVector(baseDir, extent + 24);
  sun.castShadow = !streamMode;
  if (!streamMode) {
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 0.1, far: extent * 3 + 30 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = config.shadowBias ?? -0.00012;
    sun.shadow.normalBias = config.shadowNormalBias ?? 0.012;
  }
  scene.add(sun, sun.target);
  scene.userData.sunLight = sun;
  scene.userData.sunTarget = target.clone();
  scene.userData.sunDistance = extent + 24;
  scene.userData.sunBaseDir = baseDir;
  scene.userData.sunBaseEnergy = config.sun.energy;
}

let cachedProceduralArchMaps = null;
function getProceduralArchMaps(anisotropy = 4) {
  if (cachedProceduralArchMaps) return cachedProceduralArchMaps;
  const size = 256;
  const plasterData = new Uint8Array(size * size * 4);
  const timberData = new Uint8Array(size * size * 4);
  const tileData = new Uint8Array(size * size * 4);
  const hash = (x, y, s) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const smoothNoise = (u, v, scale, seed) => {
    const x = u * scale, y = v * scale;
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const wrap = (n) => ((n % scale) + scale) % scale;
    const a = hash(wrap(ix), wrap(iy), seed);
    const b = hash(wrap(ix + 1), wrap(iy), seed);
    const c = hash(wrap(ix), wrap(iy + 1), seed);
    const d = hash(wrap(ix + 1), wrap(iy + 1), seed);
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  };
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      // Hand-troweled Japanese shikkui lime plaster with warm patina & subtle vertical rain wash
      const pBroad = smoothNoise(u, v, 6, 1) * 0.55 + smoothNoise(u, v, 18, 2) * 0.30 + smoothNoise(u, v, 54, 3) * 0.15;
      const pWash = smoothNoise(u * 2, v * 0.5, 8, 4) * 0.08;
      const pShade = 0.88 + (pBroad - 0.5) * 0.16 - pWash;
      plasterData[idx] = Math.min(255, Math.round(238 * pShade));
      plasterData[idx + 1] = Math.min(255, Math.round(229 * pShade));
      plasterData[idx + 2] = Math.min(255, Math.round(213 * pShade));
      plasterData[idx + 3] = 255;

      // Fine hinoki/cedar wood grain
      const grain = smoothNoise(u * 3.5, v * 0.35, 24, 5) * 0.65 + smoothNoise(u * 9, v * 0.8, 48, 6) * 0.35;
      const ring = 0.5 + 0.5 * Math.sin((u * 18 + grain * 2.4) * Math.PI * 2);
      const tShade = 0.84 + ring * 0.14 + (grain - 0.5) * 0.12;
      timberData[idx] = Math.min(255, Math.round(235 * tShade));
      timberData[idx + 1] = Math.min(255, Math.round(222 * tShade));
      timberData[idx + 2] = Math.min(255, Math.round(208 * tShade));
      timberData[idx + 3] = 255;

      // Ibushi-kawara smoked ceramic roof tile courses
      const course = Math.abs(Math.sin(u * Math.PI * 16));
      const joint = smoothNoise(u, v, 32, 7) * 0.14;
      const kShade = 0.78 + course * 0.22 + (joint - 0.07);
      tileData[idx] = Math.min(255, Math.round(215 * kShade));
      tileData[idx + 1] = Math.min(255, Math.round(220 * kShade));
      tileData[idx + 2] = Math.min(255, Math.round(226 * kShade));
      tileData[idx + 3] = 255;
    }
  }
  const makeTex = (arr, repeatX, repeatY, srgb = true) => {
    const tex = new THREE.DataTexture(arr, size, size, THREE.RGBAFormat);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = anisotropy;
    tex.needsUpdate = true;
    return tex;
  };
  cachedProceduralArchMaps = {
    plasterMap: makeTex(plasterData, 4, 4, true),
    plasterBump: makeTex(plasterData, 4, 4, false),
    timberMap: makeTex(timberData, 3, 3, true),
    timberBump: makeTex(timberData, 3, 3, false),
    tileMap: makeTex(tileData, 6, 6, true),
    tileBump: makeTex(tileData, 6, 6, false),
  };
  return cachedProceduralArchMaps;
}

function prepareMaterials(root, part, site, config, visited, anisotropy) {
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.castShadow = part.castShadow ?? true;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mesh.receiveShadow = materials.some(material => !material.isMeshBasicMaterial);
    for (const material of materials) {
      if (visited.has(material)) continue;
      visited.add(material);
      if (material.map) material.map.anisotropy = anisotropy;
      if (material.normalMap) material.normalMap.anisotropy = anisotropy;
      const original = material.userData.romeSource ?? material.name ?? '';
      // Berlin: clamp Tiergarten treeline billboard UVs so dark bottom pixels never wrap onto the top sky edge
      if (site === 'berlin' && /treeline/i.test(original) && material.map) {
        material.map.wrapS = THREE.ClampToEdgeWrapping;
        material.map.wrapT = THREE.ClampToEdgeWrapping;
        material.map.needsUpdate = true;
      }
      // Berlin: clip distant sub-pixel boulevard lantern arms (>32 m from camera) where poles vanish below MSAA width
      if (site === 'berlin' && /pewter[\s_]+street[\s_]+lanterns/i.test(original)) {
        material.onBeforeCompile = (shader) => {
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vLanternWorld;')
            .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvLanternWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vLanternWorld;')
            .replace('void main() {', 'void main() {\n  if (distance(vLanternWorld, cameraPosition) > 16.0) discard;');
        };
        material.customProgramCacheKey = () => 'berlin-lantern-cam-clip-16';
        material.needsUpdate = true;
      }
      // Osaka Shitennoji courtyard: enrich untextured CAD architectural materials with warm plaster, bengara cedar & kawara tile
      // Note: Three.js GLTFLoader sanitizes spaces in glTF material names to underscores (`Lime_plaster`, `Bengara-painted_timber`, etc.)
      if (site === 'osaka' && !material.map && material.isMeshStandardMaterial) {
        const arch = getProceduralArchMaps(anisotropy);
        if (/lime[\s_]+plaster/i.test(original)) {
          material.map = arch.plasterMap;
          material.bumpMap = arch.plasterBump;
          material.bumpScale = 0.022;
          material.color.set('#efe4d2');
          material.roughness = 0.90;
          material.needsUpdate = true;
          continue;
        }
        if (/bengara-painted[\s_]+timber/i.test(original)) {
          material.map = arch.timberMap;
          material.bumpMap = arch.timberBump;
          material.bumpScale = 0.020;
          material.color.set('#8f3d2d');
          material.roughness = 0.74;
          material.needsUpdate = true;
          continue;
        }
        if (/weathered[\s_]+timber/i.test(original)) {
          material.map = arch.timberMap;
          material.bumpMap = arch.timberBump;
          material.bumpScale = 0.022;
          material.color.set('#6d5543');
          material.roughness = 0.84;
          material.needsUpdate = true;
          continue;
        }
        if (/kawara|glazed[\s_]+tile/i.test(original)) {
          material.map = arch.tileMap;
          material.bumpMap = arch.tileBump;
          material.bumpScale = 0.024;
          material.color.set(/glazed/i.test(original) ? '#444a50' : '#3a3f45');
          material.roughness = 0.48;
          material.metalness = 0.08;
          material.needsUpdate = true;
          continue;
        }
      }
      if (!material.map || !material.isMeshStandardMaterial) continue;
      material.color.multiplyScalar(material.userData.sourceHueValue ?? 1);
      if (material.normalMap || material.bumpMap) continue;
      const stony = /aggregate|travertine|weathered[\s_]+cover[\s_]+stone|roman[\s_]+brick|sandstone|stone[\s_]+paving|stone[\s_]+tiles|honed[\s_]+pale[\s_]+stone|plaza[\s_]+slab/i;
      if ((site === 'rome' || config.photoBump) && stony.test(original)) {
        material.bumpMap = material.map;
        material.bumpScale = /aggregate/i.test(original) ? 0.026 : 0.014;
      }
    }
  });
}

const STREAM_FOCAL_PART_PATHS = Object.freeze({
  petra: ['./forecourt.glb'],
  osaka: ['./pagoda.glb'],
  rome: ['./assets/01-ground.glb', './assets/02-arena-edge.glb', './assets/03-arcades.glb'],
  berlin: ['./gate.glb', './roofs.glb'],
});

// Stage-2 visible-arc enrichments in limited-orbit streamMode (rear/off-axis chunks stay skipped until full roam!)
const STREAM_STAGE2_PART_PATHS = Object.freeze({
  petra: [],
  osaka: [],
  rome: ['./assets/07-distant-cavea.glb'],
  berlin: ['./quadriga.glb', './ground.glb'],
});

function selectStreamStageParts(id, parts) {
  const allowFocal = STREAM_FOCAL_PART_PATHS[id];
  if (!allowFocal || !allowFocal.length) return { focal: parts, secondary: [] };
  const focalSet = new Set(allowFocal);
  const stage2Set = new Set(STREAM_STAGE2_PART_PATHS[id] || []);
  const focal = [];
  const secondary = [];
  for (const part of parts) {
    if (focalSet.has(part.path)) focal.push(part);
    else if (stage2Set.has(part.path)) secondary.push(part);
  }
  return focal.length ? { focal, secondary } : { focal: parts, secondary: [] };
}

export async function loadScene(id, site, {
  signal,
  anisotropy,
  useGroundAO,
  onProgress,
  streamMode = false,
  onStage2Ready = null,
}) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const configurationURL = new URL(site.url, import.meta.url);
  const bundle = new THREE.Scene();
  const effectiveAnisotropy = streamMode ? Math.min(anisotropy || 4, 4) : anisotropy;
  try {
    const config = await (await request(configurationURL, signal)).json();
    const route = config.route.map(({ position, quaternion }) => ({
      position: worldPosition(position), quaternion: worldRotation(quaternion),
    }));
    if (route.length < 2) throw new Error('场景路线无效');
    const verticalFov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(config.horizontalFov * 0.5) * 9 / 16));
    const camera = new THREE.PerspectiveCamera(verticalFov, 16 / 9, config.near ?? 0.05, config.far ?? 280);
    camera.userData.baseVerticalFov = verticalFov;
    const resource = path => new URL(path, configurationURL).href;
    const visited = new Set();
    bundle.background = new THREE.Color(config.sky ?? '#81a3bf');

    const { focal: focalParts, secondary: secondaryParts } = streamMode
      ? selectStreamStageParts(id, config.parts)
      : { focal: config.parts, secondary: [] };
    const stage1Total = focalParts.length;

    const loadPart = async (part, reportProgress) => {
      const file = resource(part.path);
      const bytes = await (await request(file, signal)).arrayBuffer();
      signal.throwIfAborted();
      const model = await loader.parseAsync(bytes, new URL('./', file).href);
      signal.throwIfAborted();
      prepareMaterials(model.scene, part, id, config, visited, effectiveAnisotropy);
      bundle.add(model.scene);
      if (reportProgress && !signal.aborted) onProgress(stage1Total);
      return { part, root: model.scene };
    };

    const focalPromises = focalParts.map(part => loadPart(part, true));
    // In streamMode, skip heavy 1.4MB HDR + synchronous PMREM cubemap shader stall; use warm HemisphereLight instead!
    const ambient = (!streamMode && config.environment)
      ? new HDRLoader().loadAsync(resource(config.environment)).then(texture => {
          if (signal.aborted) { texture.dispose(); return; }
          texture.mapping = THREE.EquirectangularReflectionMapping;
          bundle.environment = texture;
          bundle.environmentIntensity = config.indirectStrength ?? 0.45;
          if (config.environmentYaw) bundle.environmentRotation.y = config.environmentYaw;
        })
      : Promise.resolve();
    if (streamMode && config.environment && !config.recordedRadiance) {
      const hemi = new THREE.HemisphereLight(0xf6efe3, 0x857a6d, Math.max(0.68, (config.indirectStrength ?? 0.45) * 1.45));
      bundle.add(hemi);
      bundle.userData.stage1Hemi = hemi;
    }

    const sky = config.skyImage ? new THREE.TextureLoader().loadAsync(resource(config.skyImage)).then(texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.mapping = THREE.EquirectangularReflectionMapping;
      bundle.background = texture;
      bundle.backgroundIntensity = config.skyIntensity ?? 1;
      bundle.backgroundRotation.y = config.skyYaw ?? 0;
    }) : Promise.resolve();
    const ground = config.groundOcclusion ? new THREE.TextureLoader().loadAsync(resource(config.groundOcclusion.path)).then(texture => {
      bundle.userData.groundMap = texture;
    }) : Promise.resolve();

    const settled = await Promise.allSettled([...focalPromises, ambient, sky, ground]);
    signal.throwIfAborted();
    const failure = settled.find(item => item.status === 'rejected');
    if (failure) throw failure.reason;
    const loadedFocal = settled.slice(0, focalPromises.length).map(item => item.value);

    const applyRomePanoramaFrom = (items) => {
      if (id !== 'rome') return false;
      let panorama = null;
      const panoItem = items.find(it => it.part.panorama);
      panoItem?.root?.traverse(obj => {
        if (obj.isMesh && obj.material?.isMeshBasicMaterial && obj.material.map) panorama = obj.material.map;
      });
      if (!panorama) return false;
      restoreRomeDistantProjection(bundle, panorama);
      return true;
    };

    if (!streamMode && id === 'rome') {
      if (!applyRomePanoramaFrom(loadedFocal)) throw new Error('远处看台纹理缺失');
    } else if (id === 'rome') {
      applyRomePanoramaFrom(loadedFocal);
    }

    const loadedItems = [...loadedFocal];
    const loadedPartPaths = new Set(focalParts.map(p => p.path));

    if (bundle.userData.groundMap) {
      bakedGroundOcclusion(bundle, bundle.userData.groundMap, config.groundOcclusion, useGroundAO);
    }
    if (!config.skyImage) {
      attachProceduralSkyDome(bundle, id, config);
    }
    let stage1Gravel = null;
    if (streamMode && id === 'osaka') {
      stage1Gravel = new THREE.Mesh(
        new THREE.CircleGeometry(42, 32),
        new THREE.MeshLambertMaterial({ color: 0xc9c2b6 }),
      );
      stage1Gravel.rotation.x = -Math.PI / 2;
      stage1Gravel.position.y = -0.04;
      bundle.add(stage1Gravel);
    }
    setupLight(bundle, route, config, { streamMode });

    // Fast zero-BVH route-corridor navigation so promoted stream scenes walk immediately at 0ms
    const createCorridorFallbackNav = () => {
      const radius = config.walkRadius ?? site.radius ?? 0.85;
      const fwdVec = new THREE.Vector3();
      const rightVec = new THREE.Vector3();
      const upVec = new THREE.Vector3(0, 1, 0);
      const stepVec = new THREE.Vector3();
      const wantedVec = new THREE.Vector3();
      const nearestOnCorridor = (pos) => {
        let bestDist = Infinity, bestFrame = 0, bestY = route[0].position.y;
        for (let i = 0; i < route.length - 1; i++) {
          const a = route[i].position, b = route[i + 1].position;
          const dx = b.x - a.x, dz = b.z - a.z;
          const x = pos.x - a.x, z = pos.z - a.z;
          const along = THREE.MathUtils.clamp((x * dx + z * dz) / Math.max(1e-8, dx * dx + dz * dz), 0, 1);
          const d = (x - along * dx) ** 2 + (z - along * dz) ** 2;
          if (d < bestDist) {
            bestDist = d;
            bestFrame = i + along;
            bestY = THREE.MathUtils.lerp(a.y, b.y, along);
          }
        }
        return { distance: bestDist, frame: bestFrame, y: bestY };
      };
      return {
        areaObjects: 0,
        nearestFrame: (pos) => nearestOnCorridor(pos).frame,
        move(position, orientation, x, z, dt) {
          if (!dt || (!x && !z)) return false;
          fwdVec.set(0, 0, -1).applyQuaternion(orientation).setY(0).normalize();
          rightVec.crossVectors(fwdVec, upVec).normalize();
          stepVec.copy(fwdVec).multiplyScalar(z).addScaledVector(rightVec, x).normalize().multiplyScalar(dt * 1.45);
          wantedVec.copy(position).add(stepVec);
          const near = nearestOnCorridor(wantedVec);
          if (near.distance > radius * radius) return false;
          wantedVec.y = THREE.MathUtils.lerp(position.y, near.y, 1 - Math.exp(-13 * dt));
          position.copy(wantedVec);
          return true;
        },
      };
    };

    const buildFullNavigation = () => walkingArea(
      loadedItems.filter(item => item.part.collision !== false).map(item => item.root),
      route,
      { walkRadius: site.radius, walkFloorFromRoute: id === 'petra', ...config },
    );

    // In Explore streamMode, skip blocking 200k-tri MeshBVH build until user promotes to full roam
    let activeNavigation = streamMode ? createCorridorFallbackNav() : buildFullNavigation();
    const navigation = {
      get areaObjects() { return activeNavigation.areaObjects; },
      nearestFrame(pos) { return activeNavigation.nearestFrame(pos); },
      move(pos, orient, x, z, dt) { return activeNavigation.move(pos, orient, x, z, dt); },
    };

    let stage2DonePromise = Promise.resolve();
    const loadExtraPart = async (part, { castShadow = false } = {}) => {
      if (loadedPartPaths.has(part.path) || signal.aborted) return null;
      loadedPartPaths.add(part.path);
      try {
        const partSpec = { ...part, castShadow };
        const item = await loadPart(partSpec, false);
        if (signal.aborted) return null;
        loadedItems.push(item);
        if (id === 'rome' && part.panorama) {
          applyRomePanoramaFrom([item]);
        }
        if (bundle.userData.groundMap) {
          bakedGroundOcclusion(item.root, bundle.userData.groundMap, config.groundOcclusion, useGroundAO);
        }
        if (id === 'osaka' && stage1Gravel && /court\.glb/i.test(part.path)) {
          bundle.remove(stage1Gravel);
          stage1Gravel.geometry?.dispose?.();
          stage1Gravel.material?.dispose?.();
          stage1Gravel = null;
        }
        return item;
      } catch {
        loadedPartPaths.delete(part.path);
        return null;
      }
    };

    // Stage 2: silently attach only visible-arc companion chunks (never rear/off-axis chunks or HDR PMREM!)
    if (streamMode && secondaryParts.length) {
      stage2DonePromise = new Promise((resolve) => {
        setTimeout(() => {
          if (signal.aborted) { resolve(); return; }
          (async () => {
            let addedSecondary = false;
            for (const part of secondaryParts) {
              if (signal.aborted) break;
              const item = await loadExtraPart(part, { castShadow: false });
              if (item) addedSecondary = true;
            }
            if (!signal.aborted && addedSecondary) {
              onStage2Ready?.({ kind: 'complete' });
            }
            resolve();
          })();
        }, 420);
      });
    }

    let roamHydrationPromise = null;
    function hydrateForRoam({ onPartsAdded = null, onNavigationReady = null } = {}) {
      if (!streamMode) return Promise.resolve({ alreadyFull: true });
      if (roamHydrationPromise) return roamHydrationPromise;
      roamHydrationPromise = (async () => {
        if (signal.aborted) return;
        // Build BVH collision on already-loaded focal geometry on next idle slice so Petra/Rome get crisp wall collision fast
        const yieldFrame = () => new Promise((r) => setTimeout(r, 36));
        await yieldFrame();
        if (signal.aborted) return;
        const missingParts = config.parts.filter(p => !loadedPartPaths.has(p.path));
        if (!missingParts.length) {
          try {
            activeNavigation = buildFullNavigation();
            onNavigationReady?.(activeNavigation);
          } catch {}
        }
        await stage2DonePromise;
        if (signal.aborted) return;
        let addedAny = false;
        for (const part of config.parts) {
          if (signal.aborted) return;
          if (loadedPartPaths.has(part.path)) continue;
          const heavyDecor = /ornaments\.glb/i.test(part.path);
          if (heavyDecor && addedAny) {
            await new Promise((r) => setTimeout(r, 420));
            if (signal.aborted) return;
          }
          const partForRoam = heavyDecor ? { ...part, collision: false } : part;
          const item = await loadExtraPart(partForRoam, { castShadow: heavyDecor ? false : (part.castShadow ?? true) });
          if (item) {
            addedAny = true;
            onPartsAdded?.({ path: part.path });
          }
          await yieldFrame();
        }
        if (signal.aborted) return;
        if (addedAny) {
          try {
            activeNavigation = buildFullNavigation();
            onNavigationReady?.(activeNavigation);
          } catch {}
        }
        if (bundle.userData.sunLight && !config.recordedRadiance && id !== 'osaka') {
          const sun = bundle.userData.sunLight;
          if (!sun.castShadow) {
            const bounds = new THREE.Box3().setFromPoints(route.map(p => p.position));
            const extent = config.shadowExtent ?? THREE.MathUtils.clamp(bounds.getSize(new THREE.Vector3()).length() * 0.7 + 8, 16, 35);
            sun.castShadow = true;
            sun.shadow.mapSize.set(512, 512);
            Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 0.1, far: extent * 3 + 30 });
            sun.shadow.camera.updateProjectionMatrix();
            sun.shadow.bias = config.shadowBias ?? -0.00012;
            sun.shadow.normalBias = config.shadowNormalBias ?? 0.012;
          }
        }
        onPartsAdded?.({ kind: 'roam-complete' });
      })();
      return roamHydrationPromise;
    }

    return {
      config,
      camera,
      scene: bundle,
      route,
      navigation,
      focalCount: focalParts.length,
      totalParts: config.parts.length,
      hydrateForRoam,
    };
  } catch (error) {
    disposeScene(bundle);
    throw error;
  }
}
