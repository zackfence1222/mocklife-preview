/**
 * Shared Open-Source PBR NPC & Wildlife Model Loader + Rig Cloning Engine
 * (everest-npc-models.mjs — Build everest-ascent-116)
 *
 * Replaces procedural primitive spheres/capsules for Himalayan yaks, marmots,
 * Base Camp trekkers/medics/pilgrims, high-altitude expedition mountaineers,
 * Lhotse fixed-rope teams, camp ladder workers, and walking roped pairs with
 * optimized real PBR GLBs (CC0 1.0 Universal + repository PR7 climber atlas).
 *
 * Strict WebGL2 / iPhone 15 guardrails:
 *  - Zero extra terrain/post fragment samplers (uses sky.terrainUniforms aerial fog).
 *  - Shared per-asset GLB & PBR texture cache across all Everest scene modules.
 *  - Clean GPU instancing for 7 yaks + 6 marmots (<= 3 draw calls total).
 */

const NPC_BUILD = 'everest-ascent-116';

const ASSET_URLS = Object.freeze({
  yak: new URL(`./assets/everest-npcs/npc-yak.glb?build=${NPC_BUILD}`, import.meta.url).href,
  marmot: new URL(`./assets/everest-npcs/npc-marmot.glb?build=${NPC_BUILD}`, import.meta.url).href,
  'hiker-rigged': new URL(`./assets/everest-npcs/npc-hiker-rigged.glb?build=${NPC_BUILD}`, import.meta.url).href,
  'hiker-pack': new URL(`./assets/everest-npcs/npc-hiker-pack.glb?build=${NPC_BUILD}`, import.meta.url).href,
  'winter-visitor': new URL(`./assets/everest-npcs/npc-winter-visitor.glb?build=${NPC_BUILD}`, import.meta.url).href,
  medic: new URL(`./assets/everest-npcs/npc-medic.glb?build=${NPC_BUILD}`, import.meta.url).href,
  'climber-rigged': new URL(`./assets/everest-npcs/npc-climber-rigged.glb?build=${NPC_BUILD}`, import.meta.url).href,
});

const CLIMBER_COLOR_URL = new URL('./assets/map3d/photo-patch/climber-refined.webp', import.meta.url).href;
const CLIMBER_ORM_URL = new URL('./assets/map3d/photo-patch/climber-orm.png', import.meta.url).href;

let _cachedLoaderCtor = null;
const _assetCache = new Map();
let _climberTexPromise = null;

async function resolveGLTFLoader(provided) {
  if (provided) return provided;
  if (!_cachedLoaderCtor) {
    const mod = await import('./assets/snow-trek-pr7/vendor/loaders/GLTFLoader.js');
    _cachedLoaderCtor = mod.GLTFLoader;
  }
  return _cachedLoaderCtor;
}

/**
 * Fetch and parse an NPC/wildlife GLB once and cache the parsed GLTF result.
 * Callers must NEVER mutate the cached template scene directly — always clone!
 */
export function loadNpcAsset(key, GLTFLoaderCtor = null) {
  const url = ASSET_URLS[key];
  if (!url) return Promise.reject(new Error(`Unknown NPC asset key: ${key}`));
  if (!_assetCache.has(key)) {
    const p = resolveGLTFLoader(GLTFLoaderCtor)
      .then((Loader) => new Loader().loadAsync(url))
      .catch((err) => {
        _assetCache.delete(key);
        throw err;
      });
    _assetCache.set(key, p);
  }
  return _assetCache.get(key);
}

/**
 * Load shared high-altitude mountaineer PBR textures (reuses already-cached map3d atlas).
 */
export function loadClimberPbrTextures(T) {
  if (!_climberTexPromise) {
    const loader = new T.TextureLoader();
    _climberTexPromise = Promise.all([
      loader.loadAsync(CLIMBER_COLOR_URL),
      loader.loadAsync(CLIMBER_ORM_URL),
    ]).then(([color, orm]) => {
      color.flipY = false;
      color.colorSpace = T.SRGBColorSpace;
      color.anisotropy = 4;
      orm.flipY = false;
      orm.colorSpace = T.NoColorSpace;
      orm.anisotropy = 4;
      return { color, orm };
    }).catch((err) => {
      _climberTexPromise = null;
      throw err;
    });
  }
  return _climberTexPromise;
}

/**
 * Clean SkeletonUtils.clone equivalent so independent SkinnedMesh NPCs share geometry
 * and textures while owning independent bone hierarchies & AnimationMixers.
 */
export function cloneSkinnedScene(T, source) {
  const sourceLookup = new Map();
  const cloneLookup = new Map();
  const clone = source.clone(true);

  function parallelTraverse(a, b, cb) {
    cb(a, b);
    for (let i = 0; i < a.children.length; i++) {
      parallelTraverse(a.children[i], b.children[i], cb);
    }
  }

  parallelTraverse(source, clone, (srcNode, dstNode) => {
    sourceLookup.set(dstNode, srcNode);
    cloneLookup.set(srcNode, dstNode);
  });

  clone.traverse((node) => {
    if (!node.isSkinnedMesh) return;
    const srcMesh = sourceLookup.get(node);
    const srcBones = srcMesh.skeleton.bones;
    const clonedBones = srcBones.map((b) => cloneLookup.get(b));
    node.bind(new T.Skeleton(clonedBones, srcMesh.skeleton.boneInverses.map((m) => m.clone())), srcMesh.bindMatrix.clone());
    node.frustumCulled = false;
    node.castShadow = true;
    node.receiveShadow = true;
  });

  return clone;
}

/**
 * Attach zero-sampler Himalayan aerial perspective fog matching sky.terrainUniforms.
 */
export function applyNpcAerialFog(mat, sky, cacheKey, extraCompile = null) {
  mat.customProgramCacheKey = () => `${cacheKey}-${sky?.terrainUniforms ? 'fog' : 'nofog'}`;
  mat.onBeforeCompile = (sh) => {
    if (sky?.terrainUniforms) {
      Object.assign(sh.uniforms, sky.terrainUniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 npcWorldPos;')
        .replace('#include <worldpos_vertex>', `
          #include <worldpos_vertex>
          vec4 npcWp = vec4( transformed, 1.0 );
          #ifdef USE_INSTANCING
            npcWp = instanceMatrix * npcWp;
          #endif
          npcWp = modelMatrix * npcWp;
          npcWorldPos = npcWp.xyz;
        `);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 npcWorldPos;
          uniform vec3 horizon;
          uniform float daylightLevel, airDensity;
        `)
        .replace('#include <opaque_fragment>', `
          float npcDist = distance(cameraPosition, npcWorldPos);
          float npcTrans = exp(-npcDist * airDensity * 0.85);
          outgoingLight = mix(horizon * (0.72 + 0.28 * daylightLevel), outgoingLight, npcTrans);
          #include <opaque_fragment>
        `)
        .replace('#include <fog_fragment>', '');
    }
    if (extraCompile) extraCompile(sh);
  };
  return mat;
}

/**
 * Create a photorealistic 8000m expedition mountaineer PBR material reusing the
 * shared climber-refined.webp + climber-orm.png atlas, with selective down-suit dyeing
 * (preserves face, helmet, goggles, harness, pack, gloves, boots & crampons untouched!).
 */
export function createClimberNpcMaterial(T, textures, { sky = null, suitHex = null, cacheTag = 'base' } = {}) {
  const mat = new T.MeshStandardMaterial({
    map: textures.color,
    roughnessMap: textures.orm,
    roughness: 0.90,
    metalness: 0.02,
    envMapIntensity: 0.58,
  });
  const tintColor = suitHex != null ? new T.Color(suitHex) : null;
  applyNpcAerialFog(mat, sky, `everest-npc-climber-${tintColor ? 'tinted' : 'orig'}`, (sh) => {
    if (!tintColor) return;
    sh.uniforms.uSuitTint = { value: tintColor };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vNpcLocalY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNpcLocalY = position.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSuitTint;\nvarying float vNpcLocalY;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float npcNotHead = 1.0 - smoothstep(1.46, 1.56, vNpcLocalY);
        float npcRedSuit = smoothstep(0.03, 0.14, diffuseColor.r - max(diffuseColor.g, diffuseColor.b) * 1.35) * npcNotHead;
        float npcLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = mix(diffuseColor.rgb, uSuitTint * clamp(npcLuma * 2.72, 0.22, 1.24), npcRedSuit);
      `);
  });
  return mat;
}

/**
 * Create a jacket-tinted PBR material for Grab3D rigged hiker (recolors ONLY red fleece jacket).
 */
export function createHikerNpcMaterial(T, sourceMat, { sky = null, jacketHex = null, cacheTag = 'hiker' } = {}) {
  const mat = sourceMat.clone();
  mat.roughness = Math.max(0.76, mat.roughness ?? 0.85);
  mat.metalness = Math.min(0.08, mat.metalness ?? 0.04);
  mat.envMapIntensity = 0.56;
  const tintColor = jacketHex != null ? new T.Color(jacketHex) : null;
  applyNpcAerialFog(mat, sky, `everest-npc-hiker-${tintColor ? 'tinted' : 'orig'}`, (sh) => {
    if (!tintColor) return;
    sh.uniforms.uJacketTint = { value: tintColor };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHikerLocalY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHikerLocalY = position.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uJacketTint;\nvarying float vHikerLocalY;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float hkBodyMask = smoothstep(0.76, 0.86, vHikerLocalY) * (1.0 - smoothstep(1.44, 1.52, vHikerLocalY));
        float hkRed = smoothstep(0.08, 0.24, diffuseColor.r - max(diffuseColor.g, diffuseColor.b) * 1.35) * hkBodyMask;
        float hkLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = mix(diffuseColor.rgb, uJacketTint * clamp(hkLuma * 2.35, 0.20, 1.22), hkRed);
      `);
  });
  return mat;
}

/**
 * Bake a static single-mesh GLTF into a clean BufferGeometry centered in X/Z with
 * exact minY = 0 and uniform targetHeight, returning { geometry, material, size }.
 */
export function bakeNormalizedStaticMesh(T, gltf, { targetHeight = 1.75 } = {}) {
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  let srcMesh = null;
  root.traverse((o) => {
    if (!srcMesh && o.isMesh) srcMesh = o;
  });
  if (!srcMesh) throw new Error('Static NPC GLB missing mesh');
  const geo = srcMesh.geometry.clone();
  geo.applyMatrix4(srcMesh.matrixWorld);
  geo.computeBoundingBox();
  const box = geo.boundingBox;
  const size = box.getSize(new T.Vector3());
  const center = box.getCenter(new T.Vector3());
  const sc = targetHeight / Math.max(0.001, size.y);
  const m = new T.Matrix4()
    .makeScale(sc, sc, sc)
    .multiply(new T.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z));
  geo.applyMatrix4(m);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const mat = Array.isArray(srcMesh.material) ? srcMesh.material[0].clone() : srcMesh.material.clone();
  mat.roughness = Math.max(0.78, mat.roughness ?? 0.86);
  mat.metalness = Math.min(0.08, mat.metalness ?? 0.04);
  mat.envMapIntensity = 0.56;
  return {
    geometry: geo,
    material: mat,
    size: geo.boundingBox.getSize(new T.Vector3()),
  };
}

/**
 * Attach GPU vertex quadruped walking stride + head nod to an InstancedMesh yak material.
 * Requires `aYakPhase` InstancedBufferAttribute (1 float per yak instance) on the geometry.
 */
export function applyYakGaitMaterial(mat, sky, timeUniform, cacheKey = 'everest-yak-pbr-v1') {
  applyNpcAerialFog(mat, sky, cacheKey, (sh) => {
    sh.uniforms.uYakTime = timeUniform;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aYakPhase;\nuniform float uYakTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float ykPhase = uYakTime * 4.35 + aYakPhase;
        float ykLegWeight = smoothstep(0.46, 0.04, position.y);
        float ykIsFront = step(-0.10, position.z);
        float ykIsRight = step(0.0, position.x);
        float ykLegOffset = ykIsFront * 1.5708 + ykIsRight * 3.14159;
        float ykSwing = sin(ykPhase + ykLegOffset);
        float ykLift = max(0.0, cos(ykPhase + ykLegOffset));
        transformed.z += ykSwing * 0.115 * ykLegWeight;
        transformed.y += ykLift * 0.052 * ykLegWeight;
        float ykHeadWeight = smoothstep(0.55, 0.98, position.z) * smoothstep(0.65, 1.10, position.y);
        transformed.y += sin(ykPhase * 0.5 + 0.4) * 0.028 * ykHeadWeight;
        transformed.x += sin(ykPhase * 0.5) * 0.022 * ykHeadWeight;
      `);
  });
  return mat;
}

/**
 * Build sculpted Tibetan expedition pack gear fitted cleanly onto the normalized 1.56 m yak:
 * woven crimson/ochre Tibetan saddle blanket, twin expedition cobalt duffel barrels,
 * leather girth straps, Sherpa crimson forehead wool tassel, and brass neck bell.
 */
export function buildYakSaddleGearGeo(T, yakSize) {
  // Measured normalized yakSize = (0.783, 1.560, 2.111):
  // hooves y=0, saddle back z=-0.59..+0.03 (yTop=1.24..1.28, halfW=0.36..0.37),
  // shoulder hump z=0.0..+0.4 (yTop=1.47), forehead z=+0.86..+0.92 (y=1.24), horns y=1.56.
  const parts = [];
  const add = (geo, hex, tx, ty, tz, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const m = new T.Matrix4().compose(
      new T.Vector3(tx, ty, tz),
      new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')),
      new T.Vector3(sx, sy, sz)
    );
    g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    parts.push({ g, c: new T.Color(hex) });
  };

  const wHalf = Math.min(0.365, Math.max(0.335, (yakSize?.x ?? 0.783) * 0.445));
  const archCenterY = (yakSize?.y ?? 1.56) * 0.578; // 0.90m -> arch top hugs 1.26m back tightly
  const saddleZ = -0.27;
  // Cylinder arch centered at +Z; rotateX(-PI/2) maps +Z -> +Y (drapes snugly over spine) & +Y -> -Z.
  const blanket = new T.CylinderGeometry(wHalf + 0.008, wHalf + 0.014, 0.56, 16, 1, true, -Math.PI * 0.37, Math.PI * 0.74);
  blanket.rotateX(-Math.PI * 0.5);
  const trimBand = new T.CylinderGeometry(wHalf + 0.012, wHalf + 0.018, 0.068, 16, 1, true, -Math.PI * 0.37, Math.PI * 0.74);
  trimBand.rotateX(-Math.PI * 0.5);
  const cargoBag = new T.CapsuleGeometry(0.118, 0.36, 7, 12);
  cargoBag.rotateX(Math.PI * 0.5);
  const strap = new T.BoxGeometry(0.026, 0.27, 0.044);
  const bell = new T.ConeGeometry(0.036, 0.088, 8);

  // Authentic Tibetan woven crimson saddle rug + subtle ochre borders hugged tightly to the spine
  add(blanket, 0x87251d, 0, archCenterY, saddleZ);
  add(trimBand, 0xc78e28, 0, archCenterY, saddleZ - 0.245);
  add(trimBand, 0xc78e28, 0, archCenterY, saddleZ + 0.245);
  // Slim expedition navy-cobalt waterproof duffel drums tucked snugly along each rib flank
  add(cargoBag, 0x1a4673, -(wHalf + 0.018), archCenterY + 0.13, saddleZ, 0.03, 0, 0.30);
  add(cargoBag, 0x1a4673, +(wHalf + 0.018), archCenterY + 0.13, saddleZ, 0.03, 0, -0.30);
  // Dark yak-hair lash straps holding the duffels flat against the blanket
  add(strap, 0x1f1915, -(wHalf + 0.018), archCenterY + 0.13, saddleZ - 0.12, 0, 0, 0.30, 1.12, 0.94, 1.0);
  add(strap, 0x1f1915, -(wHalf + 0.018), archCenterY + 0.13, saddleZ + 0.12, 0, 0, 0.30, 1.12, 0.94, 1.0);
  add(strap, 0x1f1915, +(wHalf + 0.018), archCenterY + 0.13, saddleZ - 0.12, 0, 0, -0.30, 1.12, 0.94, 1.0);
  add(strap, 0x1f1915, +(wHalf + 0.018), archCenterY + 0.13, saddleZ + 0.12, 0, 0, -0.30, 1.12, 0.94, 1.0);
  // Brass Tibetan yak bell tucked cleanly beneath shaggy dewlap fur (leaving PBR face & horns completely clean!)
  add(bell, 0xc89228, 0, 0.68, 0.63, 0.08, 0, 0);

  [blanket, trimBand, cargoBag, strap, bell].forEach((g) => g.dispose());

  let total = 0;
  for (const p of parts) total += p.g.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const norm = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  let off = 0;
  for (const p of parts) {
    const pa = p.g.attributes.position;
    const na = p.g.attributes.normal;
    pos.set(pa.array, off * 3);
    norm.set(na.array, off * 3);
    for (let i = 0; i < pa.count; i++) {
      col[(off + i) * 3] = p.c.r;
      col[(off + i) * 3 + 1] = p.c.g;
      col[(off + i) * 3 + 2] = p.c.b;
    }
    off += pa.count;
    p.g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(norm, 3));
  out.setAttribute('color', new T.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

/**
 * Spawn an independent rigged NPC (climber or hiker) with normalized real-world height,
 * exact minY = 0 grounding, and clean animation / pose controls.
 */
export function createRiggedNpcInstance(T, gltf, {
  targetHeight = 1.78,
  material = null,
  pose = 'walk', // 'walk' | 'idle' | 'rope-left' | 'rope-right' | 'ladder-work'
  phaseOffset = 0,
} = {}) {
  const wrapper = new T.Group();
  const model = cloneSkinnedScene(T, gltf.scene);
  const bones = {};
  model.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isMesh) {
      if (material) o.material = material;
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
    }
  });
  wrapper.add(model);

  const clip = gltf.animations?.[0] || null;
  let mixer = null;
  let action = null;
  if (clip) {
    mixer = new T.AnimationMixer(model);
    action = mixer.clipAction(clip);
    action.play();
    // Sample a clean standing/mid-stride pose for accurate bounding-box measurement
    mixer.setTime(pose === 'walk' ? (phaseOffset % Math.max(0.1, clip.duration)) : 0.0);
  }
  wrapper.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(model, true);
  const size = box.getSize(new T.Vector3());
  const center = box.getCenter(new T.Vector3());
  const sc = targetHeight / Math.max(0.1, size.y);
  model.scale.multiplyScalar(sc);
  model.position.set(-center.x * sc, -box.min.y * sc, -center.z * sc);
  wrapper.updateMatrixWorld(true);

  // Capture clean standing frame from walk clip (preserves rig's native leg/hip bind quaternions!)
  const restQuats = {};
  if (pose !== 'walk') {
    if (mixer && clip) {
      // Sample 0.0s double-support neutral stance (feet grounded at y=0, arms naturally lowered)
      mixer.setTime(0.0);
      action.paused = true;
    }
    model.updateMatrixWorld(true);

    // Helper: rotate a bone cleanly around a character-space axis (e.g. +X = pitch forward, +Y = yaw)
    const rotateInCharSpace = (bone, axisX, axisY, axisZ, angleRad) => {
      if (!bone || !bone.parent) return;
      wrapper.updateMatrixWorld(true);
      const pQuat = bone.parent.getWorldQuaternion(new T.Quaternion());
      const localAxis = new T.Vector3(axisX, axisY, axisZ).normalize().applyQuaternion(pQuat.invert());
      const qDelta = new T.Quaternion().setFromAxisAngle(localAxis, angleRad);
      bone.quaternion.premultiply(qDelta);
    };

    if (pose === 'rope-left' || pose === 'ladder-work') {
      rotateInCharSpace(bones.LeftArm, 1, 0, 0, -0.68);
      rotateInCharSpace(bones.LeftForeArm, 1, 0, 0, -0.45);
    }
    if (pose === 'rope-right' || pose === 'ladder-work') {
      rotateInCharSpace(bones.RightArm, 1, 0, 0, -0.68);
      rotateInCharSpace(bones.RightForeArm, 1, 0, 0, -0.45);
    }
    if (pose === 'rope-left' || pose === 'rope-right') {
      rotateInCharSpace(bones.Spine, 1, 0, 0, 0.10);
    }
    if (pose === 'ladder-work') {
      rotateInCharSpace(bones.Spine, 1, 0, 0, 0.14);
    }
    for (const [k, b] of Object.entries(bones)) {
      restQuats[k] = b.quaternion.clone();
    }
  }

  let clipDur = clip?.duration || 1.0;

  return {
    root: wrapper,
    bones,
    setWalkPhase(cycle) {
      if (!mixer || !clip) return;
      const t = (((cycle % 1) + 1) % 1) * clipDur;
      mixer.setTime(t);
    },
    update(dt, clockSec, moving = false) {
      if (pose === 'walk' && mixer && clip) {
        if (moving) {
          mixer.update(dt);
        } else {
          mixer.update(0);
        }
      } else {
        // Subtle organic high-altitude breathing & head look-around using relative rotations
        const breath = Math.sin(clockSec * 1.45 + phaseOffset);
        if (bones.Spine1 && restQuats.Spine1) {
          bones.Spine1.quaternion.copy(restQuats.Spine1);
          bones.Spine1.rotateX(breath * 0.024);
        }
        if (bones.Head && restQuats.Head) {
          bones.Head.quaternion.copy(restQuats.Head);
          bones.Head.rotateY(Math.sin(clockSec * 0.52 + phaseOffset) * 0.16);
          bones.Head.rotateX(Math.sin(clockSec * 0.35 + phaseOffset * 1.7) * 0.04);
        }
      }
    },
    dispose() {
      mixer?.stopAllAction();
      mixer?.uncacheRoot(model);
      wrapper.removeFromParent();
    },
  };
}
